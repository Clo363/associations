'use strict';
/* Background updates, shared by both modes. sw.js downloads a new version completely and then waits; this script looks for new
   versions and switches to them only when it does not disturb the player: right after opening (nothing touched yet), between
   words, or while the game is in the background. Without internet nothing happens and the stored version keeps working. */
const Updates = (() => {
  const HOUR = 3600e3, supported = 'serviceWorker' in navigator && location.protocol !== 'file:';
  const started = Date.now();
  let reg = null, touched = false, wanted = false, stale = false, leaving = false, lastCheck = 0, isIdle = () => false;

  const reload = () => { if (!leaving) { leaving = true; location.reload(); } };
  /** Switch to the downloaded version, if there is one. The page reloads; progress is in localStorage. */
  function apply() {
    if (stale) { reload(); return; } // another tab has already switched
    if (!reg || !reg.waiting) return;
    wanted = true;
    reg.waiting.postMessage('apply');
  }
  function check() {
    if (!reg || Date.now() - lastCheck < 60e3) return;
    lastCheck = Date.now();
    reg.update().catch(() => {}); // offline
  }
  /** A version has just become ready: use it at once if the player has only just opened the game or is not looking. */
  function onReady() {
    if (isIdle() && (document.hidden || (!touched && Date.now() - started < 10e3))) apply();
  }
  function watch(worker) {
    if (worker) worker.addEventListener('statechange', () => { if (worker.state === 'installed' && navigator.serviceWorker.controller) onReady(); });
  }

  /** idle(): true when a reload would lose nothing (no letters placed, no form or dialog open). */
  function start(idle) {
    if (!supported) return;
    isIdle = idle;
    const sw = navigator.serviceWorker;
    let controlled = !!sw.controller; // on the very first visit there is nothing to update
    sw.addEventListener('controllerchange', () => {
      if (wanted) reload();
      else if (controlled) { stale = true; onReady(); }
      controlled = true;
    });
    for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { touched = true; }, { once: true, capture: true });
    sw.register('sw.js').then(r => {
      reg = r; lastCheck = Date.now(); // registering checks for a new version by itself
      watch(r.installing);
      r.addEventListener('updatefound', () => watch(r.installing));
      if (r.waiting && sw.controller) onReady();
    }).catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); else if (isIdle()) apply(); });
    window.addEventListener('online', check);
    setInterval(check, HOUR);
  }
  return { start, apply, check };
})();
