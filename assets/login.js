/* 로그인·회원가입 — 시연용이라 서버 없이 이 브라우저(localStorage)에만 계정을 저장합니다.
   비밀번호는 그대로 저장하지 않고, 계정마다 다른 소금(salt)을 붙여 SHA-256으로 바꾼 값만 저장합니다. */
{
  const { $, $$, esc, store, toast } = UI;
  const next = (() => { const n = new URLSearchParams(location.search).get("next") || "./"; return /^(\.\/|[a-z]+\.html|[a-z]+\/)/i.test(n) && !n.includes("//") ? n : "./"; })();

  // ---------- 계정·세션 ----------
  const accounts = () => store.get("accounts", {});
  const saveSession = (u, keep) => {
    const s = { email: u.email, name: u.name, at: Date.now() };
    if (keep) store.set("session", s);
    else { store.set("session", null); sessionStorage.setItem("odl2:session", JSON.stringify(s)); }
  };
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  const hash = async (pw, salt) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pw)));
  const goNext = () => { location.href = next; };

  // 이미 로그인돼 있으면 바로 돌려보냄
  const cur = store.get("session", null) || JSON.parse(sessionStorage.getItem("odl2:session") || "null");
  if (cur) { $("#loginForm h1").textContent = `${cur.name}님, 이미 로그인돼 있어요`; }

  // ---------- 탭 전환 ----------
  function show(which) {
    const login = which === "login";
    $("#loginForm").hidden = !login; $("#joinForm").hidden = login;
    $("#tLogin").setAttribute("aria-selected", login); $("#tJoin").setAttribute("aria-selected", !login);
    history.replaceState(null, "", login ? location.pathname + location.search : location.pathname + location.search + "#join");
    (login ? $("#lEmail") : $("#jName")).focus();
  }
  $("#tLogin").onclick = () => show("login");
  $("#tJoin").onclick = () => show("join");
  $$("[data-go]").forEach(b => b.onclick = () => show(b.dataset.go));
  if (location.hash === "#join") show("join");

  // ---------- 입력 도우미 ----------
  $$(".eye").forEach(b => b.onclick = () => {
    const i = b.previousElementSibling, on = i.type === "password";
    i.type = on ? "text" : "password"; b.textContent = on ? "숨기기" : "보기";
    b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", on ? "비밀번호 숨기기" : "비밀번호 보기");
  });
  const strength = pw => (pw.length >= 8) + (/[a-z]/i.test(pw) && /\d/.test(pw)) + (pw.length >= 12 || /[^a-z0-9]/i.test(pw));
  $("#jPw").addEventListener("input", e => {
    const s = strength(e.target.value), m = $("#jMeter");
    m.style.width = (e.target.value ? [15, 40, 70, 100][s] : 0) + "%";
    m.className = ["", "weak", "ok", "good"][s] || "weak";
  });
  const setErr = (input, msg) => {
    const f = input.closest(".fld"); f.classList.toggle("bad", !!msg); $(".err", f).textContent = msg || "";
    return !msg;
  };
  $$(".fld input").forEach(i => i.addEventListener("input", () => { if (i.closest(".fld").classList.contains("bad")) setErr(i, ""); $$(".form-err").forEach(e => e.textContent = ""); }));
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

  // ---------- 로그인 ----------
  $("#loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    const email = $("#lEmail").value.trim().toLowerCase(), pw = $("#lPw").value;
    const ok = [setErr($("#lEmail"), emailOk(email) ? "" : "이메일 형식을 확인해 주세요"), setErr($("#lPw"), pw ? "" : "비밀번호를 입력해 주세요")].every(Boolean);
    if (!ok) return $(".fld.bad input", e.target).focus();
    const u = accounts()[email];
    if (!u || u.hash !== await hash(pw, u.salt)) {
      $("#lErr").textContent = "이메일 또는 비밀번호가 맞지 않아요. 처음이라면 회원가입을 해 주세요.";
      $("#lPw").select(); return;
    }
    saveSession(u, $("#lKeep").checked);
    toast(`${u.name}님, 반가워요`);
    setTimeout(goNext, 500);
  });
  $("#forgot").onclick = () => toast("시연용이라 비밀번호 찾기는 지원하지 않아요. 새로 가입해 주세요.");

  // ---------- 회원가입 ----------
  $("#joinForm").addEventListener("submit", async e => {
    e.preventDefault();
    const name = $("#jName").value.trim(), email = $("#jEmail").value.trim().toLowerCase(), pw = $("#jPw").value, pw2 = $("#jPw2").value;
    const ok = [
      setErr($("#jName"), name.length >= 2 ? "" : "이름을 2자 이상 적어 주세요"),
      setErr($("#jEmail"), !emailOk(email) ? "이메일 형식을 확인해 주세요" : accounts()[email] ? "이미 가입한 이메일이에요. 로그인해 주세요" : ""),
      setErr($("#jPw"), pw.length < 8 ? "8자 이상 입력해 주세요" : !(/[a-z]/i.test(pw) && /\d/.test(pw)) ? "영문과 숫자를 함께 넣어 주세요" : ""),
      setErr($("#jPw2"), pw2 && pw2 === pw ? "" : "비밀번호가 서로 달라요"),
    ].every(Boolean);
    const agree = $("#jAgree").checked;
    $("#jAgreeErr").textContent = agree ? "" : "필수 약관에 동의해 주세요";
    if (!ok || !agree) { const f = $(".fld.bad input", e.target); (f || $("#jAgree")).focus(); return; }
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const u = { email, name, salt, hash: await hash(pw, salt), joined: new Date().toISOString() };
    store.set("accounts", { ...accounts(), [email]: u });
    saveSession(u, true);
    toast(`${name}님, 가입을 환영해요`);
    setTimeout(goNext, 600);
  });
  $("#jAgree").addEventListener("change", () => { $("#jAgreeErr").textContent = ""; });
}
