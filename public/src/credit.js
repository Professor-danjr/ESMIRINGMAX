/* ESMIRINGMAX developer credit popup (Apple/iOS-style alert).
   Shows on every site open, auto-closes after 2 seconds. */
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
      clearTimeout(tm);
      if (document.getElementById("esmCred")) bg.remove();
    };
    const tm = setTimeout(close, 2000);
    document.getElementById("esmCredOk").onclick = close;
  }
  function init() {
    if (document.readyState !== "loading") setTimeout(show, 600);
    else document.addEventListener("DOMContentLoaded", () => setTimeout(show, 600));
  }
  window.ESM_Credit = { show, init };
  init();
})();
