/* 원데이랩 공통 스크립트 — 포맷, 저장, 썸네일 그림, 자동 전환 캐러셀, 차트, 토스트 */
window.UI = (() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = n => Math.round(n).toLocaleString("ko-KR");
  const won = n => fmt(n) + "원";
  const man = n => { const a = Math.abs(n); const s = n < 0 ? "−" : ""; return a >= 1e8 ? s + (a / 1e8).toFixed(2) + "억" : a >= 1e4 ? s + fmt(a / 1e4) + "만" : s + fmt(a); };
  const pct = (v, d = 1) => (v * 100).toFixed(d) + "%";
  const pp = (v, d = 1) => (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(d) + "%p";
  const chg = (a, b) => (b ? (a - b) / Math.abs(b) : 0);

  // 저장: localStorage 가 막힌 곳에서는 메모리에만
  const mem = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem("odl2:" + k); return v === null ? (mem[k] ?? d) : JSON.parse(v); } catch { return mem[k] ?? d; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem("odl2:" + k, JSON.stringify(v)); } catch { } },
  };

  // ---------- 썸네일: 카테고리별 일러스트 + 클래스마다 다른 배경 ----------
  const rand = id => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 4294967296); };
  const mix = (hex, t) => { const n = parseInt(hex.slice(1), 16), m = t < 0 ? 0 : 255, a = Math.abs(t); const f = v => Math.round(v + (m - v) * a); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const ICON = {
    craft: d => `<rect x="-34" y="-20" width="68" height="70" rx="10" fill="#fff"/><rect x="-34" y="-20" width="68" height="16" rx="6" fill="${d}" opacity=".35"/><rect x="-2" y="-40" width="4" height="22" rx="2" fill="${d}"/><path d="M0-72c10 12 12 22 0 30c-12-8-10-18 0-30z" fill="#FFC93C"/><rect x="-22" y="14" width="44" height="18" rx="4" fill="${d}" opacity=".25"/>`,
    drawing: d => `<path d="M-50 10c0-38 34-58 64-50c34 9 42 44 22 58c-14 10-30-6-38 10c-8 16-48 20-48-18z" fill="#fff"/><circle cx="-24" cy="-12" r="8" fill="#FF6B6B"/><circle cx="2" cy="-26" r="8" fill="#FFC93C"/><circle cx="26" cy="-14" r="8" fill="#4DABF7"/><circle cx="-28" cy="14" r="8" fill="#51CF66"/><rect x="30" y="-6" width="8" height="70" rx="4" fill="${d}" transform="rotate(35 34 28)"/>`,
    baking: d => `<path d="M-38 6h76l-10 50h-56z" fill="#fff"/><path d="M-26 6l4 50M-10 6l2 50M8 6l-2 50M24 6l-4 50" stroke="${d}" stroke-width="3" opacity=".3"/><circle cx="-22" cy="-4" r="20" fill="#FFE3EC"/><circle cx="22" cy="-4" r="20" fill="#FFE3EC"/><circle cx="0" cy="-20" r="24" fill="#FFF0F5"/><circle cx="0" cy="-46" r="9" fill="#E5383B"/>`,
    beauty: d => `<rect x="-16" y="0" width="32" height="56" rx="6" fill="#fff"/><rect x="-12" y="-28" width="24" height="30" rx="3" fill="${d}" opacity=".35"/><path d="M-10-28v-22l20-14v36z" fill="#E5383B"/><rect x="-16" y="0" width="32" height="10" fill="${d}" opacity=".2"/><circle cx="44" cy="30" r="22" fill="#fff" opacity=".9"/><circle cx="44" cy="30" r="14" fill="#FFB4C2"/>`,
    activity: d => `<circle cx="36" cy="-40" r="16" fill="#FFC93C"/><path d="M-70 52l46-70l28 36l18-22l48 56z" fill="#fff"/><path d="M-24-18l12 18l-8 0l-4-6z" fill="${d}" opacity=".3"/><path d="M-70 44c20-10 30 10 50 0s30-10 50 0s30 10 50 0v20h-150z" fill="${d}" opacity=".35"/>`,
    music: d => `<circle cx="-6" cy="26" r="30" fill="#fff"/><circle cx="-6" cy="-6" r="22" fill="#fff"/><circle cx="-6" cy="22" r="9" fill="${d}" opacity=".4"/><rect x="-10" y="-74" width="8" height="70" rx="3" fill="${d}"/><rect x="-14" y="-82" width="16" height="14" rx="3" fill="${d}"/><path d="M34-40v40" stroke="#fff" stroke-width="5"/><circle cx="28" cy="2" r="8" fill="#fff"/><path d="M34-40l18 6v10l-18-6z" fill="#fff"/>`,
    cooking: d => `<path d="M-46-6h92v30c0 20-18 32-46 32s-46-12-46-32z" fill="#fff"/><rect x="-52" y="-12" width="104" height="10" rx="5" fill="${d}" opacity=".45"/><rect x="46" y="0" width="22" height="7" rx="3.5" fill="#fff"/><rect x="-68" y="0" width="22" height="7" rx="3.5" fill="#fff"/><path d="M-18-26c-8-10 8-14 0-26M0-26c-8-10 8-14 0-26M18-26c-8-10 8-14 0-26" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"/>`,
    flower: d => `<path d="M0 60v-50M-26 60l18-46M26 60l-18-46" stroke="#2F9E44" stroke-width="4" stroke-linecap="round"/><path d="M-8-20c0-16 8-24 8-24s8 8 8 24c0 10-16 10-16 0z" fill="#fff"/><path d="M0 12c-14 0-20-20-20-34c10 4 20 14 20 34zM0 12c14 0 20-20 20-34c-10 4-20 14-20 34z" fill="#fff"/><path d="M-30 18c-10 0-16-16-14-28c8 4 16 12 14 28zM30 18c10 0 16-16 14-28c-8 4-16 12-14 28z" fill="#FFD6E0"/><path d="M-28 60h56l-8-22h-40z" fill="${d}" opacity=".5"/>`,
  };
  function art(cat, color, id, { label = "" } = {}) {
    const r = rand(id), d = mix(color, -0.35), g = "a" + id.replace(/\W/g, "");
    const dx = (r() - .5) * 60, dy = (r() - .5) * 16, sc = (0.95 + r() * 0.25).toFixed(2), rot = ((r() - .5) * 16).toFixed(1);
    let deco = "";
    for (let i = 0; i < 5; i++) deco += `<circle cx="${(r() * 400).toFixed(0)}" cy="${(r() * 300).toFixed(0)}" r="${(20 + r() * 70).toFixed(0)}" fill="#fff" opacity="${(.06 + r() * .1).toFixed(2)}"/>`;
    return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(label)}">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(color, .25)}"/><stop offset="1" stop-color="${color}"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#${g})"/>${deco}
      <g transform="translate(${200 + dx} ${155 + dy}) scale(${sc}) rotate(${rot})">${ICON[cat](d)}</g></svg>`;
  }

  // ---------- 자동 전환 캐러셀 ----------
  // track 안의 자식들이 한 칸씩 넘어갑니다. 손·휠·키보드로도 넘길 수 있고, 마우스를 올리거나 만지면 잠시 멈춥니다.
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function carousel(root, { interval = 5000, dots = null, prev = null, next = null, play = null, onChange = null } = {}) {
    const track = $(".track", root);
    let timer = 0, hold = false, visible = true, stopped = reduce;
    const items = () => [...track.children];
    const step = () => { const it = items(); return it.length > 1 ? it[1].offsetLeft - it[0].offsetLeft : track.clientWidth; };
    const index = () => Math.round(track.scrollLeft / Math.max(1, step()));
    const maxIndex = () => Math.max(0, Math.round((track.scrollWidth - track.clientWidth) / Math.max(1, step())));
    const go = i => { const m = maxIndex(); i = i > m ? 0 : i < 0 ? m : i; track.scrollTo({ left: i * step(), behavior: reduce ? "auto" : "smooth" }); };
    const paint = () => {
      const i = index();
      if (dots) $$("button", dots).forEach((b, k) => b.toggleAttribute("aria-current", k === i));
      root.classList.toggle("paused", hold || stopped);
      if (play) play.innerHTML = stopped ? ICONS.play : ICONS.pause, play.setAttribute("aria-label", stopped ? "자동 넘김 켜기" : "자동 넘김 멈추기");
      onChange?.(i);
    };
    const tick = () => { if (!hold && visible && !stopped && !document.hidden) go(index() + 1); };
    const restart = () => { clearInterval(timer); timer = setInterval(tick, interval); if (dots) { const cur = $("button[aria-current]", dots); if (cur) { cur.removeAttribute("aria-current"); void cur.offsetWidth; } paint(); } };
    root.style.setProperty("--dur", interval + "ms");
    if (dots) {
      dots.innerHTML = items().slice(0, maxIndex() + 1).map((_, k) => `<button aria-label="${k + 1}번째 보기"></button>`).join("");
      dots.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { go($$("button", dots).indexOf(b)); restart(); } });
    }
    prev?.addEventListener("click", () => { go(index() - 1); restart(); });
    next?.addEventListener("click", () => { go(index() + 1); restart(); });
    play?.addEventListener("click", () => { stopped = !stopped; paint(); restart(); });
    root.addEventListener("mouseenter", () => { hold = true; paint(); });
    root.addEventListener("mouseleave", () => { hold = false; paint(); restart(); });
    root.addEventListener("focusin", () => { hold = true; paint(); });
    root.addEventListener("focusout", () => { hold = false; paint(); });
    track.addEventListener("pointerdown", () => { hold = true; paint(); });
    track.addEventListener("touchend", () => { hold = false; restart(); }, { passive: true });
    track.addEventListener("keydown", e => { if (e.key === "ArrowRight") { e.preventDefault(); go(index() + 1); restart(); } if (e.key === "ArrowLeft") { e.preventDefault(); go(index() - 1); restart(); } });
    // 마우스로 끌어서 넘기기
    let drag = null;
    track.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" || e.button) return; drag = { x: e.clientX, s: track.scrollLeft, moved: false }; });
    addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) { drag.moved = true; track.style.scrollSnapType = "none"; track.style.scrollBehavior = "auto"; track.scrollLeft = drag.s - dx; } });
    addEventListener("pointerup", () => { if (!drag) return; const moved = drag.moved; drag = null; track.style.scrollSnapType = ""; track.style.scrollBehavior = ""; if (moved) { go(index()); track.addEventListener("click", e => e.stopPropagation(), { capture: true, once: true }); } restart(); });
    let raf = 0;
    track.addEventListener("scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); }, { passive: true });
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(root);
    new ResizeObserver(() => { if (dots && dots.children.length !== maxIndex() + 1) { dots.innerHTML = items().slice(0, maxIndex() + 1).map((_, k) => `<button aria-label="${k + 1}번째 보기"></button>`).join(""); } paint(); }).observe(track);
    restart(); paint();
    return { go, index, restart, refresh() { track.scrollLeft = 0; restart(); paint(); } };
  }

  const ICONS = {
    prev: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3L5 8l5 5"/></svg>',
    next: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 3l5 5-5 5"/></svg>',
    pause: '<svg viewBox="0 0 14 14" fill="currentColor"><rect x="2" y="1" width="3.5" height="12" rx="1"/><rect x="8.5" y="1" width="3.5" height="12" rx="1"/></svg>',
    play: '<svg viewBox="0 0 14 14" fill="currentColor"><path d="M3 1.5v11l9.5-5.5z"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.5-9.4-9.2C1.2 7.7 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3c1.4-1.9 3-3 5-3c3.4 0 5.8 3.2 4.4 6.8c-1.9 4.7-9.4 9.2-9.4 9.2z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  };

  // ---------- 툴팁·토스트 ----------
  let tipEl, toastEl, toastT;
  function tip(html, e) {
    tipEl ??= Object.assign(document.body.appendChild(document.createElement("div")), { className: "tip" });
    if (!html) { tipEl.classList.remove("on"); return; }
    tipEl.innerHTML = html; tipEl.classList.add("on");
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = e.clientX + 14, y = e.clientY - h - 10;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y < 8) y = e.clientY + 16;
    tipEl.style.left = x + "px"; tipEl.style.top = y + "px";
  }
  function toast(msg) {
    toastEl ??= Object.assign(document.body.appendChild(document.createElement("div")), { className: "toast", role: "status" });
    toastEl.textContent = msg; toastEl.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 2200);
  }

  // ---------- 막대 차트 ----------
  // data: [{x, label, v, color?, tip}], 그려지는 svg 폭에 맞춰 다시 그림
  function bars(svg, getData, { h = 260, fmtY = man, avg = false, onPick = null, highlight = null } = {}) {
    const draw = () => {
      const data = getData(); const W = svg.clientWidth || 600; svg.setAttribute("viewBox", `0 0 ${W} ${h}`);
      const L = 52, R = 8, T = 14, B = 26, iw = W - L - R, ih = h - T - B;
      const max = Math.max(...data.map(d => d.v), 0) * 1.1 || 1, min = Math.min(0, ...data.map(d => d.v)) * 1.1;
      const y = v => T + ih * (max - v) / (max - min), bw = iw / data.length;
      let s = "";
      for (let k = 0; k <= 4; k++) { const v = min + (max - min) * k / 4; s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmtY(v)}</text>`; }
      const every = Math.ceil(data.length / Math.max(1, Math.floor(iw / 46)));
      data.forEach((d, i) => {
        const x = L + i * bw + bw * .18, w = Math.max(2, bw * .64), y0 = y(Math.max(0, d.v)), hh = Math.abs(y(d.v) - y(0));
        const col = d.color || (highlight?.(d) ? "var(--brand)" : "#F4C2D7");
        s += `<rect data-i="${i}" x="${x}" y="${y0}" width="${w}" height="${Math.max(1, hh)}" rx="${Math.min(4, w / 3)}" fill="${col}"/>`;
        if (i % every === 0) s += `<text x="${x + w / 2}" y="${h - 8}" text-anchor="middle">${esc(d.label)}</text>`;
      });
      if (avg && data.length) { const a = data.reduce((t, d) => t + d.v, 0) / data.length; s += `<line x1="${L}" x2="${W - R}" y1="${y(a)}" y2="${y(a)}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".5"/><text x="${W - R}" y="${y(a) - 6}" text-anchor="end" style="fill:var(--ink-2)">평균 ${fmtY(a)}</text>`; }
      svg.innerHTML = s;
      svg.onmousemove = e => { const i = e.target.dataset?.i; tip(i != null ? data[i].tip : "", e); };
      svg.onmouseleave = () => tip("");
      svg.onclick = e => { const i = e.target.dataset?.i; if (i != null) onPick?.(data[i], +i); };
    };
    const ro = new ResizeObserver(draw); ro.observe(svg);
    return draw;
  }
  function spark(svg, vals, color = "var(--brand)") {
    const draw = () => {
      const W = svg.clientWidth || 120, H = 36, mx = Math.max(...vals), mn = Math.min(...vals), r = mx - mn || 1;
      const p = vals.map((v, i) => [i / (vals.length - 1) * (W - 4) + 2, H - 4 - (v - mn) / r * (H - 8)]);
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.innerHTML = `<path d="M${p.map(q => q.join(",")).join("L")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/><circle cx="${p.at(-1)[0]}" cy="${p.at(-1)[1]}" r="3" fill="${color}"/>`;
    };
    const ro = new ResizeObserver(draw); ro.observe(svg);
  }

  // ---------- 역할 전환 바 ----------
  function rolebar(current, base = "") {
    const roles = [["shop", "고객 메인", base + "./"], ["host", "강사 대시보드", base + "host/"], ["admin", "운영자 대시보드", base + "admin/"]];
    const el = document.createElement("div"); el.className = "rolebar";
    el.innerHTML = `<div class="wrap"><span>원데이랩 데모</span>${roles.map(([k, n, h]) => `<a href="${h}"${k === current ? ' aria-current="page"' : ""}>${n}</a>`).join("")}<em class="note">주문 데이터 기준일 2026.11.30 · 클래스명·이미지는 시연용</em></div>`;
    document.body.prepend(el);
  }

  return { $, $$, esc, fmt, won, man, pct, pp, chg, store, art, carousel, ICONS, tip, toast, bars, spark, rolebar };
})();
