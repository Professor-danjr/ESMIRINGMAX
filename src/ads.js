/* ESMIRINGMAX ads \u2014 generic slots for any script-based ad network.
   Slots are configured in stack-config.js -> ESM_STACK.ADS.
   Empty code = slot hidden, nothing renders. */
(() => {
  const cfg = () => (window.ESM_STACK && window.ESM_STACK.ADS) || {};
  const codeFor = (name) => (cfg()[name] || "").trim();
  const has = (name) => !!codeFor(name);
  // Each slot runs its ad code inside its OWN srcdoc document, so two slots on
  // one page can never steal each other's loader (shared atOptions global,
  // currentScript/last-script targeting, run-once guards) - top + bottom
  // always render side by side. No scripts run in the main page anymore.
  const DIM = { top: [320, 50], bottom: [320, 50], player: [300, 250], sticky: [320, 50] };
  function escAttr(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;"); }
  function slot(name) {
    if (!has(name)) return "";
    const d = DIM[name] || [320, 50];
    const doc = '<!DOCTYPE html><html><head><meta charset="utf-8">'
      + '<meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<style>html,body{margin:0;padding:0;background:transparent}body{display:flex;justify-content:center;align-items:flex-start}</style>'
      + '</head><body>' + codeFor(name) + '</body></html>';
    return '<div class="esm-ad" data-ad="' + name + '">'
      + '<span class="esm-ad-tag">Advertisement</span>'
      + '<div class="esm-ad-body"><iframe srcdoc="' + escAttr(doc) + '" width="' + d[0] + '" height="' + d[1] + '" frameborder="0" scrolling="no" style="border:0"></iframe></div></div>';
  }
  // Scripts added via innerHTML never execute \u2014 re-create them so ad tags run.
  function activate(root) {
    (root || document).querySelectorAll(".esm-ad").forEach((box) => {
      if (box.dataset.adOn) return; box.dataset.adOn = "1";
      [...box.querySelectorAll("script")].forEach((old) => {
        const s = document.createElement("script");
        for (const a of old.attributes) s.setAttribute(a.name, a.value);
        s.text = old.text || "";
        old.replaceWith(s);
      });
    });
  }
  function mountSticky() {
    if (document.getElementById("esmSticky")) return;
    if (!has("sticky")) return;
    const d = document.createElement("div");
    d.id = "esmSticky";
    d.innerHTML = '<button type="button" id="esmStickyX" aria-label="Close ad">\u2715</button><div id="esmStickyBody"></div>';
    document.body.appendChild(d);
    document.getElementById("esmStickyBody").innerHTML = slot("sticky");
    activate(d);
    document.getElementById("esmStickyX").onclick = () => {
      d.remove(); document.body.classList.remove("has-sticky");
    };
    document.body.classList.add("has-sticky");
  }
  window.ESM_Ads = { slot, activate, mountSticky, has };
})();
