// Classic-script-compatible bootstrapper.
// Ensures PWA clients holding an older cached index.html (<script src="app.js"> without type="module")
// still boot seamlessly without SyntaxError and immediately refresh the Service Worker.
(function () {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("./sw.js")
      .then(function (reg) {
        reg.update().catch(function () {});
      })
      .catch(function () {});
  }
  if (window.__SPIZARNIA_BOOTED__) return;
  window.__SPIZARNIA_BOOTED__ = true;
  import("./js/main.js").catch(function (err) {
    console.error("Failed to boot Spiżarnia Domowa module:", err);
  });
})();
