/* 결제 페이지 — 상세에서 고른 클래스·날짜·시간·인원을 주소(?c=&d=&t=&p=)로 받아 결제하고 예약 내역에 저장합니다.
   시연용이라 실제 결제사(PG)로 보내지 않고, 1.6초 동안 결제 중 화면을 보여 준 뒤 완료 처리합니다. */
{
  const { $, $$, esc, won, store } = UI;
  const D = window.COMMON, PH = window.PHOTOS || {};
  const BY = Object.fromEntries(D.classes.map(c => [c.id, c]));
  const HOST = Object.fromEntries(D.hosts.map(h => [h.id, h]));
  const REG = Object.fromEntries(D.regions.map(r => [r.id, r]));
  const COUP = D.coupons.filter(c => !c.is_legacy);
  const DOW = ["일", "월", "화", "수", "목", "금", "토"];
  const PAY = { card: "신용·체크카드", easy: "간편결제", bank: "계좌이체", phone: "휴대폰 결제" };
  const TIMES = c => (c.out ? ["09:00", "13:00"] : ["11:00", "14:00", "19:30"]); // shop.js 와 같은 시간표

  // ---------- 1. 주소에서 주문 내용 읽고 검사 ----------
  const q = new URLSearchParams(location.search);
  const c = BY[q.get("c")], day = q.get("d") || "", time = q.get("t") || "", people = +q.get("p");
  const valid = c && /^\d{4}-\d{2}-\d{2}$/.test(day) && TIMES(c).includes(time) && people >= 1 && people <= 8;
  if (!valid) { $("#missView").hidden = false; $(".demo-note").hidden = true; }
  else start();

  function start() {
    const h = HOST[c.h], books = store.get("books", []);
    const dt = new Date(day + "T00:00:00");
    const dayTxt = `${dt.getMonth() + 1}월 ${dt.getDate()}일 (${DOW[dt.getDay()]})`;
    const back = `./#c=${c.id}`;
    $("#backLink").href = back; $("#editLink").href = back;
    document.title = `결제하기 · ${c.t} · 원데이랩`;

    // ---------- 2. 예약 정보 카드 ----------
    const img = PH[c.s] ? `<img src="img/sub/${c.s}.jpg" alt="">` : "";
    $("#selBox").innerHTML = `<div class="sel-pic">${img}</div>
      <div><h3>${esc(c.t)}</h3><p class="muted">${esc(h.name)} · ${esc(REG[c.r].name)}</p>
      <ul class="sel-li"><li><span>날짜</span>${dayTxt}</li><li><span>시간</span>${time}</li><li><span>인원</span>${people}명</li></ul></div>`;

    // ---------- 3. 쿠폰: 쓸 수 있는 것만, 가장 많이 깎이는 것을 먼저 골라 둠 ----------
    const total = c.p * people, first = books.length === 0;
    const amtOf = k => Math.min(k.discount_amount, Math.floor(total * k.max_discount_rate / 100) * 100);
    const usable = COUP.filter(k => people >= k.min_party_size && (!k.first_order_only || first))
      .map(k => ({ k, amt: amtOf(k) })).sort((a, b) => b.amt - a.amt);
    const locked = COUP.filter(k => !usable.some(u => u.k.id === k.id));
    let coupon = usable[0] || null;
    $("#coupons").innerHTML = usable.map((u, i) => `<label class="opt-row"><input type="radio" name="cp" value="${u.k.id}" ${i === 0 ? "checked" : ""}><span><b>${esc(u.k.name)}</b><small>${won(u.amt)} 할인</small></span></label>`).join("")
      + `<label class="opt-row"><input type="radio" name="cp" value="" ${usable.length ? "" : "checked"}><span><b>쿠폰 사용 안 함</b></span></label>`
      + locked.map(k => `<div class="opt-row off"><span><b>${esc(k.name)}</b><small>${k.first_order_only && !first ? "첫 예약에만 쓸 수 있어요" : `${k.min_party_size}명 이상 예약하면 쓸 수 있어요`}</small></span></div>`).join("");
    $("#coupons").addEventListener("change", e => { coupon = usable.find(u => u.k.id === e.target.value) || null; paint(); });

    // ---------- 4. 금액 ----------
    const pay = () => total - (coupon?.amt || 0);
    function paint() {
      $("#bill").innerHTML = `<div><span>${won(c.p)} × ${people}명</span><span class="num">${won(total)}</span></div>
        ${coupon ? `<div class="disc"><span>${esc(coupon.k.name)}</span><span class="num">−${won(coupon.amt)}</span></div>` : ""}
        <div class="sum"><span>최종 결제 금액</span><span class="num">${won(pay())}</span></div>`;
      $("#payBtn").textContent = `${won(pay())} 결제하기`;
    }
    paint();

    // ---------- 5. 입력 도우미: 휴대폰 번호 자동 하이픈, 결제 수단별 추가 옵션, 약관 전체 동의 ----------
    const saved = store.get("buyer", null); // 지난번에 쓴 예약자 정보 채워 두기
    if (saved) { $("#fName").value = saved.name || ""; $("#fPhone").value = saved.phone || ""; }
    $("#fPhone").addEventListener("input", e => {
      const d = e.target.value.replace(/\D/g, "").slice(0, 11);
      e.target.value = d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
    });
    $("#pays").addEventListener("change", () => { $("#cardOpt").hidden = method() !== "card"; $("#ePay").textContent = ""; });
    const method = () => $("input[name=pay]:checked")?.value;
    const ags = $$(".ag");
    $("#agAll").addEventListener("change", e => { ags.forEach(a => a.checked = e.target.checked); $("#eAgree").textContent = ""; });
    ags.forEach(a => a.addEventListener("change", () => { $("#agAll").checked = ags.every(x => x.checked); }));
    $$("[data-more]").forEach(b => b.addEventListener("click", e => {
      e.preventDefault(); const t = $("#more-" + b.dataset.more); t.hidden = !t.hidden; b.textContent = t.hidden ? "보기" : "닫기";
    }));

    // ---------- 6. 결제 버튼: 검사 → 결제 중 화면 → 완료 ----------
    const check = () => {
      const errs = [];
      const name = $("#fName").value.trim(), phone = $("#fPhone").value;
      $("#eName").textContent = name.length >= 2 ? "" : (errs.push("#fName"), "이름을 2자 이상 적어 주세요");
      $("#ePhone").textContent = /^01[016789]-\d{3,4}-\d{4}$/.test(phone) ? "" : (errs.push("#fPhone"), "휴대폰 번호를 010-1234-5678 형식으로 적어 주세요");
      $("#ePay").textContent = method() ? "" : (errs.push("#pays"), "결제 수단을 골라 주세요");
      $("#eAgree").textContent = ags.filter(a => a.dataset.req).every(a => a.checked) ? "" : (errs.push("#agAll"), "필수 약관에 동의해 주세요");
      $$(".fld").forEach(f => f.classList.toggle("bad", !!$(".err", f)?.textContent));
      return errs;
    };
    $("#payForm").addEventListener("submit", e => {
      e.preventDefault();
      const errs = check();
      if (errs.length) { const el = $(errs[0]); el.scrollIntoView({ behavior: "smooth", block: "center" }); el.focus?.({ preventScroll: true }); return; }
      $("#payBtn").disabled = true; $("#paying").hidden = false;
      setTimeout(finish, 1600);
    });
    // 한 번 고친 칸은 바로바로 다시 검사
    ["#fName", "#fPhone"].forEach(s => $(s).addEventListener("blur", () => { if ($(s).closest(".fld").classList.contains("bad")) check(); }));

    function finish() {
      const name = $("#fName").value.trim(), phone = $("#fPhone").value, m = method();
      const no = "OD" + day.replace(/-/g, "").slice(2) + "-" + String(Date.now()).slice(-5);
      const book = { id: "B" + Date.now(), no, cls: c.id, day, time, people, pay: pay(), coupon: coupon?.k.name || "", method: PAY[m], inst: m === "card" ? +$("#fInst").value : 0, name, memo: $("#fMemo").value.trim(), paidAt: new Date().toISOString() };
      store.set("books", [book, ...store.get("books", [])]);
      store.set("buyer", { name, phone });
      history.replaceState(null, "", "checkout.html?done=" + book.id); // 새로고침해도 두 번 결제되지 않게
      showDone(book);
    }
  }

  // ---------- 7. 완료 화면 ----------
  function showDone(b) {
    const c = BY[b.cls], h = HOST[c.h], dt = new Date(b.day + "T00:00:00");
    $("#payView").hidden = true; $("#paying").hidden = true; $("#missView").hidden = true; $(".demo-note").hidden = true;
    $("#st2").className = "done"; $("#st2").removeAttribute("aria-current"); $("#st3").className = "now"; $("#st3").setAttribute("aria-current", "step");
    $("#backLink").href = "./";
    $("#doneSub").textContent = `${b.name}님, ${dt.getMonth() + 1}월 ${dt.getDate()}일 ${b.time}에 만나요. 하루 전에 안내 문자를 보내 드려요.`;
    $("#receipt").innerHTML = `<div class="r-head">${PH[c.s] ? `<img src="img/sub/${c.s}.jpg" alt="">` : ""}<div><b>${esc(c.t)}</b><small>${esc(h.name)} · ${esc(REG[c.r].name)}</small></div></div>
      <dl><div><dt>예약 번호</dt><dd class="num">${esc(b.no)}</dd></div>
      <div><dt>일시</dt><dd>${dt.getMonth() + 1}월 ${dt.getDate()}일 (${DOW[dt.getDay()]}) ${esc(b.time)}</dd></div>
      <div><dt>인원</dt><dd>${b.people}명</dd></div>
      <div><dt>결제 수단</dt><dd>${esc(b.method)}${b.inst ? ` · ${b.inst}개월 할부` : ""}</dd></div>
      ${b.coupon ? `<div><dt>쿠폰</dt><dd>${esc(b.coupon)}</dd></div>` : ""}
      <div class="tot"><dt>결제 금액</dt><dd class="num">${won(b.pay)}</dd></div></dl>`;
    $("#doneView").hidden = false; scrollTo(0, 0); $("#doneView").focus({ preventScroll: true });
    document.title = "예약 완료 · 원데이랩";
  }
  const doneId = q.get("done");
  if (doneId) { const b = store.get("books", []).find(x => x.id === doneId); if (b) { $("#missView").hidden = true; showDone(b); } }
  else if (valid) $("#payView").hidden = false;
}
