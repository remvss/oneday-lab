/* 고객 메인 페이지 동작 */
{
  const { $, $$, esc, fmt, won, man, store, art, carousel, ICONS, toast, rolebar } = UI;
  const D = window.COMMON;
  const CAT = Object.fromEntries(D.categories.map(c => [c.id, c]));
  const REG = Object.fromEntries(D.regions.map(r => [r.id, r]));
  const HOST = Object.fromEntries(D.hosts.map(h => [h.id, h]));
  const BY = Object.fromEntries(D.classes.map(c => [c.id, c]));
  const COUP = D.coupons.filter(c => !c.is_legacy);
  const SHORT = { "seoul-gangnam": "강남", "seoul-seongsu": "성수", "seoul-hongdae": "홍대", "seoul-etc": "서울 기타", "gyeonggi-incheon": "경기·인천", busan: "부산", jeju: "제주", etc: "기타 지방" };
  const cls = D.classes;
  const byHot = [...cls].sort((a, b) => b.hot - a.hot);
  const HOT10 = new Set(byHot.slice(0, 10).map(c => c.id));
  const duoCut = [...cls].map(c => c.duo).sort((a, b) => b - a)[Math.floor(cls.length / 4)];
  const isDuo = c => c.duo >= duoCut;
  const score = c => c.rt * 10 + Math.log10(c.hot + 1) * 2 + Math.log10(c.rc + 1);

  rolebar("shop");
  $(".s-ico").innerHTML = ICONS.search;
  $$("[data-close]").forEach(b => b.innerHTML = ICONS.close);

  // ---------- 상태 ----------
  let wish = store.get("wish", []);
  let books = store.get("books", []);
  const saveWish = () => { store.set("wish", wish); paintCounts(); };
  const saveBooks = () => { store.set("books", books); paintCounts(); };
  function paintCounts() {
    const w = $("#wishN"), b = $("#bookN");
    w.textContent = wish.length; w.classList.toggle("on", wish.length > 0);
    b.textContent = books.length; b.classList.toggle("on", books.length > 0);
    $$(".heart[data-id], .wish[data-id]").forEach(h => h.setAttribute("aria-pressed", wish.includes(h.dataset.id)));
  }
  function toggleWish(id) {
    const on = !wish.includes(id);
    wish = on ? [id, ...wish] : wish.filter(x => x !== id);
    saveWish(); renderWish();
    toast(on ? "찜 목록에 담았어요" : "찜을 해제했어요");
  }

  // ---------- 카드 ----------
  // 클래스 사진: 소분류마다 실사 사진(없으면 그림)
  const PH = window.PHOTOS || {};
  const thumb = (c, eager) => PH[c.s]
    ? `<img src="img/sub/${c.s}.jpg" alt="${esc(c.t.replace(/^\[[^\]]*\]\s*/, ""))} 사진" ${eager ? "" : 'loading="lazy"'} decoding="async" width="800" height="600">`
    : art(c.c, CAT[c.c].color, c.id, { label: CAT[c.c].name });
  const kmTxt = km => km < 1 ? Math.round(km * 1000 / 10) * 10 + "m" : km.toFixed(1) + "km";
  function card(c, rank, km) {
    return `<article class="ccard" data-open="${c.id}" tabindex="0" aria-label="${esc(c.t)}">
      <div class="thumb">${thumb(c)}${rank ? `<span class="rank">${rank}</span>` : ""}
        <button class="heart" data-id="${c.id}" aria-label="찜하기" aria-pressed="${wish.includes(c.id)}">${ICONS.heart}</button></div>
      <div class="meta"><span>${esc(CAT[c.c].name)}</span><span>${km == null ? esc(SHORT[c.r]) : `${esc(HOST[c.h].area)} · <b class="dist">${kmTxt(km)}</b>`}</span></div>
      <h3>${esc(c.t)}</h3>
      <div class="line"><span class="star">${c.rt.toFixed(1)} <small>(${fmt(c.rc)})</small></span>${HOT10.has(c.id) ? '<span class="tag hot">인기</span>' : ""}${isDuo(c) ? '<span class="tag brand">둘이 듣기</span>' : ""}</div>
      <div class="price">${won(c.p)}<small>1인</small></div>
    </article>`;
  }
  document.addEventListener("click", e => {
    const h = e.target.closest(".heart[data-id]");
    if (h) { e.stopPropagation(); toggleWish(h.dataset.id); return; }
    const o = e.target.closest("[data-open]");
    if (o) openDetail(o.dataset.open);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.matches?.("[data-open]")) openDetail(e.target.dataset.open);
    if (e.key === "Escape") closeAll();
  });

  // ---------- 헤더 카테고리 ----------
  $("#catBar").innerHTML = `<button class="all" id="allMenu" aria-haspopup="dialog" aria-controls="catDrawer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>전체</button>`
    + D.categories.map(c => `<a href="#explore" data-cat="${c.id}">${esc(c.name)}</a>`).join("");
  $("#catBar").addEventListener("click", e => {
    if (e.target.closest("#allMenu")) { openCatMenu(); return; }
    const a = e.target.closest("[data-cat]"); if (a) { e.preventDefault(); setFilter({ cat: a.dataset.cat }); }
  });
  // 전체 카테고리: 대분류 → 중분류 → 소분류를 차례로 골라 아래 '보기'로 적용
  const SUB = Object.fromEntries(D.subs.map(x => [x.id, x]));
  const MID = Object.fromEntries(D.mids.map(x => [x.id, x]));
  let mpick = { cat: D.categories[0].id, mid: "", sub: "" };
  const cnt = p => cls.filter(c => (!p.cat || c.c === p.cat) && (!p.mid || c.m === p.mid) && (!p.sub || c.s === p.sub)).length;
  const opt = (k, v, sel, label, n, extra = "") => `<button role="option" data-${k}="${v}" aria-selected="${sel}" class="${extra}">${label}<small>${n}</small>${k !== "sub" && v ? '<span class="chev">›</span>' : ""}</button>`;
  function drawMenu() {
    $("#cmL1").innerHTML = D.categories.map(c => `<button role="option" data-cat1="${c.id}" aria-selected="${mpick.cat === c.id}"><span class="ic">${art(c.id, c.color, "cm-" + c.id, { label: "" })}</span>${esc(c.name)}<span class="chev">›</span></button>`).join("");
    const mids = D.mids.filter(m => m.cat === mpick.cat);
    $("#cmL2").innerHTML = opt("mid", "", !mpick.mid, "전체", cnt({ cat: mpick.cat }), "all") + mids.map(m => opt("mid", m.id, mpick.mid === m.id, esc(m.name), m.n)).join("");
    $("#cmL3").innerHTML = mpick.mid
      ? opt("sub", "", !mpick.sub, "전체", MID[mpick.mid].n, "all") + MID[mpick.mid].subs.map(id => opt("sub", id, mpick.sub === id, esc(SUB[id].name), SUB[id].n)).join("")
      : `<p class="hint">중분류를 고르면<br>소분류가 나와요</p>`;
    const path = [esc(CAT[mpick.cat].name), mpick.mid && esc(MID[mpick.mid].name), mpick.sub && esc(SUB[mpick.sub].name)].filter(Boolean);
    $("#cmPath").innerHTML = path.map((t, i) => i === path.length - 1 ? `<b>${t}</b>` : t).join("<i>›</i>");
    $("#cmGo").textContent = `클래스 ${fmt(cnt(mpick))}개 보기`;
  }
  $("#catDrawer").addEventListener("click", e => {
    const c = e.target.closest("[data-cat1]"), m = e.target.closest("[data-mid]"), x = e.target.closest("[data-sub]");
    if (c) mpick = { cat: c.dataset.cat1, mid: "", sub: "" };
    else if (m) mpick = { ...mpick, mid: m.dataset.mid, sub: "" };
    else if (x) mpick = { ...mpick, sub: x.dataset.sub };
    else return;
    drawMenu();
  });
  $("#cmReset").onclick = () => { mpick = { cat: D.categories[0].id, mid: "", sub: "" }; drawMenu(); };
  $("#cmGo").onclick = () => { closeAll(); setFilter({ cat: mpick.cat, mid: mpick.mid, sub: mpick.sub }); };
  const openCatMenu = () => { if (F.cat) mpick = { cat: F.cat, mid: F.mid, sub: F.sub }; drawMenu(); openDrawer("#catDrawer"); };

  // ---------- 1. 메인 배너 ----------
  const topCat = Object.entries(cls.reduce((m, c) => (m[c.c] = (m[c.c] || 0) + c.hot, m), {})).sort((a, b) => b[1] - a[1])[0][0];
  const best = byHot[0];
  const topRated = cls.filter(c => c.rc >= 200).sort((a, b) => b.rt - a.rt)[0];
  const ticket = (amt, sub, color) => `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="300" fill="${color}"/>
    <circle cx="330" cy="40" r="90" fill="#fff" opacity=".07"/><circle cx="60" cy="270" r="110" fill="#fff" opacity=".06"/>
    <g transform="translate(200 150) rotate(-8)"><path d="M-130-62h260a12 12 0 0 1 12 12v30a20 20 0 0 0 0 40v30a12 12 0 0 1-12 12h-260a12 12 0 0 1-12-12v-30a20 20 0 0 0 0-40v-30a12 12 0 0 1 12-12z" fill="#fff"/>
    <path d="M60-50v100" stroke="${color}" stroke-dasharray="6 6" stroke-width="2" opacity=".5"/>
    <text x="-40" y="8" text-anchor="middle" font-size="40" font-weight="800" fill="${color}" font-family="Pretendard Variable, sans-serif">${amt}</text>
    <text x="-40" y="36" text-anchor="middle" font-size="14" fill="#8A8F99" font-family="Pretendard Variable, sans-serif">${sub}</text>
    <text x="100" y="8" text-anchor="middle" font-size="16" font-weight="700" fill="${color}" font-family="Pretendard Variable, sans-serif">COUPON</text></g></svg>`;
  const slides = [
    { bg: CAT[best.c].color, eyebrow: "이번 시즌 예약 1위", title: esc(best.t).replace(/^\[(.+?)\] /, "<small>$1</small>"), desc: `최근 3개월 ${fmt(best.hot)}건 예약 · 평점 ${best.rt.toFixed(1)} · 1인 ${won(best.p)}`, cta: "클래스 보기", act: () => openDetail(best.id), pic: thumb(best, true) },
    { bg: "#D62976", eyebrow: "새 쿠폰", title: "친구와 둘이 들으면<br>5,000원 할인", desc: "2명 이상 예약하면 자동으로 적용돼요. 결제 금액의 10%까지 할인됩니다.", cta: "둘이 듣기 좋은 클래스", act: () => setFilter({ duo: true }), pic: ticket("5,000원", "2인 이상 예약 시", "#D62976") },
    { bg: CAT[topCat].color, eyebrow: "요즘 많이 찾는 카테고리", title: `${esc(CAT[topCat].name)}<br>클래스 모아보기`, desc: `${cls.filter(c => c.c === topCat).length}개 클래스 · 최근 3개월 ${fmt(cls.filter(c => c.c === topCat).reduce((t, c) => t + c.hot, 0))}건 예약`, cta: "카테고리 보기", act: () => setFilter({ cat: topCat }), pic: thumb(cls.filter(c => c.c === topCat).sort((a, b) => b.hot - a.hot)[0], true) },
    { bg: "#16181D", eyebrow: "처음이라면", title: "첫 수강은<br>3,000원 할인", desc: "원데이랩에서 처음 예약할 때 자동으로 적용돼요. 결제 금액의 5%까지 할인됩니다.", cta: "추천 클래스 보기", act: () => setFilter({ sort: "rec" }), pic: ticket("3,000원", "첫 예약 시", "#16181D") },
    { bg: CAT[topRated.c].color, eyebrow: "후기 200개 이상 중 평점 1위", title: esc(topRated.t).replace(/^\[(.+?)\] /, "<small>$1</small>"), desc: `평점 ${topRated.rt.toFixed(2)} · 후기 ${fmt(topRated.rc)}개 · 1인 ${won(topRated.p)}`, cta: "후기 보기", act: () => openDetail(topRated.id), pic: thumb(topRated, true) },
  ];
  $("#heroTrack").innerHTML = slides.map((s, i) => `<div class="slide" style="background:${s.bg};--bg:${s.bg}" role="group" aria-roledescription="slide" aria-label="${i + 1} / ${slides.length}">
      <div class="txt"><span class="eyebrow">${s.eyebrow}</span><h2>${s.title}</h2><p>${esc(s.desc)}</p><button class="btn" data-slide="${i}">${s.cta} →</button></div>
      <div class="pic">${s.pic}</div></div>`).join("");
  $("#heroTrack").addEventListener("click", e => { const b = e.target.closest("[data-slide]"); if (b) slides[b.dataset.slide].act(); });
  $("#heroPrev").innerHTML = ICONS.prev; $("#heroNext").innerHTML = ICONS.next;
  heroSlider($("#hero"), 5000);
  // 좌우로 미끄러지는 배너: 양 끝에 복제 슬라이드를 붙여 마지막 → 첫 장도 같은 방향으로 이어서 넘어갑니다.
  function heroSlider(root, interval) {
    const track = $("#heroTrack"), vp = $(".viewport", root), n = track.children.length;
    const first = track.firstElementChild, last = track.lastElementChild;
    track.prepend(Object.assign(last.cloneNode(true), { inert: true }));
    track.append(Object.assign(first.cloneNode(true), { inert: true }));
    const real = [...track.children].slice(1, n + 1);
    let pos = 1, timer = 0, hold = false, stopped = false, visible = true;
    const cur = () => (pos - 1 + n) % n;
    const set = (p, anim = true) => {
      track.classList.toggle("jump", !anim);
      pos = p; track.style.transform = `translateX(${-p * 100}%)`;
      if (!anim) void track.offsetWidth;
      paint();
    };
    const move = d => { if (pos <= 0) set(n, false); else if (pos >= n + 1) set(1, false); set(pos + d); };
    track.addEventListener("transitionend", e => { if (e.target !== track) return; if (pos === 0) set(n, false); else if (pos === n + 1) set(1, false); });
    const dots = $("#heroDots");
    dots.innerHTML = real.map((_, k) => `<button aria-label="${k + 1}번째 배너"></button>`).join("");
    function paint() {
      const i = cur();
      $$("button", dots).forEach((b, k) => b.toggleAttribute("aria-current", k === i));
      real.forEach((sl, k) => sl.inert = k !== i);
      $("#heroNum").textContent = `${i + 1} / ${n}`;
      root.classList.toggle("paused", hold || stopped);
      $("#heroPlay").innerHTML = stopped ? ICONS.play : ICONS.pause;
      $("#heroPlay").setAttribute("aria-label", stopped ? "자동 넘김 켜기" : "자동 넘김 멈추기");
    }
    function restart() {
      clearInterval(timer);
      timer = setInterval(() => { if (!hold && visible && !stopped && !document.hidden) move(1); }, interval);
      const c = $("button[aria-current]", dots); if (c) { c.removeAttribute("aria-current"); void c.offsetWidth; } paint();
    }
    root.style.setProperty("--dur", interval + "ms");
    dots.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { set($$("button", dots).indexOf(b) + 1); restart(); } });
    $("#heroPrev").addEventListener("click", () => { move(-1); restart(); });
    $("#heroNext").addEventListener("click", () => { move(1); restart(); });
    $("#heroPlay").addEventListener("click", () => { stopped = !stopped; restart(); });
    root.addEventListener("mouseenter", () => { hold = true; paint(); });
    root.addEventListener("mouseleave", () => { hold = false; restart(); });
    root.addEventListener("focusin", () => { hold = true; paint(); });
    root.addEventListener("focusout", () => { hold = false; paint(); });
    track.addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); move(e.key === "ArrowRight" ? 1 : -1); restart(); } });
    // 손가락·마우스로 밀어서 넘기기
    let drag = null;
    vp.addEventListener("pointerdown", e => { if (e.button) return; if (pos <= 0) set(n, false); else if (pos >= n + 1) set(1, false); drag = { x: e.clientX, y: e.clientY, w: vp.clientWidth, dx: 0, on: false }; hold = true; });
    addEventListener("pointermove", e => {
      if (!drag) return;
      drag.dx = e.clientX - drag.x;
      if (!drag.on && Math.abs(drag.dx) > 6 && Math.abs(drag.dx) > Math.abs(e.clientY - drag.y)) { drag.on = true; track.classList.add("drag"); }
      if (drag.on) track.style.transform = `translateX(calc(${-pos * 100}% + ${drag.dx}px))`;
    });
    const end = () => {
      if (!drag) return;
      const { on, dx, w } = drag; drag = null; hold = root.matches(":hover"); track.classList.remove("drag");
      if (on) { track.addEventListener("click", e => e.stopPropagation(), { capture: true, once: true }); if (Math.abs(dx) > w * .15) move(dx < 0 ? 1 : -1); else set(pos); }
      restart();
    };
    addEventListener("pointerup", end); addEventListener("pointercancel", end);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(root);
    set(1, false); restart();
  }

  // ---------- 2. 지도로 찾기 ----------
  const regCount = Object.fromEntries(D.regions.map(r => [r.id, cls.filter(c => c.r === r.id).length]));
  const byHost = {}; cls.forEach(c => (byHost[c.h] ||= []).push(c));
  const studios = D.hosts.filter(h => byHost[h.id]);
  const avgOf = list => {
    const people = list.reduce((t, c) => t + c.rc, 0);
    return [man(list.reduce((t, c) => t + c.p, 0) / list.length) + "원", "★ " + (list.reduce((t, c) => t + c.rt * c.rc, 0) / people).toFixed(2)];
  };
  const MAP = L.map("map", { scrollWheelZoom: false, zoomSnap: .5, minZoom: 6, maxZoom: 18, preferCanvas: false }).setView([36.3, 127.8], 7);
  // 시·군·구 경계 지도: 클래스가 많은 구역일수록 진한 분홍
  MAP.attributionControl.setPrefix(false).addAttribution("경계: 통계청 2013 · southkorea-maps");
  // 동네 단위로 확대하면 실제 지도(역·도로·아파트·공원)를 사이트 톤으로 눌러 깔아 줍니다.
  const DETAIL = 11;
  const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, className: "g-tiles", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자' });
  // 줌 10→12 사이에서 그래픽 지도와 실제 지도를 서서히 겹쳐 바꿉니다(0=그래픽, 1=실제 지도).
  const mixOf = z => Math.min(1, Math.max(0, (z - 10) / 2));
  let mixT = 0;
  const detail = () => mixT >= .5;
  MAP.setMaxBounds([[32.4, 124.2], [39.4, 131.4]]);
  const svgR = L.svg({ padding: .5 });
  const DC = {}; studios.forEach(h => (DC[h.dc] ||= []).push(h));
  const dcN = code => (DC[code] || []).reduce((t, h) => t + byHost[h.id].length, 0);
  const maxDc = Math.max(...Object.keys(DC).map(dcN));
  const DCF = Object.fromEntries(window.DISTRICTS.features.map(f => [f.properties.code, f.properties]));
  let selDc = null;
  // 시·도마다 키컬러 스펙트럼(보라~청보라)에서 조금씩 다른 연보라, 클래스가 많을수록 살짝 진하게
  const HUE = { "서울": 272, "인천": 252, "경기": 262, "강원": 246, "충북": 282, "충남": 292, "세종": 286, "대전": 276, "전북": 300, "전남": 294,
    "광주": 284, "경북": 256, "경남": 268, "대구": 250, "울산": 278, "부산": 288, "제주": 298 };
  const fillOf = (p, n) => `hsl(${HUE[p.prov]}, ${n ? 62 : 48}%, ${(n ? 88 - 14 * Math.sqrt(n / maxDc) : 93).toFixed(1)}%)`;
  const styleOf = f => {
    const p = f.properties, n = dcN(p.code), sel = p.code === selDc, t = mixT;
    const line = t < .5 ? (sel ? "#6D3FB8" : "#FFFFFF") : (sel ? "#2B2F38" : "#7A808C");
    return { fillColor: fillOf(p, n), fillOpacity: (1 - t) * (sel && t > 0 ? .9 : 1), color: line, weight: sel ? 3 : 1.2, opacity: t < .5 ? 1 : (sel ? .9 : .5), dashArray: null };
  };;
  const DCL = L.geoJSON(window.DISTRICTS, { renderer: svgR, style: styleOf, onEachFeature: (f, l) => {
    const p = f.properties, n = dcN(p.code);
    l.bindTooltip(`<b>${esc(p.prov)} ${esc(p.name)}</b><span>${n ? `클래스 ${n}개` : "아직 클래스 없음"}</span>`, { sticky: true, direction: "top", offset: [0, -8], className: "dc-tip" });
    l.on({
      mouseover: () => { if (p.code !== selDc) l.setStyle(detail() ? { color: "#2B2F38", weight: 2, opacity: .8 } : { color: "#8A5CD6", weight: 2.2 }); l.bringToFront(); },
      mouseout: () => DCL.resetStyle(l),
      click: e => setDistrict(p.code, e.latlng),
    });
  } }).addTo(MAP);
  const dcLayer = code => DCL.getLayers().find(l => l.feature.properties.code === code);
  const restyle = () => DCL.eachLayer(l => DCL.resetStyle(l));
  const label = (ll, t, cls) => L.marker(ll, { interactive: false, keyboard: false, icon: L.divIcon({ className: "g-lbl " + cls, iconSize: null, html: `<span>${t}</span>` }) });
  const cityL = L.layerGroup([["서울", 37.60, 126.99], ["인천", 37.46, 126.70], ["수원", 37.27, 127.01], ["강릉", 37.75, 128.88], ["대전", 36.35, 127.38],
    ["대구", 35.87, 128.60], ["전주", 35.82, 127.15], ["광주", 35.16, 126.85], ["부산", 35.18, 129.07], ["제주", 33.40, 126.55]].map(([t, la, lo]) => label([la, lo], t, "city")));
  const lblHot = L.layerGroup(Object.values(DCF).filter(p => dcN(p.code)).map(p => label(p.c, esc(p.name), "dc hot")));
  const lblAll = L.layerGroup(Object.values(DCF).filter(p => !dcN(p.code)).map(p => label(p.c, esc(p.name), "dc")));
  const decor = () => {
    const z = MAP.getZoom();
    if (z < 9.5) { cityL.addTo(MAP); lblHot.remove(); } else if (z < 12.5) { cityL.remove(); lblHot.addTo(MAP); } else { cityL.remove(); lblHot.remove(); }
    if (z >= 11 && z < 12.5) lblAll.addTo(MAP); else lblAll.remove();
    mix(z);
  };
  const mix = z => {
    const t = mixOf(z);
    if (z >= 9 && !MAP.hasLayer(tiles)) { tiles.setOpacity(0).addTo(MAP); tiles.getContainer().style.transition = "opacity .55s ease"; }
    if (MAP.hasLayer(tiles)) tiles.setOpacity(t);
    if (t !== mixT) { mixT = t; restyle(); }
  };
  // 확대·축소 애니메이션이 시작될 때 목표 줌으로 바로 전환을 시작해 움직임과 함께 섞이게 합니다.
  MAP.on("zoomanim", e => mix(e.zoom));
  MAP.on("zoomend", decor); decor();
  MAP.getContainer().addEventListener("click", () => MAP.scrollWheelZoom.enable(), { once: true });
  new ResizeObserver(() => MAP.invalidateSize()).observe(MAP.getContainer());
  const pins = L.layerGroup().addTo(MAP);
  let focusReg = null, near = null;  // near = { at, km, mine }
  // 가까운 공방끼리는 화면에서 한 덩어리로 묶어 개수를 보여 줍니다(확대하면 풀림).
  function drawPins() {
    pins.clearLayers();
    const cells = {}, z = MAP.getZoom();
    studios.forEach(h => { const p = MAP.project([h.lat, h.lng], z); const k = z >= 14 ? h.id : Math.floor(p.x / 64) + ":" + Math.floor(p.y / 64); (cells[k] ||= []).push(h); });
    Object.values(cells).forEach(g => {
      if (g.length === 1) {
        const h = g[0], list = byHost[h.id], dim = focusReg && h.region_id !== focusReg;
        L.marker([h.lat, h.lng], { title: `${h.name} · 클래스 ${list.length}개`, riseOnHover: true,
          icon: L.divIcon({ className: "pin-i", iconSize: [30, 30], iconAnchor: [15, 34], popupAnchor: [0, -30],
            html: `<span class="pin${dim ? " dim" : ""}" style="--c:${CAT[h.category_id].color}"><b>${list.length}</b></span>` }) })
          .bindPopup(() => popup(h), { maxWidth: 300 }).addTo(pins);
      } else {
        const n = g.reduce((t, h) => t + byHost[h.id].length, 0), size = Math.min(64, 38 + Math.sqrt(n) * 2.4);
        const lat = g.reduce((t, h) => t + h.lat, 0) / g.length, lng = g.reduce((t, h) => t + h.lng, 0) / g.length;
        L.marker([lat, lng], { title: `공방 ${g.length}곳 · 클래스 ${n}개, 눌러서 확대`,
          icon: L.divIcon({ className: "clu-i", iconSize: [size, size], html: `<span class="clu">${n}<small>클래스</small></span>` }) })
          .on("click", e => { L.DomEvent.stopPropagation(e); MAP.flyToBounds(L.latLngBounds(g.map(h => [h.lat, h.lng])).pad(.4), { maxZoom: 15, duration: .6 }); })
          .addTo(pins);
      }
    });
  }
  function popup(h) {
    const list = byHost[h.id].slice().sort((a, b) => score(b) - score(a));
    const d = near ? ` · ${kmTxt(dist(near.at, h))}` : "";
    return `<div class="pop"><h4>${esc(h.name)}</h4><small>${esc(CAT[h.category_id].name)} · ${esc(h.area)}${d}</small>
      <ul>${list.map(c => `<li><button data-open="${c.id}"><span>${esc(c.t)}</span><span>★${c.rt.toFixed(1)} · ${man(c.p)}원</span></button></li>`).join("")}</ul></div>`;
  }
  MAP.on("zoomend", drawPins);
  const R = 6371, rad = d => d * Math.PI / 180;
  const dist = (a, h) => { const dLa = rad(h.lat - a.lat), dLo = rad(h.lng - a.lng); const x = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(h.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

  $("#regionChips").innerHTML = D.regions.map(r => `<button class="chip" data-reg="${r.id}" aria-pressed="false">${esc(SHORT[r.id])} <small>${regCount[r.id]}</small></button>`).join("");
  ["#regionPrev", "#regionNext"].forEach((s, i) => $(s).innerHTML = i ? ICONS.next : ICONS.prev);
  let regionCar = null;
  const showRail = (cards, title, stats, all) => {
    $("#regionTitle").innerHTML = title;
    $("#regionStats").innerHTML = stats.map(([k, v]) => `<div><small>${k}</small><b class="num">${v}</b></div>`).join("");
    $("#regionTrack").innerHTML = cards.join("") || `<div class="empty" style="width:100%"><b>이 근처엔 아직 클래스가 없어요</b>반경을 넓히거나 다른 곳을 눌러 보세요.</div>`;
    $("#regionAll").hidden = !all;
    if (all) { $("#regionAll").textContent = all[0]; $("#regionAll").dataset.reg = all[1]; }
    if (regionCar) regionCar.refresh();
    else regionCar = carousel($("#regionRail"), { interval: 3500, prev: $("#regionPrev"), next: $("#regionNext"), play: $("#regionPlay") });
  };
  // 지역 고르기
  function setRegion(id, fly = true) {
    focusReg = id; clearNear(); if (selDc) { selDc = null; restyle(); }
    $$("#regionChips [data-reg]").forEach(b => b.setAttribute("aria-pressed", b.dataset.reg === id));
    const list = cls.filter(c => c.r === id);
    const [avgP, avgR] = avgOf(list);
    showRail(list.filter(c => c.rc >= 30).sort((a, b) => score(b) - score(a)).slice(0, 9).map(c => card(c)),
      `${esc(D.regions.find(r => r.id === id).name)}<small>후기 좋은 순</small>`,
      [["클래스", list.length + "개"], ["평균 가격", avgP], ["평균 평점", avgR], ["최근 3개월 예약", fmt(list.reduce((t, c) => t + c.hot, 0)) + "건"]],
      [`${SHORT[id]} 클래스 ${list.length}개 모두 보기 →`, id]);
    drawPins();
    if (fly) MAP.flyToBounds(L.latLngBounds(studios.filter(h => h.region_id === id).map(h => [h.lat, h.lng])).pad(.25), { maxZoom: 14, duration: .7 });
    store.set("region", id);
  }
  // 주변 찾기: 지도를 누른 자리나 내 위치 기준
  let nearLayer = L.layerGroup().addTo(MAP);
  const KM = () => +$("#radius [aria-pressed=true]").dataset.km;
  function clearNear() { near = null; nearLayer.clearLayers(); }
  function setNear(at, mine) {
    focusReg = null; near = { at, mine }; if (selDc) { selDc = null; restyle(); }
    $$("#regionChips [data-reg]").forEach(b => b.setAttribute("aria-pressed", "false"));
    const km = KM();
    nearLayer.clearLayers();
    L.circle(at, { radius: km * 1000, color: "#2B2F38", weight: 1.5, dashArray: "6 6", fillColor: "#2B2F38", fillOpacity: .05, interactive: false }).addTo(nearLayer);
    L.marker(at, { title: mine ? "내 위치" : "고른 위치", interactive: false, icon: L.divIcon({ className: "me-i", iconSize: [18, 18], html: '<span class="me"></span>' }) }).addTo(nearLayer);
    const ranked = studios.map(h => ({ h, d: dist(at, h) })).sort((a, b) => a.d - b.d);
    const inR = ranked.filter(x => x.d <= km);
    const use = inR.length ? inR : ranked.slice(0, 3);
    const items = use.flatMap(({ h, d }) => byHost[h.id].map(c => ({ c, d }))).sort((a, b) => a.d - b.d || score(b.c) - score(a.c));
    const where = mine ? "내 위치" : "고른 위치";
    const [avgP, avgR] = items.length ? avgOf(items.map(x => x.c)) : ["-", "-"];
    showRail(items.slice(0, 12).map(x => card(x.c, 0, x.d)),
      inR.length ? `${where} 주변 ${km}km<small>가까운 순</small>` : `${where} ${km}km 안엔 없어서<small>가장 가까운 공방 ${use.length}곳을 보여 드려요</small>`,
      [["클래스", (inR.length ? items.length : 0) + "개"], ["가장 가까운 공방", kmTxt(ranked[0].d)], ["평균 가격", avgP], ["평균 평점", avgR]], null);
    const bounds = inR.length ? L.latLng(at).toBounds(km * 2000) : L.latLngBounds([at, ...use.map(x => [x.h.lat, x.h.lng])]).pad(.2);
    MAP.flyToBounds(bounds, { duration: .7, maxZoom: 15 });
    drawPins();
  }
  function setDistrict(code, at) {
    focusReg = null; nearLayer.clearLayers(); near = { at, mine: false }; selDc = code; restyle();
    $$("#regionChips [data-reg]").forEach(b => b.setAttribute("aria-pressed", "false"));
    const p = DCF[code];
    const ranked = studios.map(h => ({ h, d: dist(at, h) })).sort((a, b) => a.d - b.d);
    const inD = ranked.filter(x => x.h.dc === code);
    const use = inD.length ? inD : ranked.slice(0, 3);
    const items = use.flatMap(({ h, d }) => byHost[h.id].map(c => ({ c, d }))).sort((a, b) => a.d - b.d || score(b.c) - score(a.c));
    const [avgP, avgR] = avgOf(items.map(x => x.c));
    showRail(items.slice(0, 12).map(x => card(x.c, 0, x.d)),
      inD.length ? `${esc(p.prov)} ${esc(p.name)}<small>누른 곳에서 가까운 순</small>` : `${esc(p.prov)} ${esc(p.name)}엔 아직 클래스가 없어요<small>가장 가까운 공방 ${use.length}곳을 보여 드려요</small>`,
      [["클래스", (inD.length ? items.length : 0) + "개"], ["공방", inD.length + "곳"], ["평균 가격", avgP], ["평균 평점", avgR]], null);
    MAP.flyToBounds(inD.length ? dcLayer(code).getBounds() : L.latLngBounds([at, ...use.map(x => [x.h.lat, x.h.lng])]).pad(.2), { maxZoom: 14, duration: .7 });
    drawPins();
  }
  $("#radius").addEventListener("click", e => {
    const b = e.target.closest("[data-km]"); if (!b) return;
    $$("#radius button").forEach(x => x.setAttribute("aria-pressed", x === b));
    if (near) setNear(near.at, near.mine);
  });
  $("#nearMe").addEventListener("click", () => {
    if (!navigator.geolocation) { toast("이 브라우저는 위치를 지원하지 않아요. 지도를 눌러 위치를 정해 주세요"); return; }
    const b = $("#nearMe"); b.disabled = true; b.lastChild.textContent = "위치 확인 중…";
    navigator.geolocation.getCurrentPosition(p => {
      b.disabled = false; b.lastChild.textContent = "내 주변 찾기";
      setNear(L.latLng(p.coords.latitude, p.coords.longitude), true);
    }, () => {
      b.disabled = false; b.lastChild.textContent = "내 주변 찾기";
      toast("위치를 가져오지 못했어요. 지도를 눌러 원하는 곳을 골라 보세요");
    }, { timeout: 10000, maximumAge: 300000 });
  });
  $("#mapAll").addEventListener("click", () => MAP.flyToBounds(L.latLngBounds(studios.map(h => [h.lat, h.lng])).pad(.05), { duration: .7 }));
  $("#region").addEventListener("click", e => {
    const b = e.target.closest("[data-reg]");
    if (!b) return;
    if (b.id === "regionAll") setFilter({ reg: b.dataset.reg }); else setRegion(b.dataset.reg);
  });
  setRegion(store.get("region", "seoul-seongsu"), false);
  MAP.fitBounds(L.latLngBounds(studios.filter(h => h.region_id === focusReg).map(h => [h.lat, h.lng])).pad(.25), { maxZoom: 14 });

  // ---------- 3. 카테고리 ----------
  $("#catGrid").innerHTML = D.categories.map(c => `<button data-cat="${c.id}"><span class="ic">${art(c.id, c.color, "cat-" + c.id, { label: c.name })}</span>${esc(c.name)}<small>${cls.filter(x => x.c === c.id).length}개</small></button>`).join("");
  $("#catGrid").addEventListener("click", e => { const b = e.target.closest("[data-cat]"); if (b) setFilter({ cat: b.dataset.cat }); });

  // ---------- 4. 추천 줄 (각각 자동으로 넘어감) ----------
  const rails = [
    ["hot", "지금 가장 많이 예약하는 클래스", "최근 3개월 예약 수 기준 TOP 10", byHot.slice(0, 10), true],
    ["duo", "둘이 함께 듣기 좋은 클래스", "2명 이상 예약 비율이 높은 클래스 · 둘이 예약하면 5,000원 할인", cls.filter(isDuo).sort((a, b) => score(b) - score(a)).slice(0, 12)],
    ["rated", "후기가 증명한 클래스", "후기 300개 이상 중 평점이 높은 순", cls.filter(c => c.rc >= 300).sort((a, b) => b.rt - a.rt).slice(0, 12)],
  ];
  $("#rails").innerHTML = rails.map(([k, t, s, list, rank]) => `<div class="rail-sec carousel rails4" id="rail-${k}">
      <div class="sec-h"><div><h2>${t}</h2><p class="muted">${s}</p></div>
        <div class="car-nav"><button class="car-play"></button><button class="car-btn" data-p aria-label="이전">${ICONS.prev}</button><button class="car-btn" data-n aria-label="다음">${ICONS.next}</button></div></div>
      <div class="track">${list.map((c, i) => card(c, rank ? i + 1 : 0)).join("")}</div></div>`).join("");
  rails.forEach(([k], i) => { const r = $("#rail-" + k); carousel(r, { interval: 4000 + i * 700, prev: $("[data-p]", r), next: $("[data-n]", r), play: $(".car-play", r) }); });

  // ---------- 5. 전체 클래스 + 필터 ----------
  const F0 = { cat: "", mid: "", sub: "", reg: "", price: "", top: false, duo: false, indoor: false, sort: "rec", q: "" };
  let F = { ...F0 }, shown = 16;
  $("#fCat").innerHTML = `<button class="chip" data-fcat="" aria-pressed="true">전체</button>` + D.categories.map(c => `<button class="chip" data-fcat="${c.id}" aria-pressed="false">${esc(c.name)}</button>`).join("");
  $("#fReg").innerHTML = `<option value="">지역 전체</option>` + D.regions.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join("");
  function filtered() {
    const [lo, hi] = F.price ? F.price.split("-").map(v => v === "" ? Infinity : +v) : [0, Infinity];
    const q = F.q.trim().toLowerCase();
    const list = cls.filter(c => (!F.cat || c.c === F.cat) && (!F.mid || c.m === F.mid) && (!F.sub || c.s === F.sub) && (!F.reg || c.r === F.reg) && c.p >= lo && c.p <= hi
      && (!F.top || c.rt >= 4.8) && (!F.duo || isDuo(c)) && (!F.indoor || !c.out)
      && (!q || (c.t + CAT[c.c].name + REG[c.r].name + HOST[c.h].name).toLowerCase().includes(q)));
    const S = { rec: (a, b) => score(b) - score(a), hot: (a, b) => b.hot - a.hot, rating: (a, b) => b.rt - a.rt, review: (a, b) => b.rc - a.rc, low: (a, b) => a.p - b.p, high: (a, b) => b.p - a.p };
    return list.sort(S[F.sort]);
  }
  function renderGrid() {
    const list = filtered();
    $("#grid").innerHTML = list.length ? list.slice(0, shown).map(c => card(c)).join("") : `<div class="empty" style="grid-column:1/-1"><b>조건에 맞는 클래스가 없어요</b>필터를 하나씩 풀어 보세요.</div>`;
    $("#exCount").innerHTML = `${fmt(list.length)}개 클래스` + (F.mid || F.sub ? `<span class="sub-pill">${esc(F.sub ? MID[F.mid].name + " › " + SUB[F.sub].name : MID[F.mid].name)}<button id="clearSub" aria-label="세부 분류 해제">×</button></span>` : "") + (F.q ? ` · ‘${esc(F.q)}’ 검색 결과 <button class="btn ghost sm" id="clearQ">검색 지우기</button>` : "");
    $("#moreBtn").hidden = shown >= list.length;
    $("#moreBtn").textContent = `더 보기 (${fmt(Math.min(16, list.length - shown))}개 더)`;
    $$("[data-fcat]").forEach(b => b.setAttribute("aria-pressed", b.dataset.fcat === F.cat));
    $("#fReg").value = F.reg; $("#fPrice").value = F.price; $("#sort").value = F.sort;
    $("#fTop").setAttribute("aria-pressed", F.top); $("#fDuo").setAttribute("aria-pressed", F.duo); $("#fIn").setAttribute("aria-pressed", F.indoor);
  }
  function setFilter(p, scroll = true) {
    F = { ...F0, ...p }; shown = 16; renderGrid();
    if (scroll) $("#explore").scrollIntoView({ behavior: "smooth" });
  }
  const upd = p => { Object.assign(F, p); shown = 16; renderGrid(); };
  $("#fCat").addEventListener("click", e => { const b = e.target.closest("[data-fcat]"); if (b) upd({ cat: b.dataset.fcat, mid: "", sub: "" }); });
  $("#fReg").onchange = e => upd({ reg: e.target.value });
  $("#fPrice").onchange = e => upd({ price: e.target.value });
  $("#sort").onchange = e => upd({ sort: e.target.value });
  $("#fTop").onclick = () => upd({ top: !F.top });
  $("#fDuo").onclick = () => upd({ duo: !F.duo });
  $("#fIn").onclick = () => upd({ indoor: !F.indoor });
  $("#fReset").onclick = () => setFilter({}, false);
  $("#moreBtn").onclick = () => { shown += 16; renderGrid(); };
  $("#exCount").addEventListener("click", e => { if (e.target.id === "clearSub") upd({ mid: "", sub: "" }); if (e.target.id === "clearQ") { $("#q").value = ""; upd({ q: "" }); } });
  renderGrid();

  // ---------- 검색 자동완성 ----------
  const q = $("#q"), sug = $("#suggest");
  let sel = -1, hits = [];
  const mark = (t, w) => { const i = t.toLowerCase().indexOf(w.toLowerCase()); return i < 0 ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + w.length)) + "</mark>" + esc(t.slice(i + w.length)); };
  function suggest() {
    const w = q.value.trim();
    if (!w) { sug.hidden = true; return; }
    hits = cls.filter(c => (c.t + CAT[c.c].name + REG[c.r].name).toLowerCase().includes(w.toLowerCase())).sort((a, b) => b.hot - a.hot).slice(0, 6);
    sel = -1;
    sug.innerHTML = hits.length ? hits.map((c, i) => `<li role="option" data-i="${i}" aria-selected="false"><span class="s-art">${thumb(c)}</span><span>${mark(c.t, w)}</span><small>${won(c.p)}</small></li>`).join("")
      + `<li role="option" data-all aria-selected="false"><b>‘${esc(w)}’ 전체 결과 보기</b></li>` : `<li class="muted">검색 결과가 없어요</li>`;
    sug.hidden = false;
  }
  q.addEventListener("input", suggest);
  q.addEventListener("focus", suggest);
  q.addEventListener("keydown", e => {
    const items = $$("li[role=option]", sug);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; items.forEach((li, i) => li.setAttribute("aria-selected", i === sel)); }
    if (e.key === "Escape") sug.hidden = true;
  });
  $("#searchForm").addEventListener("submit", e => {
    e.preventDefault();
    const li = $$("li[role=option]", sug)[sel];
    if (li && li.dataset.i != null) { openDetail(hits[li.dataset.i].id); sug.hidden = true; return; }
    sug.hidden = true; q.blur(); setFilter({ q: q.value });
  });
  sug.addEventListener("mousedown", e => {
    e.preventDefault();
    const li = e.target.closest("li[role=option]"); if (!li) return;
    sug.hidden = true;
    if (li.dataset.i != null) openDetail(hits[li.dataset.i].id); else { q.blur(); setFilter({ q: q.value }); }
  });
  q.addEventListener("blur", () => setTimeout(() => sug.hidden = true, 100));
  addEventListener("keydown", e => { if (e.key === "/" && !e.target.matches("input,textarea,select")) { e.preventDefault(); q.focus(); } });

  // ---------- 상세·예약 ----------
  const dlg = $("#detail"), scrim = $("#scrim");
  let cur = null, pick = { day: null, time: null, people: 1 };
  const DOW = ["일", "월", "화", "수", "목", "금", "토"];
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const days = () => { const t = new Date(); return Array.from({ length: 14 }, (_, i) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + i + 1)); };
  const closedDay = (c, d) => { const n = parseInt(c.id.slice(-3)); return d.getDay() === (n % 3 === 0 ? 1 : n % 3 === 1 ? 2 : 3) && n % 2 === 0; }; // 쉬는 날(시연용)
  const TIMES = c => (c.out ? ["09:00", "13:00"] : ["11:00", "14:00", "19:30"]);
  function bestCoupon(c, people) {
    const total = c.p * people, first = books.length === 0;
    const ok = COUP.filter(k => people >= k.min_party_size && (!k.first_order_only || first))
      .map(k => ({ k, amt: Math.min(k.discount_amount, Math.floor(total * k.max_discount_rate / 100) * 100) }))
      .sort((a, b) => b.amt - a.amt);
    return ok[0] || null;
  }
  function openDetail(id) {
    cur = BY[id]; pick = { day: null, time: null, people: 1 };
    const c = cur, h = HOST[c.h], max = Math.max(...c.rd, 1);
    dlg.innerHTML = `<button class="icon-btn d-close" data-x aria-label="닫기">${ICONS.close}</button>
      <div class="d-left">
        <div class="d-art">${thumb(c)}</div>
        <div class="d-info">
          <div class="d-meta"><span class="tag">${esc(CAT[c.c].name)}</span><span class="tag">${esc(REG[c.r].name)}</span>${HOT10.has(c.id) ? '<span class="tag hot">인기 TOP 10</span>' : ""}${isDuo(c) ? '<span class="tag brand">둘이 듣기 좋은</span>' : ""}${c.out ? '<span class="tag warn">야외</span>' : ""}</div>
          <h2 id="dTitle">${esc(c.t)}</h2>
          <div class="d-host">${PH[c.s]?.alt ? `<img class="av" src="img/sub/${c.s}-2.jpg" alt="${esc(h.name)} 공방 사진" loading="lazy">` : `<i>${esc(h.name.slice(0, 1))}</i>`}<div>${esc(h.name)}<small>${esc(REG[h.region_id].name)} · 클래스 ${cls.filter(x => x.h === h.id).length}개 운영</small></div></div>
          <div class="d-facts"><div><small>누적 예약</small><b class="num">${fmt(c.n)}건</b></div><div><small>최근 3개월</small><b class="num">${fmt(c.hot)}건</b></div><div><small>둘 이상 예약</small><b class="num">${Math.round(c.duo * 100)}%</b></div></div>
          <div class="d-rate"><div class="big num">${c.rt.toFixed(1)}<small>후기 ${fmt(c.rc)}개</small></div>
            <div>${c.rd.map((v, i) => `<div class="rbar"><span>${5 - i}점</span><i style="--w:${(v / max * 100).toFixed(1)}%"></i><span class="num">${fmt(v)}</span></div>`).join("")}</div></div>
        </div>
      </div>
      <div class="d-right">
        <div class="d-book">
          <div><h3>날짜</h3><div class="days" id="days">${days().map(d => `<button data-day="${ymd(d)}" class="${d.getDay() % 6 === 0 ? "we" : ""}" ${closedDay(c, d) ? "disabled" : ""} aria-pressed="false"><small>${DOW[d.getDay()]}</small>${d.getDate()}</button>`).join("")}</div></div>
          <div><h3>시간</h3><div class="times" id="times">${TIMES(c).map(t => `<button class="chip" data-time="${t}" aria-pressed="false">${t}</button>`).join("")}</div></div>
          <div class="people-row"><h3 style="margin:0">인원</h3><div class="stepper"><button data-p="-1" aria-label="한 명 빼기">−</button><output id="pp">1명</output><button data-p="1" aria-label="한 명 더하기">+</button></div></div>
          ${c.out ? `<p class="hint warn">야외 클래스는 날씨 때문에 일정이 바뀔 수 있어요. 바뀌면 하루 전까지 알려 드리고, 원하면 전액 환불해 드려요.</p>` : ""}
          <div class="bill" id="bill"></div>
        </div>
        <div class="d-foot"><button class="btn wish" data-id="${c.id}" aria-label="찜하기" aria-pressed="${wish.includes(c.id)}">${ICONS.heart}</button><button class="btn primary" id="reserve">날짜를 골라 주세요</button></div>
      </div>`;
    paintBill();
    dlg.hidden = false; scrim.classList.add("on"); document.body.style.overflow = "hidden";
    requestAnimationFrame(() => dlg.classList.add("on"));
    $(".d-close", dlg).focus();
  }
  function paintBill() {
    const c = cur, total = c.p * pick.people, cp = bestCoupon(c, pick.people);
    const nextDuo = pick.people === 1 ? COUP.find(k => k.min_party_size === 2) : null;
    $("#bill").innerHTML = `<div><span>${won(c.p)} × ${pick.people}명</span><span class="num">${won(total)}</span></div>
      ${cp ? `<div class="disc"><span>${esc(cp.k.name)} 쿠폰</span><span class="num">−${won(cp.amt)}</span></div>` : ""}
      ${nextDuo ? `<p class="hint">한 명 더 함께하면 ‘${esc(nextDuo.name)}’ 쿠폰이 적용돼요.</p>` : ""}
      <div class="sum"><span>결제 금액</span><span class="num">${won(total - (cp?.amt || 0))}</span></div>`;
    $("#pp").textContent = pick.people + "명";
    const btn = $("#reserve");
    btn.disabled = !(pick.day && pick.time);
    btn.textContent = !pick.day ? "날짜를 골라 주세요" : !pick.time ? "시간을 골라 주세요" : `${won(total - (cp?.amt || 0))} 예약하기`;
  }
  dlg.addEventListener("click", e => {
    const t = e.target;
    if (t.closest("[data-x]")) return closeAll();
    const d = t.closest("[data-day]"); if (d) { pick.day = d.dataset.day; $$("[data-day]", dlg).forEach(b => b.setAttribute("aria-pressed", b === d)); paintBill(); }
    const tm = t.closest("[data-time]"); if (tm) { pick.time = tm.dataset.time; $$("[data-time]", dlg).forEach(b => b.setAttribute("aria-pressed", b === tm)); paintBill(); }
    const p = t.closest("[data-p]"); if (p) { pick.people = Math.min(8, Math.max(1, pick.people + +p.dataset.p)); paintBill(); }
    const w = t.closest(".wish[data-id]"); if (w) toggleWish(w.dataset.id);
    if (t.closest("#reserve") && pick.day && pick.time) {
      const c = cur, cp = bestCoupon(c, pick.people), total = c.p * pick.people;
      books = [{ id: "B" + Date.now(), cls: c.id, day: pick.day, time: pick.time, people: pick.people, pay: total - (cp?.amt || 0), coupon: cp?.k.name || "" }, ...books];
      saveBooks(); renderBooks(); closeAll();
      toast(`${pick.day.slice(5).replace("-", "월 ")}일 ${pick.time} 예약을 마쳤어요`);
    }
  });
  function closeAll() {
    dlg.classList.remove("on"); $$(".drawer").forEach(d => d.classList.remove("on")); scrim.classList.remove("on"); document.body.style.overflow = "";
    setTimeout(() => { if (!dlg.classList.contains("on")) dlg.hidden = true; }, 250);
  }
  scrim.onclick = closeAll;
  $$("[data-close]").forEach(b => b.onclick = closeAll);

  // ---------- 찜·예약 서랍 ----------
  const openDrawer = id => { closeAll(); dlg.hidden = true; $(id).classList.add("on"); scrim.classList.add("on"); document.body.style.overflow = "hidden"; };
  $("#openCredits").onclick = () => {
    const subName = Object.fromEntries(D.subs.map(x => [x.id, x.name]));
    $("#creditList").innerHTML = `<p class="muted small" style="margin-bottom:12px">클래스 사진은 상업적 이용이 허락된 공개 라이선스 사진입니다(Openverse 검색). 사진은 분위기를 보여 주는 예시이며 실제 수업 모습과 다를 수 있어요.</p>`
      + Object.entries(PH).map(([k, v]) => `<div class="credit"><img src="img/sub/${k}.jpg" alt="" loading="lazy"><div><b>${esc(subName[k] || k)}</b><small>${esc(v.by)} · ${esc(v.lic)}${v.mod ? " · 잘라서 사용" : ""}</small>${v.url ? `<a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">원본 보기</a>` : ""}${v.alt ? `<small>공방 프로필 사진: ${esc(v.by2)} · ${esc(v.lic2)}</small>${v.url2 ? `<a href="${esc(v.url2)}" target="_blank" rel="noopener noreferrer">원본 보기</a>` : ""}` : ""}</div></div>`).join("");
    openDrawer("#creditDrawer");
  };
  $("#openWish").onclick = () => { renderWish(); openDrawer("#wishDrawer"); };
  $("#openBook").onclick = () => { renderBooks(); openDrawer("#bookDrawer"); };
  function renderWish() {
    $("#wishList").innerHTML = wish.length ? wish.map(id => BY[id]).filter(Boolean).map(c => `<div class="li"><span class="s-art" data-open="${c.id}">${thumb(c)}</span>
      <div><h4 data-open="${c.id}">${esc(c.t)}</h4><p>★ ${c.rt.toFixed(1)} · ${won(c.p)}</p></div><button class="x" data-unwish="${c.id}">삭제</button></div>`).join("")
      : `<div class="empty"><b>아직 찜한 클래스가 없어요</b>마음에 드는 클래스의 하트를 눌러 보세요.</div>`;
  }
  function renderBooks() {
    $("#bookList").innerHTML = books.length ? books.map(b => { const c = BY[b.cls]; return `<div class="li"><span class="s-art" data-open="${c.id}">${thumb(c)}</span>
      <div><h4 data-open="${c.id}">${esc(c.t)}</h4><p>${esc(b.day)} ${esc(b.time)} · ${b.people}명 · ${won(b.pay)}${b.coupon ? " · 쿠폰 적용" : ""}</p></div><button class="x" data-cancel="${b.id}">예약 취소</button></div>`; }).join("")
      : `<div class="empty"><b>예약한 클래스가 없어요</b>클래스를 골라 날짜와 인원을 정해 보세요.</div>`;
  }
  document.addEventListener("click", e => {
    const u = e.target.closest("[data-unwish]"); if (u) { wish = wish.filter(x => x !== u.dataset.unwish); saveWish(); renderWish(); }
    const x = e.target.closest("[data-cancel]");
    if (x) {
      if (x.dataset.sure) { books = books.filter(b => b.id !== x.dataset.cancel); saveBooks(); renderBooks(); toast("예약을 취소했어요"); }
      else { x.dataset.sure = 1; x.textContent = "한 번 더 누르면 취소"; x.style.color = "var(--bad)"; }
    }
    if (e.target.closest(".drawer [data-open]")) $$(".drawer").forEach(d => d.classList.remove("on"));
  });
  paintCounts();
}
