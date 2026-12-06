/* ESMIRINGMAX developer credit popup (Apple/iOS-style alert).
   Shows on every site open, with a 3-second countdown before Continue. */
(() => {
  function show() {
    if (document.getElementById("esmCred")) return;
    const bg = document.createElement("div");
    bg.id = "esmCred";
    bg.className = "esm-cred-bg";
    bg.setAttribute("role", "dialog");
    bg.setAttribute("aria-modal", "true");
    bg.innerHTML = '<div class="esm-cred"><h3>ESMIRINGMAX</h3>'
      + '<p>This website was developed by<br><b>Danilo Jr Esportuno</b></p>'
      + '<button type="button" id="esmCredOk">Continue</button></div>';
    document.body.appendChild(bg);
    const close = () => {
      clearInterval(tm);
      bg.remove();
    };
    const btn = document.getElementById("esmCredOk");
    let n = 3;
    btn.disabled = true;
    btn.textContent = "Continue (" + n + ")";
    const tm = setInterval(() => {
      n--;
      if (n <= 0) { clearInterval(tm); btn.disabled = false; btn.textContent = "Continue"; }
      else btn.textContent = "Continue (" + n + ")";
    }, 1000);
    btn.onclick = () => { if (btn.disabled) return; clearInterval(tm); close(); };
  }
  function init() {
    if (document.readyState !== "loading") setTimeout(show, 600);
    else document.addEventListener("DOMContentLoaded", () => setTimeout(show, 600));
  }
  window.ESM_Credit = { show, init };
  init();
})();
