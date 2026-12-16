/* 머리말에 로그인 버튼만 덧붙이는 스크립트 — 기존 화면 코드는 건드리지 않습니다. */
{
  const nav = document.querySelector(".top-act");
  if (nav) {
    const read = () => {
      try { return JSON.parse(localStorage.getItem("odl2:session")) || JSON.parse(sessionStorage.getItem("odl2:session")); } catch { return null; }
    };
    const me = read();
    const btn = document.createElement(me ? "button" : "a");
    btn.className = "icon-btn lbtn auth-btn";
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.3-3.6 4.2-5.5 7.5-5.5s6.2 1.9 7.5 5.5"/></svg><span></span>';
    const label = btn.querySelector("span");
    if (me) {
      label.textContent = me.name + "님";
      btn.setAttribute("aria-label", `${me.name}님 · 로그아웃`);
      btn.title = "누르면 로그아웃돼요";
      btn.onclick = () => {
        if (!confirm(`${me.name}님, 로그아웃할까요?`)) return;
        localStorage.removeItem("odl2:session"); sessionStorage.removeItem("odl2:session");
        location.reload();
      };
    } else {
      label.textContent = "로그인";
      btn.href = "login.html?next=" + encodeURIComponent("./" + location.hash);
      btn.setAttribute("aria-label", "로그인");
    }
    nav.appendChild(btn);
  }
}
