/* 강사(스튜디오) 대시보드 */
{
  const { $, $$, esc, fmt, won, man, pct, pp, chg, store, art, ICONS, toast, bars, spark, rolebar } = UI;
  const D = window.COMMON, H = window.HOST;
  rolebar("host", "../");
  $$("[data-close]").forEach(b => b.innerHTML = ICONS.close);
  const CAT = Object.fromEntries(D.categories.map(c => [c.id, c]));
  const REG = Object.fromEntries(D.regions.map(r => [r.id, r]));
  const M = H.months, NM = M.length;
  const REASON = { reschedule: "일정 변경", changed_mind: "단순 변심", min_not_met: "최소 인원 미달", host_issue: "강사 사정", weather: "날씨" };
  const mlabel = m => `${m.slice(2, 4)}.${m.slice(5)}`;
  const mlong = m => `${m.slice(0, 4)}년 ${+m.slice(5)}월`;

  // 클래스별 월 통계: S[ci][mi] = [예약, 수강생, 정산액, 취소]
  const S = D.classes.map(() => Array.from({ length: NM }, () => [0, 0, 0, 0]));
  H.monthly.forEach(([ci, mi, o, p, s, c]) => S[ci][mi] = [o, p, s, c]);
  const R = D.classes.map(() => ({}));
  H.reasons.forEach(([ci, r, n]) => R[ci][r] = n);
  const UP = D.classes.map(() => []);
  H.upcoming.forEach(([ci, day, party]) => UP[ci].push([day, party]));
  const CI = Object.fromEntries(D.classes.map((c, i) => [c.id, i]));

  // ---------- 스튜디오 선택 ----------
  const totalBy = h => D.classes.reduce((t, c) => t + (c.h === h ? c.n : 0), 0);
  const hosts = [...D.hosts].sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const biggest = [...D.hosts].sort((a, b) => totalBy(b.id) - totalBy(a.id))[0].id;
  $("#studio").innerHTML = D.categories.map(c => `<optgroup label="${esc(c.name)}">${hosts.filter(h => h.category_id === c.id).map(h => `<option value="${h.id}">${esc(h.name)}</option>`).join("")}</optgroup>`).join("");
  let hid = store.get("studio", biggest);
  if (!D.hosts.some(h => h.id === hid)) hid = biggest;
  let mi = NM - 1, metric = "settle", sortK = "n", sortDir = -1, pickDay = null;

  const METRICS = { settle: ["정산 예정액", 2, man], people: ["수강생", 1, fmt], orders: ["예약", 0, fmt], cancel: ["취소율", 3, v => pct(v, 0)] };
  $("#metricSeg").innerHTML = Object.entries(METRICS).map(([k, [n]]) => `<button data-m="${k}" aria-pressed="${k === metric}">${n}</button>`).join("");
  $("#metricSeg").onclick = e => { const b = e.target.closest("[data-m]"); if (b) { metric = b.dataset.m; $$("[data-m]").forEach(x => x.setAttribute("aria-pressed", x === b)); drawTrend(); } };

  let mine = [], agg = [];
  const studioMonth = i => mine.reduce((t, ci) => t.map((v, k) => v + S[ci][i][k]), [0, 0, 0, 0]);
  const val = (row, m) => m === "cancel" ? (row[0] ? row[3] / row[0] : 0) : row[METRICS[m][1]];

  function load() {
    const h = D.hosts.find(x => x.id === hid);
    $("#studio").value = hid; store.set("studio", hid);
    mine = D.classes.map((c, i) => c.h === hid ? i : -1).filter(i => i >= 0);
    agg = Array.from({ length: NM }, (_, i) => studioMonth(i));
    $("#hName").textContent = `${h.name}님, 안녕하세요`;
    $("#hMeta").textContent = `${CAT[h.category_id].name} · ${REG[h.region_id].name} · 클래스 ${mine.length}개`;
    $("#clsSub").textContent = `${mine.length}개 · 행을 누르면 자세히 볼 수 있어요`;
    pickDay = null;
    paintMonth(); drawTrend(); drawCal(); drawInsights(); drawTable();
  }
  $("#studio").onchange = e => { hid = e.target.value; load(); toast(`${e.target.selectedOptions[0].text} 대시보드로 바꿨어요`); };

  // ---------- 기준 월 · KPI ----------
  function paintMonth() {
    $("#monthSeg").innerHTML = `<button data-mv="-1" aria-label="이전 달" ${mi === 0 ? "disabled" : ""}>‹</button><button aria-pressed="true">${mlong(M[mi])}</button><button data-mv="1" aria-label="다음 달" ${mi === NM - 1 ? "disabled" : ""}>›</button>`;
    const a = agg[mi], b = agg[mi - 1] || [0, 0, 0, 0];
    const last12 = agg.slice(Math.max(0, mi - 11), mi + 1);
    const cats = D.hosts.find(x => x.id === hid).category_id;
    const rc = mine.reduce((t, ci) => t + D.classes[ci].rc, 0);
    const rt = rc ? mine.reduce((t, ci) => t + D.classes[ci].rt * D.classes[ci].rc, 0) / rc : 0;
    const catRt = H.catAvg[cats].rt, catCx = H.catAvg[cats].cx;
    const cx = a[0] ? a[3] / a[0] : 0, cxb = b[0] ? b[3] / b[0] : 0;
    const delta = (x, y, inv) => { if (!y) return `<span class="d flat">지난달 기록 없음</span>`; const d = chg(x, y); const up = d >= 0; return `<span class="d ${(up !== !!inv) ? "up" : "down"}">${up ? "▲" : "▼"} ${Math.abs(d * 100).toFixed(1)}% <span>지난달 대비</span></span>`; };
    $("#kpis").innerHTML = `
      <div class="kpi"><small>${+M[mi].slice(5)}월 정산 예정액</small><b class="num">${won(a[2])}</b>${delta(a[2], b[2])}<svg class="spark" id="sp0"></svg></div>
      <div class="kpi"><small>수강생</small><b class="num">${fmt(a[1])}명</b>${delta(a[1], b[1])}<svg class="spark" id="sp1"></svg></div>
      <div class="kpi ${cx > catCx * 1.25 ? "alert" : ""}"><small>예약 ${fmt(a[0])}건 중 취소율</small><b class="num">${pct(cx)}</b><span class="d ${cx <= cxb ? "up" : "down"}">${pp(cx - cxb)} <span>지난달 대비 · 카테고리 평균 ${pct(catCx)}</span></span><svg class="spark" id="sp2"></svg></div>
      <div class="kpi ${rt < catRt - .03 ? "alert" : ""}"><small>평균 평점 (후기 ${fmt(rc)}개)</small><b class="num">★ ${rt.toFixed(2)}</b><span class="d ${rt >= catRt ? "up" : "down"}">카테고리 평균 ${catRt.toFixed(2)} <span>${rt >= catRt ? "보다 높아요" : "보다 낮아요"}</span></span></div>`;
    spark($("#sp0"), last12.map(r => r[2]));
    spark($("#sp1"), last12.map(r => r[1]));
    spark($("#sp2"), last12.map(r => r[0] ? r[3] / r[0] : 0), "var(--hot)");
  }
  $("#monthSeg").onclick = e => { const b = e.target.closest("[data-mv]"); if (b && !b.disabled) { mi += +b.dataset.mv; paintMonth(); drawTrend(); } };

  // ---------- 월별 추이 ----------
  const drawTrend = bars($("#trend"), () => M.map((m, i) => {
    const v = val(agg[i], metric), [name, , f] = METRICS[metric];
    return { label: mlabel(m), v, color: i === mi ? "var(--brand)" : "#F4C2D7", tip: `<b>${mlong(m)}</b><br>${name} ${f(v)}${metric === "settle" ? "원" : ""}<br>예약 ${fmt(agg[i][0])}건 · 수강생 ${fmt(agg[i][1])}명` };
  }), { fmtY: v => METRICS[metric][2](v), avg: true, onPick: (_, i) => { mi = i; paintMonth(); drawTrend(); } });

  // ---------- 12월 달력 ----------
  function drawCal() {
    const byDay = {};
    mine.forEach(ci => UP[ci].forEach(([d, p]) => { (byDay[d] ??= { people: 0, teams: 0, cls: {} }); byDay[d].people += p; byDay[d].teams++; byDay[d].cls[ci] = (byDay[d].cls[ci] || 0) + p; }));
    const max = Math.max(1, ...Object.values(byDay).map(v => v.people));
    const first = new Date(2026, 11, 1), pad = first.getDay();
    const total = Object.values(byDay).reduce((t, v) => t + v.people, 0);
    $("#calSub").textContent = `예약된 수강생 ${fmt(total)}명`;
    $("#cal").innerHTML = "일월화수목금토".split("").map(d => `<span class="dow">${d}</span>`).join("") + "<span class='blank'></span>".repeat(pad)
      + Array.from({ length: 31 }, (_, i) => {
        const key = `2026-12-${String(i + 1).padStart(2, "0")}`, v = byDay[key];
        if (!v) return `<button disabled>${i + 1}<small></small></button>`;
        const a = .12 + .78 * v.people / max;
        return `<button class="has ${a > .55 ? "dark" : ""}" style="--a:${a.toFixed(2)}" data-day="${key}" aria-pressed="${key === pickDay}" aria-label="12월 ${i + 1}일 ${v.people}명">${i + 1}<small>${v.people}명</small></button>`;
      }).join("");
    const days = Object.keys(byDay).sort();
    pickDay ??= days[0] || null;
    $$("#cal [data-day]").forEach(b => b.setAttribute("aria-pressed", b.dataset.day === pickDay));
    const v = byDay[pickDay];
    $("#dayList").innerHTML = v ? `<h4>12월 ${+pickDay.slice(8)}일 · ${v.teams}팀 ${v.people}명</h4>` + Object.entries(v.cls).sort((a, b) => b[1] - a[1]).map(([ci, p]) => `<div class="sess"><span>${esc(D.classes[ci].t)}</span><b>${p}명</b></div>`).join("")
      : `<p class="muted" style="font-size:13px">12월에 잡힌 예약이 없어요.</p>`;
  }
  $("#cal").onclick = e => { const b = e.target.closest("[data-day]"); if (b) { pickDay = b.dataset.day; drawCal(); } };

  // ---------- 클래스 지표 ----------
  const stat = ci => {
    const c = D.classes[ci], cat = H.catAvg[c.c];
    const r3 = S[ci].slice(NM - 3).reduce((t, r) => t + r[0], 0), p3 = S[ci].slice(NM - 6, NM - 3).reduce((t, r) => t + r[0], 0);
    const topR = Object.entries(R[ci]).sort((a, b) => b[1] - a[1])[0];
    return { ...c, ci, cat, r3, p3, topR, flag: c.cx >= 0.13 || c.rt < 4.62 };
  };
  function drawInsights() {
    const out = [];
    mine.map(stat).forEach(s => {
      if (s.cx > s.cat.cx * 1.3 && s.n >= 50) out.push([s.cx / s.cat.cx, "bad", "취소율 높음", `${s.t}`, `취소율 ${pct(s.cx)} (카테고리 평균 ${pct(s.cat.cx)}). 가장 많은 사유는 ‘${REASON[s.topR?.[0]] || "-"}’예요.${s.topR?.[0] === "changed_mind" ? " 수업 이틀 전 알림을 켜 보세요." : s.topR?.[0] === "min_not_met" ? " 최소 인원을 낮추거나 시간대를 합쳐 보세요." : s.topR?.[0] === "weather" ? " 우천 시 실내 대체 일정을 안내해 보세요." : ""}`, s.ci]);
      if (s.rt < s.cat.rt - 0.06) out.push([2 + (s.cat.rt - s.rt) * 10, "warn", "평점 낮음", s.t, `평점 ${s.rt.toFixed(2)}로 카테고리 평균 ${s.cat.rt.toFixed(2)}보다 낮아요. 3점 이하 후기 ${fmt(s.rd[2] + s.rd[3] + s.rd[4])}개를 먼저 읽어 보세요.`, s.ci]);
      if (s.p3 && s.r3 < s.p3 * 0.8) out.push([1 + (1 - s.r3 / s.p3) * 3, "warn", "예약 감소", s.t, `최근 3개월 예약 ${fmt(s.r3)}건, 그 전 3개월 ${fmt(s.p3)}건보다 ${Math.round((1 - s.r3 / s.p3) * 100)}% 줄었어요.`, s.ci]);
      if (s.duo > s.cat.duo * 1.15) out.push([1, "brand", "둘이 듣기 인기", s.t, `2명 이상 예약이 ${pct(s.duo, 0)}로 카테고리 평균 ${pct(s.cat.duo, 0)}보다 많아요. ‘둘이 들으면 5,000원’ 기획전에 올리기 좋아요.`, s.ci]);
    });
    out.sort((a, b) => b[0] - a[0]);
    $("#insights").innerHTML = out.length ? out.slice(0, 6).map(([, k, tag, t, p, ci]) => `<div class="ins" data-ci="${ci}" tabindex="0"><span class="tag ${k}">${tag}</span><b>${esc(t)}</b><p>${esc(p)}</p></div>`).join("")
      : `<div class="ins"><span class="tag good">좋아요</span><b>눈에 띄는 문제가 없어요</b><p>모든 클래스가 카테고리 평균 이상으로 운영되고 있어요.</p></div>`;
  }
  $("#insights").onclick = e => { const b = e.target.closest("[data-ci]"); if (b) openCls(+b.dataset.ci); };

  // ---------- 내 클래스 표 ----------
  function drawTable() {
    const q = $("#clsQ").value.trim();
    const rows = mine.map(stat).filter(s => !q || s.t.includes(q)).sort((a, b) => (a[sortK] > b[sortK] ? 1 : a[sortK] < b[sortK] ? -1 : 0) * sortDir);
    $$("#clsTable th.sort").forEach(th => th.removeAttribute("aria-sort"));
    $(`#clsTable th[data-k="${sortK}"]`).setAttribute("aria-sort", sortDir > 0 ? "ascending" : "descending");
    $("#clsTable tbody").innerHTML = rows.map(s => `<tr data-ci="${s.ci}">
      <td><div class="cname"><span class="mini">${art(s.c, CAT[s.c].color, s.id)}</span><b>${esc(s.t)}</b></div></td>
      <td class="r num">${won(s.p)}</td>
      <td class="r num"><span class="${s.rt < s.cat.rt - .06 ? "bad-t" : ""}">${s.rt.toFixed(2)}</span><span class="vs">후기 ${fmt(s.rc)}</span></td>
      <td class="r num">${fmt(s.n)}건</td>
      <td><svg class="spark" data-sp="${s.ci}"></svg></td>
      <td class="r num"><span class="${s.cx > s.cat.cx * 1.3 ? "bad-t" : ""}">${pct(s.cx)}</span><span class="vs">평균 ${pct(s.cat.cx)}</span></td>
      <td class="r num">${pct(s.duo, 0)}</td>
      <td>${s.flag ? '<span class="tag bad">점검 필요</span>' : '<span class="tag good">운영 중</span>'}</td></tr>`).join("") || `<tr><td colspan="8" class="empty">검색 결과가 없어요</td></tr>`;
    $$("[data-sp]").forEach(sv => spark(sv, S[+sv.dataset.sp].slice(NM - 12).map(r => r[0])));
  }
  $("#clsTable thead").onclick = e => { const th = e.target.closest("th.sort"); if (!th) return; const k = th.dataset.k; sortDir = sortK === k ? -sortDir : (k === "t" ? 1 : -1); sortK = k; drawTable(); };
  $("#clsTable tbody").onclick = e => { const tr = e.target.closest("[data-ci]"); if (tr) openCls(+tr.dataset.ci); };
  $("#clsQ").oninput = drawTable;

  // ---------- 클래스 상세 서랍 ----------
  const drawer = $("#clsDrawer"), scrim = $("#scrim");
  function openCls(ci) {
    const s = stat(ci), rs = Object.entries(R[ci]).sort((a, b) => b[1] - a[1]), rsMax = Math.max(1, ...rs.map(r => r[1])), rdMax = Math.max(1, ...s.rd);
    const up = UP[ci].reduce((t, [, p]) => t + p, 0);
    $("#cdTitle").textContent = s.t;
    $("#cdBody").innerHTML = `
      <div class="dd-sec"><div class="facts"><div><small>1인 가격</small><b>${won(s.p)}</b></div><div><small>누적 예약</small><b>${fmt(s.n)}건</b></div><div><small>12월 예약 수강생</small><b>${fmt(up)}명</b></div>
        <div><small>평점</small><b>★ ${s.rt.toFixed(2)}</b></div><div><small>취소율</small><b class="${s.cx > s.cat.cx * 1.3 ? "bad-t" : ""}">${pct(s.cx)}</b></div><div><small>2인 이상 예약</small><b>${pct(s.duo, 0)}</b></div></div></div>
      <div class="dd-sec"><h3>월별 예약</h3><svg class="chart" id="cdChart" style="height:180px"></svg></div>
      <div class="dd-sec"><h3>별점 분포 (후기 ${fmt(s.rc)}개)</h3>${s.rd.map((v, i) => `<div class="hbar" style="--c:#FFB400"><span>${5 - i}점</span><i style="--w:${(v / rdMax * 100).toFixed(1)}%"></i><span>${fmt(v)}</span></div>`).join("")}</div>
      <div class="dd-sec"><h3>취소 사유</h3>${rs.length ? rs.map(([r, n]) => `<div class="hbar" style="--c:var(--hot)"><span>${REASON[r]}</span><i style="--w:${(n / rsMax * 100).toFixed(1)}%"></i><span>${fmt(n)}건</span></div>`).join("") : '<p class="muted">취소 기록이 없어요</p>'}</div>
      <div class="dd-sec" style="border:0"><a class="btn" href="../#explore">고객 화면에서 보기 →</a></div>`;
    drawer.classList.add("on"); scrim.classList.add("on");
    requestAnimationFrame(() => bars($("#cdChart"), () => M.map((m, i) => ({ label: mlabel(m), v: S[ci][i][0], tip: `<b>${mlong(m)}</b><br>예약 ${fmt(S[ci][i][0])}건 · 취소 ${fmt(S[ci][i][3])}건` })), { h: 180, fmtY: fmt }));
  }
  const close = () => { drawer.classList.remove("on"); scrim.classList.remove("on"); };
  scrim.onclick = close; $("[data-close]").onclick = close;
  addEventListener("keydown", e => { if (e.key === "Escape") close(); });

  load();
}
