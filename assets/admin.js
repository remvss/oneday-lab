/* 운영자 대시보드 */
{
  const { $, $$, esc, fmt, won, man, pct, pp, chg, store, art, ICONS, toast, bars, spark, rolebar } = UI;
  const D = window.COMMON, A = window.ADMIN;
  rolebar("admin", "../");
  $$("[data-close]").forEach(b => b.innerHTML = ICONS.close);
  const CAT = Object.fromEntries(D.categories.map(c => [c.id, c]));
  const CH = Object.fromEntries(D.channels.map(c => [c.id, c.name]));
  const HOSTS = Object.fromEntries(D.hosts.map(h => [h.id, h]));
  const MON = A.monthly, NM = MON.length;
  const mlabel = m => `${m.slice(2, 4)}.${m.slice(5)}`, mlong = m => `${m.slice(0, 4)}년 ${+m.slice(5)}월`;

  // ---------- 주문 행 풀기 ----------
  const O = A.orders, base = new Date(O.base + "T00:00:00");
  const day = off => { const d = new Date(base); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const STL = { completed: ["수강 완료", "good"], cancelled: ["취소", "bad"], no_show: ["노쇼", "warn"], reserved: ["예약", "brand"] };
  const RSL = { reschedule: "일정 변경", changed_mind: "단순 변심", min_not_met: "최소 인원 미달", host_issue: "강사 사정", weather: "날씨" };
  const overrides = store.get("orderStatus", {});
  const rows = O.rows.map(r => {
    const d = day(r[1]), id = `ORD-${d.replace(/-/g, "")}-${String(r[0]).padStart(4, "0")}`, c = D.classes[r[4]];
    const st = overrides[id] || O.statuses[r[11]];
    const comm = r[11] === 1 ? Math.round(r[8] * CAT[c.c].commission_rate) : r[10] + r[9];
    return { id, d, sess: day(r[1] + r[2]), mem: `USR-${String(r[3]).padStart(5, "0")}`, c, ch: O.channels[r[5]], dev: O.devices[r[6]], party: r[7], list: r[8], disc: r[9],
      comm, contrib: st === "cancelled" ? 0 : comm - r[9], st, reason: r[12] >= 0 ? O.reasons[r[12]] : "", first: !!r[13], mon: +d.slice(5, 7) - 9 };
  });

  // ---------- 메뉴 ----------
  const IC = {
    overview: '<path d="M3 13h4v8H3zM10 8h4v13h-4zM17 3h4v18h-4z"/>', orders: '<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/>',
    classes: '<path d="M4 4h5v16H4zM10 4h5v10h-5zM16 4h4v13h-4z"/>', hosts: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    coupons: '<path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/><path d="M14 7v12" stroke-dasharray="2 2"/>', cohort: '<path d="M4 4h16v16H4zM4 10h16M4 15h16M10 4v16M15 4v16"/>',
    quality: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9c-4.5-1-8-4-8-9V7z"/><path d="M8.5 12l2.5 2.5L16 9.5"/>',
  };
  const VIEWS = [["overview", "개요"], ["orders", "주문"], ["classes", "클래스 심사"], ["hosts", "강사"], ["coupons", "쿠폰 시뮬레이터"], ["cohort", "재구매"], ["quality", "데이터 품질"]];
  $("#side").innerHTML = `<a class="dlogo" href="#overview"><i aria-hidden="true"></i>원데이랩 <span>운영</span></a>` + VIEWS.map(([k, n]) => `<a href="#${k}" data-v="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">${IC[k]}</svg>${n}<em class="k" data-k="${k}" hidden></em></a>`).join("")
    + `<p class="side-foot">데이터 기준일 2026.11.30<br>주문 100,000건 · 클래스 320개</p>`;
  $("#mobNav").innerHTML = VIEWS.map(([k, n]) => `<a href="#${k}" data-v="${k}">${n}</a>`).join("");
  const drawn = {};
  function route() {
    const v = VIEWS.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : "overview";
    closeD();
    VIEWS.forEach(([k]) => $("#v-" + k).hidden = k !== v);
    $$("[data-v]").forEach(a => a.toggleAttribute("aria-current", a.dataset.v === v));
    if (!drawn[v]) { drawn[v] = 1; ({ overview: drawOverview, orders: drawOrders, classes: drawKanban, hosts: drawHosts, coupons: drawSim, cohort: drawCohort, quality: drawQuality })[v](); }
    scrollTo(0, 0);
  }
  addEventListener("hashchange", route);

  // ---------- 개요 ----------
  let pickM = NM - 1, range = 12, metric = "contribution";
  const METRIC = { contribution: ["공헌이익", man, "원"], sales: ["순거래액", man, "원"], orders: ["주문", fmt, "건"], newBuyers: ["신규 구매자", fmt, "명"], coupon: ["쿠폰 사용률", v => pct(v), ""], loss: ["적자 주문 비율", v => pct(v, 2), ""] };
  function paintKpis() {
    const a = MON[pickM], b = MON[pickM - 1], y = MON[pickM - 12];
    const last12 = MON.slice(Math.max(0, pickM - 11), pickM + 1);
    $("#ovTitle").textContent = `${mlong(a.month)} 공헌이익 ${man(a.contribution)}원`;
    const cm = chg(a.contribution, b?.contribution || 0);
    $("#ovSub").textContent = b ? `지난달보다 ${Math.abs(cm * 100).toFixed(1)}% ${cm >= 0 ? "늘었어요" : "줄었어요"}${y ? ` · 1년 전보다 ${chg(a.contribution, y.contribution) >= 0 ? "+" : "−"}${Math.abs(chg(a.contribution, y.contribution) * 100).toFixed(0)}%` : ""} · 쿠폰 사용률 ${pct(a.coupon)}, 적자 주문 ${pct(a.loss, 2)}` : "";
    const d = (k, inv, isRate) => { if (!b) return `<span class="d flat">비교할 달 없음</span>`; const v = isRate ? a[k] - b[k] : chg(a[k], b[k]); const up = v >= 0; return `<span class="d ${up !== !!inv ? "up" : "down"}">${up ? "▲" : "▼"} ${isRate ? Math.abs(v * 100).toFixed(1) + "%p" : Math.abs(v * 100).toFixed(1) + "%"} <span>지난달 대비</span></span>`; };
    $("#kpiMain").innerHTML = [["contribution", "공헌이익", won(a.contribution)], ["sales", "순거래액", man(a.sales) + "원"], ["orders", "주문", fmt(a.orders) + "건"], ["newBuyers", "신규 구매자", fmt(a.newBuyers) + "명"]]
      .map(([k, n, v], i) => `<div class="kpi"><small>${n}</small><b class="num">${v}</b>${d(k)}<svg class="spark" id="ks${i}"></svg></div>`).join("");
    $("#kpiSub").innerHTML = [["coupon", "쿠폰 사용률", pct(a.coupon), 1], ["cancel", "취소율", pct(a.cancel), 1], ["noshow", "노쇼율", pct(a.noshow), 1], ["loss", "적자 주문 비율", pct(a.loss, 2), 1]]
      .map(([k, n, v]) => `<div class="kpi ${k === "loss" && a.loss > .05 ? "alert" : ""}"><small>${n}</small><b class="num">${v}</b>${d(k, true, true)}</div>`).join("");
    ["contribution", "sales", "orders", "newBuyers"].forEach((k, i) => spark($("#ks" + i), last12.map(r => r[k])));
  }
  let drawTrend;
  function drawOverview() {
    $("#metricSeg").innerHTML = Object.entries(METRIC).map(([k, [n]]) => `<button data-m="${k}" aria-pressed="${k === metric}">${n}</button>`).join("");
    $("#metricSeg").onclick = e => { const b = e.target.closest("[data-m]"); if (b) { metric = b.dataset.m; $$("#metricSeg [data-m]").forEach(x => x.setAttribute("aria-pressed", x === b)); drawTrend(); } };
    $("#rangeSeg").onclick = e => { const b = e.target.closest("[data-r]"); if (b) { range = +b.dataset.r; $$("#rangeSeg button").forEach(x => x.setAttribute("aria-pressed", x === b)); drawTrend(); } };
    drawTrend = bars($("#trend"), () => {
      const from = range ? NM - range : 0;
      return MON.slice(from).map((r, j) => { const i = from + j, [n, f, u] = METRIC[metric]; return { label: mlabel(r.month), v: r[metric], color: i === pickM ? "var(--brand)" : r.month === "2026-03" ? "#FFC46B" : "#F4C2D7", tip: `<b>${mlong(r.month)}</b><br>${n} ${f(r[metric])}${u}<br>주문 ${fmt(r.orders)} · 쿠폰 ${pct(r.coupon)} · 적자 ${pct(r.loss, 2)}`, i }; });
    }, { h: 300, fmtY: v => METRIC[metric][1](v), avg: true, onPick: d => { pickM = d.i; paintKpis(); drawTrend(); } });
    paintKpis();
    // 카테고리
    const by = {}; rows.forEach(r => { const k = r.c.c; (by[k] ??= { cm: 0, n: 0 }); by[k].cm += r.contrib; by[k].n++; });
    const mx = Math.max(...Object.values(by).map(v => v.cm));
    $("#catBars").innerHTML = Object.entries(by).sort((a, b) => b[1].cm - a[1].cm).map(([k, v]) => `<div class="catbar" data-cat="${k}" tabindex="0"><span><span class="dot" style="background:${CAT[k].color}"></span>${esc(CAT[k].name)}</span><i style="--w:${(v.cm / mx * 100).toFixed(1)}%;--c:${CAT[k].color}"></i><b class="num">${man(v.cm)}<small>${fmt(v.n)}건</small></b></div>`).join("");
    $("#catBars").onclick = e => { const b = e.target.closest("[data-cat]"); if (b) { location.hash = "orders"; setTimeout(() => { $("#oCat").value = b.dataset.cat; oPage = 0; drawOrderRows(); }, 0); } };
    const ch = [...A.channels2026].sort((a, b) => b.cm - a.cm);
    $("#chTable").innerHTML = `<thead><tr><th>채널</th><th class="r">주문</th><th class="r">공헌이익</th><th class="r">주문당</th><th class="r">쿠폰 사용</th><th class="r">첫 구매</th></tr></thead><tbody>`
      + ch.map(c => `<tr><td>${esc(CH[c.channel_id])}</td><td class="r num">${fmt(c.orders)}</td><td class="r num">${man(c.cm)}</td><td class="r num">${fmt(c.cm / c.orders)}원</td><td class="r num">${pct(c.coupon, 0)}</td><td class="r num">${fmt(c.first)}명</td></tr>`).join("") + "</tbody>";
  }

  // ---------- 주문 ----------
  let oPage = 0, oSort = [1, -1], sel = new Set();
  const PER = 30;
  function drawOrders() {
    $("#oStatus").innerHTML = `<option value="">모든 상태</option>` + Object.entries(STL).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join("");
    $("#oCh").innerHTML = `<option value="">모든 채널</option>` + D.channels.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
    $("#oCat").innerHTML = `<option value="">모든 카테고리</option>` + D.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
    ["#oQ", "#oMonth", "#oStatus", "#oCh", "#oCat"].forEach(s => $(s).addEventListener(s === "#oQ" ? "input" : "change", () => { oPage = 0; drawOrderRows(); }));
    ["#oCoupon", "#oLoss"].forEach(s => $(s).onclick = e => { const b = e.currentTarget; b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); oPage = 0; drawOrderRows(); });
    $("#oPrev").onclick = () => { oPage--; drawOrderRows(); };
    $("#oNext").onclick = () => { oPage++; drawOrderRows(); };
    $("#oTable thead").onclick = e => { const th = e.target.closest("th.sort"); if (!th) return; const k = +th.dataset.k; oSort = [k, oSort[0] === k ? -oSort[1] : -1]; drawOrderRows(); };
    $("#oAll").onchange = e => { pageRows.forEach(r => e.target.checked ? sel.add(r.id) : sel.delete(r.id)); drawOrderRows(); };
    $("#oTable tbody").onclick = e => {
      const tr = e.target.closest("tr[data-id]"); if (!tr) return;
      if (e.target.matches("input[type=checkbox]")) { e.target.checked ? sel.add(tr.dataset.id) : sel.delete(tr.dataset.id); paintBulk(); tr.classList.toggle("sel", e.target.checked); return; }
      openOrder(tr.dataset.id);
    };
    $("#bulk").onclick = e => {
      const b = e.target.closest("[data-bulk]");
      if (e.target.id === "bulkClear") { sel.clear(); drawOrderRows(); return; }
      if (!b) return;
      const to = b.dataset.bulk; let n = 0;
      rows.forEach(r => { if (sel.has(r.id) && r.st === "reserved") { r.st = to; r.contrib = to === "cancelled" ? 0 : r.comm - r.disc; overrides[r.id] = to; n++; } });
      store.set("orderStatus", overrides); const skipped = sel.size - n; sel.clear(); drawOrderRows();
      toast(`${fmt(n)}건을 ‘${STL[to][0]}’로 바꿨어요${skipped ? ` · 예약 상태가 아닌 ${fmt(skipped)}건은 건너뜀` : ""}`);
    };
    $("#csvBtn").onclick = () => {
      const list = filteredOrders();
      const head = "주문번호,주문일,수업일,회원,클래스ID,클래스,카테고리,채널,인원,정가,할인,공헌이익,상태,취소사유,첫구매";
      const csv = [head, ...list.map(r => [r.id, r.d, r.sess, r.mem, r.c.id, `"${r.c.t.replace(/"/g, '""')}"`, CAT[r.c.c].name, CH[r.ch], r.party, r.list, r.disc, r.contrib, STL[r.st][0], RSL[r.reason] || "", r.first ? "Y" : "N"].join(","))].join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })); a.download = `orders_${list.length}.csv`; a.click();
      toast(`${fmt(list.length)}건을 CSV로 내려받았어요`);
    };
    drawOrderRows();
  }
  function filteredOrders() {
    const q = $("#oQ").value.trim().toLowerCase(), m = $("#oMonth").value, st = $("#oStatus").value, ch = $("#oCh").value, cat = $("#oCat").value;
    const cp = $("#oCoupon").getAttribute("aria-pressed") === "true", loss = $("#oLoss").getAttribute("aria-pressed") === "true";
    const K = ["id", "d", , , , , , "party", "list", "disc", "contrib"][oSort[0]];
    return rows.filter(r => (!m || r.mon === +m) && (!st || r.st === st) && (!ch || r.ch === ch) && (!cat || r.c.c === cat) && (!cp || r.disc > 0) && (!loss || r.contrib < 0)
      && (!q || r.id.toLowerCase().includes(q) || r.mem.toLowerCase().includes(q) || r.c.t.toLowerCase().includes(q) || r.c.id.toLowerCase().includes(q)))
      .sort((a, b) => (a[K] > b[K] ? 1 : a[K] < b[K] ? -1 : 0) * oSort[1]);
  }
  let pageRows = [];
  function drawOrderRows() {
    const list = filteredOrders(), pages = Math.max(1, Math.ceil(list.length / PER));
    oPage = Math.min(Math.max(0, oPage), pages - 1);
    pageRows = list.slice(oPage * PER, oPage * PER + PER);
    $$("#oTable th.sort").forEach(th => th.setAttribute("aria-sort", +th.dataset.k === oSort[0] ? (oSort[1] > 0 ? "ascending" : "descending") : "none"));
    $("#oTable tbody").innerHTML = pageRows.map(r => `<tr data-id="${r.id}" class="${sel.has(r.id) ? "sel" : ""}"><td><input type="checkbox" ${sel.has(r.id) ? "checked" : ""} aria-label="${r.id} 선택"></td>
      <td class="num">${r.id.slice(13)}<span class="vs">${r.id.slice(4, 12)}</span></td><td class="num">${r.d.slice(5)}</td><td class="cl">${esc(r.c.t)}</td><td>${esc(CH[r.ch])}</td>
      <td class="r num">${r.party}</td><td class="r num">${fmt(r.list)}</td><td class="r num">${r.disc ? "−" + fmt(r.disc) : ""}</td><td class="r num ${r.contrib < 0 ? "neg" : ""}">${fmt(r.contrib)}</td>
      <td><span class="tag ${STL[r.st][1]}">${STL[r.st][0]}</span></td></tr>`).join("") || `<tr><td colspan="10" class="empty"><b>조건에 맞는 주문이 없어요</b></td></tr>`;
    const sum = list.reduce((t, r) => t + r.contrib, 0);
    $("#oInfo").textContent = `${fmt(list.length)}건 · 공헌이익 합계 ${man(sum)}원 · ${oPage + 1} / ${pages}쪽`;
    $("#oPrev").disabled = oPage === 0; $("#oNext").disabled = oPage >= pages - 1;
    $("#oAll").checked = pageRows.length > 0 && pageRows.every(r => sel.has(r.id));
    paintBulk();
  }
  const paintBulk = () => { $("#bulk").hidden = !sel.size; $("#bulkN").textContent = `${fmt(sel.size)}건 선택 (예약 상태만 바뀝니다)`; };
  var oDrawer = $("#oDrawer"), scrim = $("#scrim");
  function openOrder(id) {
    const r = rows.find(x => x.id === id);
    $("#odTitle").textContent = r.id;
    $("#odBody").innerHTML = `<div style="display:flex;gap:12px;align-items:center;margin-bottom:18px"><span style="width:96px;aspect-ratio:4/3;border-radius:10px;overflow:hidden;flex:none">${art(r.c.c, CAT[r.c.c].color, r.c.id)}</span><div><b>${esc(r.c.t)}</b><p class="muted" style="font-size:13px">${esc(HOSTS[r.c.h].name)} · ${esc(CAT[r.c.c].name)}</p></div></div>
      <dl class="kv"><dt>상태</dt><dd><span class="tag ${STL[r.st][1]}">${STL[r.st][0]}</span>${r.reason ? ` ${RSL[r.reason]}` : ""}</dd><dt>회원</dt><dd>${r.mem}${r.first ? ' <span class="tag brand">첫 구매</span>' : ""}</dd>
      <dt>주문일 → 수업일</dt><dd>${r.d} → ${r.sess}</dd><dt>채널 · 기기</dt><dd>${esc(CH[r.ch])} · ${r.dev}</dd><dt>인원</dt><dd>${r.party}명</dd>
      <dt>정가</dt><dd>${won(r.list)}</dd><dt>쿠폰 할인</dt><dd>${r.disc ? "−" + won(r.disc) + ` (${pct(r.disc / r.list)})` : "없음"}</dd><dt>결제</dt><dd>${won(r.list - r.disc)}</dd>
      <dt>수수료 (${pct(CAT[r.c.c].commission_rate, 0)})</dt><dd>${won(r.comm)}</dd><dt>공헌이익</dt><dd class="${r.contrib < 0 ? "neg" : ""}">${won(r.contrib)}${r.contrib < 0 ? " · 할인이 수수료보다 커서 적자" : ""}</dd>
      <dt>강사 정산</dt><dd>${r.st === "cancelled" ? "없음(취소)" : won(r.list - r.comm)}</dd></dl>`;
    oDrawer.classList.add("on"); scrim.classList.add("on");
  }
  function closeD() { oDrawer.classList.remove("on"); scrim.classList.remove("on"); }
  scrim.onclick = closeD; $("[data-close]").onclick = closeD;
  addEventListener("keydown", e => { if (e.key === "Escape") closeD(); });

  // ---------- 클래스 심사 칸반 ----------
  const COLS = [["active", "운영 중", "var(--good)"], ["review", "점검 필요", "var(--bad)"], ["paused", "일시 중지", "var(--ink-3)"]];
  const initial = c => (c.cx >= 0.13 || c.rt < 4.62 ? "review" : "active");
  let board = store.get("board", null) || Object.fromEntries(D.classes.map(c => [c.id, initial(c)]));
  const why = c => [c.cx >= 0.13 && `취소 ${pct(c.cx, 0)}`, c.rt < 4.62 && `평점 ${c.rt.toFixed(2)}`].filter(Boolean).join(" · ");
  function drawKanban() {
    $("#kCat").innerHTML = `<option value="">모든 카테고리</option>` + D.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
    $("#kCat").onchange = paintKanban; $("#kQ").oninput = paintKanban;
    $("#kReset").onclick = () => { board = Object.fromEntries(D.classes.map(c => [c.id, initial(c)])); store.set("board", board); paintKanban(); toast("처음 분류로 되돌렸어요"); };
    paintKanban();
  }
  function paintKanban() {
    const cat = $("#kCat").value, q = $("#kQ").value.trim();
    const list = D.classes.filter(c => (!cat || c.c === cat) && (!q || c.t.includes(q)));
    $("#kanban").innerHTML = COLS.map(([k, n, col]) => {
      const items = list.filter(c => board[c.id] === k).sort((a, b) => k === "review" ? b.cx - a.cx : b.n - a.n);
      return `<div class="col" data-col="${k}"><div class="col-h"><span class="dot" style="background:${col}"></span>${n}<span class="n">${items.length}</span></div><div class="col-b">`
        + items.slice(0, 60).map(c => `<div class="kc" draggable="true" data-id="${c.id}"><span class="mini">${art(c.c, CAT[c.c].color, c.id)}</span><div><b>${esc(c.t)}</b><span>★ ${c.rt.toFixed(2)} · 취소 ${pct(c.cx, 0)} · ${fmt(c.n)}건</span>${why(c) ? `<span class="why"> · ${why(c)}</span>` : ""}</div></div>`).join("")
        + (items.length > 60 ? `<p class="more">외 ${items.length - 60}개 · 검색으로 좁혀 보세요</p>` : "") + `</div></div>`;
    }).join("");
    const nrev = D.classes.filter(c => board[c.id] === "review").length, kb = $('[data-k="classes"]');
    kb.hidden = !nrev; kb.textContent = nrev;
  }
  let dragId = null;
  $("#kanban").addEventListener("dragstart", e => { const k = e.target.closest(".kc"); if (!k) return; dragId = k.dataset.id; k.classList.add("drag"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId); });
  $("#kanban").addEventListener("dragend", e => { e.target.closest?.(".kc")?.classList.remove("drag"); $$(".col").forEach(c => c.classList.remove("over")); });
  $("#kanban").addEventListener("dragover", e => { const col = e.target.closest(".col"); if (!col) return; e.preventDefault(); $$(".col").forEach(c => c.classList.toggle("over", c === col)); });
  $("#kanban").addEventListener("drop", e => {
    const col = e.target.closest(".col"); if (!col || !dragId) return; e.preventDefault();
    const to = col.dataset.col, c = D.classes.find(x => x.id === dragId);
    if (board[dragId] !== to) { board[dragId] = to; store.set("board", board); paintKanban(); toast(`‘${c.t}’ → ${COLS.find(x => x[0] === to)[1]}`); }
    dragId = null;
  });

  // ---------- 강사 ----------
  let hSort = ["cm", -1];
  function drawHosts() {
    const agg = Object.fromEntries(D.hosts.map(h => [h.id, { h, n: 0, cm: 0, settle: 0, cancel: 0, people: 0 }]));
    rows.forEach(r => { const a = agg[r.c.h]; a.n++; a.cm += r.contrib; if (r.st !== "cancelled") { a.settle += r.list - r.comm; a.people += r.party; } else a.cancel++; });
    D.hosts.forEach(h => { const cs = D.classes.filter(c => c.h === h.id), rc = cs.reduce((t, c) => t + c.rc, 0); Object.assign(agg[h.id], { k: cs.length, rt: rc ? cs.reduce((t, c) => t + c.rt * c.rc, 0) / rc : 0, cx: agg[h.id].n ? agg[h.id].cancel / agg[h.id].n : 0, name: h.name }); });
    const paint = () => {
      const list = Object.values(agg).sort((a, b) => (a[hSort[0]] > b[hSort[0]] ? 1 : -1) * hSort[1]);
      const cols = [["name", "스튜디오"], ["k", "클래스"], ["n", "주문"], ["people", "수강생"], ["settle", "강사 정산"], ["cm", "공헌이익"], ["rt", "평점"], ["cx", "취소율"]];
      $("#hTable").innerHTML = `<thead><tr><th>#</th>${cols.map(([k, n]) => `<th class="sort ${k === "name" ? "" : "r"}" data-k="${k}" aria-sort="${hSort[0] === k ? (hSort[1] > 0 ? "ascending" : "descending") : "none"}">${n}</th>`).join("")}</tr></thead><tbody>`
        + list.map((a, i) => `<tr><td class="muted">${i + 1}</td><td><a href="../host/" data-host="${a.h.id}" style="font-weight:600"><span class="dot" style="background:${CAT[a.h.category_id].color}"></span>${esc(a.name)}</a></td><td class="r num">${a.k}</td><td class="r num">${fmt(a.n)}</td><td class="r num">${fmt(a.people)}</td><td class="r num">${man(a.settle)}</td><td class="r num">${man(a.cm)}</td><td class="r num">${a.rt.toFixed(2)}</td><td class="r num ${a.cx >= .13 ? "neg" : ""}">${pct(a.cx)}</td></tr>`).join("") + "</tbody>";
    };
    $("#hTable").onclick = e => {
      const a = e.target.closest("[data-host]"); if (a) { store.set("studio", a.dataset.host); return; }
      const th = e.target.closest("th.sort"); if (th) { const k = th.dataset.k; hSort = [k, hSort[0] === k ? -hSort[1] : (k === "name" ? 1 : -1)]; paint(); }
    };
    paint();
  }

  // ---------- 쿠폰 시뮬레이터 ----------
  const live = rows.filter(r => r.st !== "cancelled");
  const used = live.filter(r => r.disc > 0);
  const actual = { cm: live.reduce((t, r) => t + r.comm - r.disc, 0), disc: used.reduce((t, r) => t + r.disc, 0), loss: live.filter(r => r.comm - r.disc < 0).length };
  const PRESETS = [["기획안 (2인 5,000원 · 10%)", 5000, 10, 2], ["모두 3,000원 · 5%", 3000, 5, 1], ["상한만 15%", 15000, 15, 1], ["3월처럼 (상한 없음)", 15000, 30, 1], ["쿠폰 없음", 0, 0, 1]];
  function drawSim() {
    $("#presets").innerHTML = PRESETS.map((p, i) => `<button class="chip" data-p="${i}" aria-pressed="false">${p[0]}</button>`).join("");
    $("#presets").onclick = e => { const b = e.target.closest("[data-p]"); if (!b) return; const [, a, c, m] = PRESETS[b.dataset.p]; $("#sAmt").value = a; $("#sCap").value = c; $("#sMin").value = m; sim(); $$("#presets .chip").forEach(x => x.setAttribute("aria-pressed", x === b)); };
    ["#sAmt", "#sCap", "#sMin"].forEach(s => $(s).oninput = () => { $$("#presets .chip").forEach(x => x.setAttribute("aria-pressed", "false")); sim(); });
    $("#sAmt").value = 5000; $("#sCap").value = 10; $("#sMin").value = 2; $("#presets .chip").setAttribute("aria-pressed", "true");
    sim();
  }
  function sim() {
    const amt = +$("#sAmt").value, cap = +$("#sCap").value / 100, min = +$("#sMin").value;
    $("#oAmt").textContent = won(amt); $("#oCap").textContent = cap ? pct(cap, 0) : "없음"; $("#oMin").textContent = min + "명 이상";
    let disc = 0, loss = 0, got = 0;
    used.forEach(r => { const d = r.party >= min ? Math.min(amt, Math.floor(r.list * cap)) : 0; disc += d; if (d) got++; if (r.comm - d < 0) loss++; });
    const cm = actual.cm + actual.disc - disc, diff = cm - actual.cm, mx = Math.max(cm, actual.cm);
    $("#simOut").innerHTML = `<div class="simres">
      <div><small class="muted">9~11월 공헌이익 변화</small><div class="big num ${diff < 0 ? "neg" : "good-t"}">${diff >= 0 ? "+" : "−"}${man(Math.abs(diff))}원</div><p class="muted" style="font-size:13px">${diff >= 0 ? "실제보다" : "실제보다"} ${Math.abs(diff / actual.cm * 100).toFixed(1)}% ${diff >= 0 ? "많아요" : "적어요"} · 쿠폰 받는 주문 ${fmt(got)}건 / 원래 쿠폰 쓴 주문 ${fmt(used.length)}건</p></div>
      <div class="row"><span>실제</span><i style="--w:${(actual.cm / mx * 100).toFixed(1)}%;--c:#C5CAD3"></i><b class="num">${man(actual.cm)}</b></div>
      <div class="row"><span>새 규칙</span><i style="--w:${(cm / mx * 100).toFixed(1)}%;--c:var(--brand)"></i><b class="num">${man(cm)}</b></div>
      <div class="facts"><div><small>쿠폰 비용</small><b>${man(disc)}</b></div><div><small>적자 주문</small><b class="${loss ? "neg" : ""}">${fmt(loss)}건</b></div><div><small>적자 비율</small><b>${pct(loss / live.length, 2)}</b></div></div>
      <p class="muted" style="font-size:12px">실제 쿠폰 비용 ${man(actual.disc)}원, 적자 주문 ${fmt(actual.loss)}건(${pct(actual.loss / live.length, 2)}). 원래 쿠폰을 쓴 주문만 새 쿠폰을 받는다고 가정했고, 쿠폰 때문에 늘거나 줄 주문 수는 반영하지 않았어요.</p></div>`;
  }

  // ---------- 코호트 ----------
  function drawCohort() {
    const end = new Date("2026-11-30"), W = [30, 60, 90, 180];
    $("#cohort").innerHTML = `<thead><tr><th>첫 구매 달</th><th>인원</th>${W.map(w => `<th>${w}일 안</th>`).join("")}</tr></thead><tbody>`
      + A.cohort.map(r => {
        const start = new Date(r.m + "-01"); start.setMonth(start.getMonth() + 1);
        return `<tr><td>${mlong(r.m)}</td><td class="num">${fmt(r.size)}</td>` + W.map(w => {
          const ok = (end - start) / 864e5 >= w; const v = r["d" + w];
          return ok ? `<td class="h num" style="background:rgba(214,41,118,${(v / .45 * .85 + .05).toFixed(2)});${v > .25 ? "color:#fff" : ""}">${pct(v, 1)}</td>` : `<td class="na">·</td>`;
        }).join("") + "</tr>";
      }).join("") + "</tbody>";
  }

  // ---------- 데이터 품질 ----------
  function drawQuality() {
    const R = A.report;
    const items = [
      [fmt(R.cancelled_with_payment) + "건", "취소됐는데 결제 금액이 남아 있음", "환불액 칸이 없어 취소 주문도 매출로 잡혔습니다.", "취소 시 환불액을 자동으로 채우는 트리거"],
      [fmt(R.loss_orders) + "건", "할인이 수수료보다 큰 적자 주문", "할인 상한이 없어 쿠폰 하나로 주문이 손해가 됐습니다.", "새 주문은 할인 30% 상한 · 적자 주문 금지 제약"],
      [fmt(R.completed_without_rating) + "건", "수강 완료인데 별점 없음", "별점이 주문 행에 섞여 있어 빈칸과 0점을 구분하기 어려웠습니다.", "리뷰를 별도 테이블로 분리, 완료 주문만 리뷰 가능"],
      ["8개", "카테고리별 수수료율이 어디에도 없음", "수수료를 주문 금액에서 거꾸로 계산해야 했습니다.", "categories.commission_rate 로 명시"],
      ["0건", "신규·재구매 표기 오류", "회원별 첫 주문을 다시 계산해 원본 표기와 대조했습니다.", "orders.is_first_order · members.first_order_at"],
      ["74곳", "강사(클래스 제공자) 정보 없음", "정산·강사 화면을 만들 수 없었습니다. 시연용 스튜디오를 묶어 만들었습니다.", "hosts 테이블 + classes.host_id, 강사는 자기 주문만 조회(RLS)"],
    ];
    $("#quality").innerHTML = items.map(([n, h, p, f]) => `<div class="q"><b class="num">${n}</b><h3>${h}</h3><p>${p}</p><p class="fix">→ ${f}</p></div>`).join("");
  }

  paintKanbanBadge();
  function paintKanbanBadge() { const n = D.classes.filter(c => board[c.id] === "review").length, kb = $('[data-k="classes"]'); kb.hidden = !n; kb.textContent = n; }
  route();
}
