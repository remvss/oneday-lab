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
  const thumb = c => art(c.c, CAT[c.c].color, c.id, { label: CAT[c.c].name });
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
    if (e.target.closest("#allMenu")) { openDrawer("#catDrawer"); return; }
    const a = e.target.closest("[data-cat]"); if (a) { e.preventDefault(); setFilter({ cat: a.dataset.cat }); }
  });
  // 전체 카테고리: 왼쪽은 대분류, 오른쪽은 대분류별 소분류가 이어지는 목록
  const SUB = Object.fromEntries(D.subs.map(x => [x.id, x]));
  $("#cmL").innerHTML = D.categories.map((c, i) => `<button data-jump="${c.id}" aria-current="${i === 0}"><span class="ic">${art(c.id, c.color, "cm-" + c.id, { label: "" })}</span>${esc(c.name)}</button>`).join("");
  $("#cmR").innerHTML = D.categories.map(c => `<section class="cm-sec" id="cm-${c.id}"><h3>${esc(c.name)}<button data-mcat="${c.id}">전체 ${cls.filter(x => x.c === c.id).length}개 →</button></h3>
    <ul>${D.subs.filter(x => x.cat === c.id).map(x => `<li><button data-msub="${x.id}"><span>${esc(x.name)}</span><small>${x.n}</small></button></li>`).join("")}</ul></section>`).join("");
  $("#cmL").addEventListener("click", e => { const b = e.target.closest("[data-jump]"); if (b) $("#cmR").scrollTo({ top: $("#cm-" + b.dataset.jump).offsetTop - $("#cmR").offsetTop, behavior: "smooth" }); });
  $("#cmR").addEventListener("scroll", () => {
    const top = $("#cmR").scrollTop + $("#cmR").offsetTop + 24;
    let cur = D.categories[0].id; D.categories.forEach(c => { if ($("#cm-" + c.id).offsetTop <= top) cur = c.id; });
    $$("#cmL [data-jump]").forEach(b => b.setAttribute("aria-current", b.dataset.jump === cur));
  }, { passive: true });
  $("#cmR").addEventListener("click", e => {
    const c = e.target.closest("[data-mcat]"), x = e.target.closest("[data-msub]");
    if (c) { closeAll(); setFilter({ cat: c.dataset.mcat }); }
    if (x) { closeAll(); setFilter({ cat: SUB[x.dataset.msub].cat, sub: x.dataset.msub }); }
  });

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
    { bg: CAT[best.c].color, eyebrow: "이번 시즌 예약 1위", title: esc(best.t).replace(/^\[(.+?)\] /, "<small>$1</small>"), desc: `최근 3개월 ${fmt(best.hot)}건 예약 · 평점 ${best.rt.toFixed(1)} · 1인 ${won(best.p)}`, cta: "클래스 보기", act: () => openDetail(best.id), pic: thumb(best) },
    { bg: "#D62976", eyebrow: "새 쿠폰", title: "친구와 둘이 들으면<br>5,000원 할인", desc: "2명 이상 예약하면 자동으로 적용돼요. 결제 금액의 10%까지 할인됩니다.", cta: "둘이 듣기 좋은 클래스", act: () => setFilter({ duo: true }), pic: ticket("5,000원", "2인 이상 예약 시", "#D62976") },
    { bg: CAT[topCat].color, eyebrow: "요즘 많이 찾는 카테고리", title: `${esc(CAT[topCat].name)}<br>클래스 모아보기`, desc: `${cls.filter(c => c.c === topCat).length}개 클래스 · 최근 3개월 ${fmt(cls.filter(c => c.c === topCat).reduce((t, c) => t + c.hot, 0))}건 예약`, cta: "카테고리 보기", act: () => setFilter({ cat: topCat }), pic: art(topCat, CAT[topCat].color, "hero-" + topCat, { label: CAT[topCat].name }) },
    { bg: "#16181D", eyebrow: "처음이라면", title: "첫 수강은<br>3,000원 할인", desc: "원데이랩에서 처음 예약할 때 자동으로 적용돼요. 결제 금액의 5%까지 할인됩니다.", cta: "추천 클래스 보기", act: () => setFilter({ sort: "rec" }), pic: ticket("3,000원", "첫 예약 시", "#16181D") },
    { bg: CAT[topRated.c].color, eyebrow: "후기 200개 이상 중 평점 1위", title: esc(topRated.t).replace(/^\[(.+?)\] /, "<small>$1</small>"), desc: `평점 ${topRated.rt.toFixed(2)} · 후기 ${fmt(topRated.rc)}개 · 1인 ${won(topRated.p)}`, cta: "후기 보기", act: () => openDetail(topRated.id), pic: thumb(topRated) },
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
  const MAP = L.map("map", { scrollWheelZoom: false, zoomSnap: .5, minZoom: 6, maxZoom: 16, preferCanvas: false }).setView([36.3, 127.8], 7);
  // 실제 지도 대신 사이트 톤에 맞춘 그래픽 약도(해안선·한강은 단순화한 모양)
  MAP.attributionControl.setPrefix(false).addAttribution("원데이랩 약도 · 실제 축척과 다를 수 있어요");
  MAP.setMaxBounds([[32.4, 124.2], [39.4, 131.4]]);
  const LAND = [[37.75,126.55],[37.95,126.68],[38.10,127.10],[38.30,127.50],[38.31,128.00],[38.62,128.36],[38.20,128.62],[37.75,128.95],[37.45,129.20],[37.05,129.42],[36.60,129.40],[36.08,129.57],[35.80,129.48],[35.55,129.45],[35.20,129.25],[35.05,129.05],[35.02,128.80],[34.88,128.58],[34.80,128.30],[34.75,128.05],[34.73,127.72],[34.58,127.42],[34.45,127.10],[34.40,126.90],[34.30,126.52],[34.48,126.30],[34.75,126.38],[35.05,126.32],[35.40,126.45],[35.75,126.60],[35.98,126.68],[36.30,126.55],[36.55,126.30],[36.75,126.12],[36.95,126.35],[37.00,126.75],[37.25,126.66],[37.45,126.58],[37.62,126.50]];
  const JEJU = Array.from({ length: 28 }, (_, i) => { const t = i / 28 * 2 * Math.PI; return [33.38 + .17 * Math.sin(t), 126.55 + .37 * Math.cos(t)]; });
  const SEOUL = [[37.70,127.03],[37.68,127.10],[37.64,127.12],[37.58,127.18],[37.55,127.18],[37.47,127.15],[37.45,127.06],[37.43,126.98],[37.46,126.90],[37.48,126.82],[37.55,126.79],[37.60,126.83],[37.65,126.90],[37.68,126.98]];
  const HAN = [[37.62,126.66],[37.585,126.78],[37.565,126.86],[37.545,126.90],[37.533,126.94],[37.517,126.98],[37.512,127.01],[37.525,127.04],[37.530,127.07],[37.520,127.10],[37.535,127.13],[37.556,127.18],[37.575,127.25],[37.545,127.33]];
  const svgR = L.svg({ padding: .5 });
  L.polygon([LAND, JEJU], { renderer: svgR, className: "g-land", interactive: false }).addTo(MAP);
  L.polygon(SEOUL, { renderer: svgR, className: "g-city", interactive: false }).addTo(MAP);
  const river = L.polyline(HAN, { renderer: svgR, className: "g-river", interactive: false }).addTo(MAP);
  const label = (ll, t, cls) => L.marker(ll, { interactive: false, keyboard: false, icon: L.divIcon({ className: "g-lbl " + cls, iconSize: null, html: `<span>${t}</span>` }) });
  const PARKS = [["서울숲", 37.5444, 127.0374, 420], ["남산", 37.5512, 126.9882, 650], ["올림픽공원", 37.5207, 127.1216, 550], ["여의도공원", 37.5260, 126.9227, 330],
    ["북한산", 37.6600, 126.9800, 1800], ["보라매공원", 37.4927, 126.9204, 300], ["월드컵공원", 37.5683, 126.8800, 520], ["해운대", 35.1587, 129.1604, 260], ["한라산", 33.3617, 126.5292, 6000]];
  const parkL = L.layerGroup(PARKS.map(([t, la, lo, r]) => L.circle([la, lo], { radius: r, renderer: svgR, className: "g-park", interactive: false }))).addTo(MAP);
  const parkT = L.layerGroup(PARKS.map(([t, la, lo]) => label([la, lo], t, "park")));
  const cityL = L.layerGroup([["서울", 37.60, 126.99], ["인천", 37.46, 126.70], ["수원", 37.27, 127.01], ["강릉", 37.75, 128.88], ["대전", 36.35, 127.38],
    ["대구", 35.87, 128.60], ["전주", 35.82, 127.15], ["광주", 35.16, 126.85], ["부산", 35.18, 129.07], ["제주", 33.40, 126.55]].map(([t, la, lo]) => label([la, lo], t, "city")));
  const areaAt = {}; D.hosts.forEach(h => { const k = h.region_id + h.area; (areaAt[k] ||= { t: h.area, la: 0, lo: 0, n: 0 }); areaAt[k].la += h.lat; areaAt[k].lo += h.lng; areaAt[k].n++; });
  const areaL = L.layerGroup(Object.values(areaAt).map(a => label([a.la / a.n + .004, a.lo / a.n], a.t, "area")));
  const decor = () => {
    const z = MAP.getZoom();
    river.setStyle({ weight: Math.max(2, Math.min(18, (z - 8) * 3.2)) });
    if (z <= 10) { cityL.addTo(MAP); areaL.remove(); } else { cityL.remove(); areaL.addTo(MAP); }
    if (z >= 13) parkT.addTo(MAP); else parkT.remove();
  };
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
    focusReg = id; clearNear();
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
    focusReg = null; near = { at, mine };
    $$("#regionChips [data-reg]").forEach(b => b.setAttribute("aria-pressed", "false"));
    const km = KM();
    nearLayer.clearLayers();
    L.circle(at, { radius: km * 1000, color: "#D62976", weight: 1.5, fillColor: "#D62976", fillOpacity: .07, interactive: false }).addTo(nearLayer);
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
  MAP.on("click", e => setNear(e.latlng, false));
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
  const F0 = { cat: "", sub: "", reg: "", price: "", top: false, duo: false, indoor: false, sort: "rec", q: "" };
  let F = { ...F0 }, shown = 16;
  $("#fCat").innerHTML = `<button class="chip" data-fcat="" aria-pressed="true">전체</button>` + D.categories.map(c => `<button class="chip" data-fcat="${c.id}" aria-pressed="false">${esc(c.name)}</button>`).join("");
  $("#fReg").innerHTML = `<option value="">지역 전체</option>` + D.regions.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join("");
  function filtered() {
    const [lo, hi] = F.price ? F.price.split("-").map(v => v === "" ? Infinity : +v) : [0, Infinity];
    const q = F.q.trim().toLowerCase();
    const list = cls.filter(c => (!F.cat || c.c === F.cat) && (!F.sub || c.s === F.sub) && (!F.reg || c.r === F.reg) && c.p >= lo && c.p <= hi
      && (!F.top || c.rt >= 4.8) && (!F.duo || isDuo(c)) && (!F.indoor || !c.out)
      && (!q || (c.t + CAT[c.c].name + REG[c.r].name + HOST[c.h].name).toLowerCase().includes(q)));
    const S = { rec: (a, b) => score(b) - score(a), hot: (a, b) => b.hot - a.hot, rating: (a, b) => b.rt - a.rt, review: (a, b) => b.rc - a.rc, low: (a, b) => a.p - b.p, high: (a, b) => b.p - a.p };
    return list.sort(S[F.sort]);
  }
  function renderGrid() {
    const list = filtered();
    $("#grid").innerHTML = list.length ? list.slice(0, shown).map(c => card(c)).join("") : `<div class="empty" style="grid-column:1/-1"><b>조건에 맞는 클래스가 없어요</b>필터를 하나씩 풀어 보세요.</div>`;
    $("#exCount").innerHTML = `${fmt(list.length)}개 클래스` + (F.sub ? `<span class="sub-pill">${esc(SUB[F.sub].name)}<button id="clearSub" aria-label="소분류 해제">×</button></span>` : "") + (F.q ? ` · ‘${esc(F.q)}’ 검색 결과 <button class="btn ghost sm" id="clearQ">검색 지우기</button>` : "");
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
  $("#fCat").addEventListener("click", e => { const b = e.target.closest("[data-fcat]"); if (b) upd({ cat: b.dataset.fcat, sub: "" }); });
  $("#fReg").onchange = e => upd({ reg: e.target.value });
  $("#fPrice").onchange = e => upd({ price: e.target.value });
  $("#sort").onchange = e => upd({ sort: e.target.value });
  $("#fTop").onclick = () => upd({ top: !F.top });
  $("#fDuo").onclick = () => upd({ duo: !F.duo });
  $("#fIn").onclick = () => upd({ indoor: !F.indoor });
  $("#fReset").onclick = () => setFilter({}, false);
  $("#moreBtn").onclick = () => { shown += 16; renderGrid(); };
  $("#exCount").addEventListener("click", e => { if (e.target.id === "clearSub") upd({ sub: "" }); if (e.target.id === "clearQ") { $("#q").value = ""; upd({ q: "" }); } });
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
          <div class="d-host"><i>${esc(h.name.slice(0, 1))}</i><div>${esc(h.name)}<small>${esc(REG[h.region_id].name)} · 클래스 ${cls.filter(x => x.h === h.id).length}개 운영</small></div></div>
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
