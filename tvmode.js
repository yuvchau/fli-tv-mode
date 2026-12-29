// TV mode add-on for TizenBrew.
// Written for the TV's older browser engine (Chromium 63).
(function () {
  'use strict';
  // TizenBrew injects into every frame, sometimes before the page exists.
  if (window.top !== window || window.__tvMode || window.__tvModeStarting) return;
  if (!document.documentElement || document.readyState === 'loading') {
    window.__tvModeStarting = true;
    var wait = setInterval(function () {
      if (!document.documentElement || document.readyState === 'loading') return;
      clearInterval(wait);
      start();
    }, 50);
  } else start();

  function start() {

  var SELECTOR = 'a[href],button,input,select,textarea,video,[role="button"],[role="link"],[tabindex]:not([tabindex="-1"])';
  var current = null;

  var ring = document.createElement('div');
  ring.style.cssText = 'position:fixed;display:none;box-sizing:border-box;border:5px solid #fff;border-radius:10px;' +
    'box-shadow:0 0 0 3px #000,0 0 24px rgba(255,255,255,.7);pointer-events:none;z-index:2147483647';
  document.documentElement.appendChild(ring);

  function box(el) { return el.getBoundingClientRect(); }

  function usable(el) {
    var r = box(el);
    if (r.width < 8 || r.height < 8 || el.disabled) return false;
    var s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || s.opacity === '0') return false;
    // Skip items hidden behind something else (menus, pop-ups, fixed headers).
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight) {
      var top = document.elementFromPoint(x, y);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) return false;
    }
    return true;
  }

  function items() {
    var all = Array.prototype.filter.call(document.querySelectorAll(SELECTOR), usable);
    // A poster often has several overlapping links: keep one per spot.
    var seen = {};
    return all.filter(function (el) {
      var r = box(el);
      var key = [r.left, r.top, r.width, r.height].map(Math.round).join();
      if (seen[key]) return false;
      return (seen[key] = true);
    });
  }

  function draw() {
    if (!current || !current.isConnected) { ring.style.display = 'none'; return; }
    var r = box(current);
    ring.style.display = 'block';
    ring.style.left = (r.left - 6) + 'px';
    ring.style.top = (r.top - 6) + 'px';
    ring.style.width = (r.width + 12) + 'px';
    ring.style.height = (r.height + 12) + 'px';
  }

  function select(el) {
    current = el;
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
    draw();
  }

  function move(dir) {
    var list = items();
    if (!current || !current.isConnected) {
      var first = list.filter(function (el) { var r = box(el); return r.top >= 0 && r.bottom <= innerHeight; })[0];
      if (first || list[0]) select(first || list[0]);
      return;
    }
    var from = box(current), best = null, bestScore = Infinity;
    var sideways = dir === 'left' || dir === 'right';
    list.forEach(function (el) {
      if (el === current) return;
      var to = box(el);
      var dx = (to.left + to.width / 2) - (from.left + from.width / 2);
      var dy = (to.top + to.height / 2) - (from.top + from.height / 2);
      var ahead = { left: -dx, right: dx, up: -dy, down: dy }[dir];
      if (ahead <= 1) return;
      // Gap across the direction of travel: zero when the two share a row or column.
      var gap = sideways
        ? Math.max(0, to.top - from.bottom, from.top - to.bottom)
        : Math.max(0, to.left - from.right, from.left - to.right);
      if (sideways && gap > 0) return; // left/right stay in the same row
      var drift = Math.abs(sideways ? dy : dx);
      var score = ahead + gap * 4 + drift * 0.3;
      if (score < bestScore) { bestScore = score; best = el; }
    });
    if (best) select(best);
    else if (!sideways) { window.scrollBy(0, (dir === 'down' ? 1 : -1) * innerHeight * 0.6); draw(); }
  }

  function open() {
    if (!current || !current.isConnected) return move('down');
    if (current.tagName === 'VIDEO') { if (current.paused) current.play(); else current.pause(); return; }
    if (/^(INPUT|TEXTAREA)$/.test(current.tagName)) { current.focus(); return; }
    current.click();
  }

  var ARROWS = { 37: 'left', 38: 'up', 39: 'right', 40: 'down' };

  function onKey(e) {
    var typing = /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName);
    if (ARROWS[e.keyCode]) move(ARROWS[e.keyCode]);
    else if (e.keyCode === 13 && !typing) open();
    else if (e.keyCode === 10009 || (e.keyCode === 27 && !typing)) history.back();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  window.addEventListener('keydown', onKey, true);
  window.addEventListener('scroll', draw, true);
  window.addEventListener('resize', draw);
  setInterval(draw, 300); // follow pages that shift as they load
  window.__tvMode = { move: move, open: open, current: function () { return current; } };
  }
})();
