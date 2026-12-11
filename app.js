(function () {
  'use strict';
  var CFG = window.START_HERE_CONFIG || {};
  var KEY = 'startHereFeed:v1';
  var data = null;
  var lastSource = '';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function recall(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function docId(u) {
    var m = /docs\.google\.com\/document\/d\/([A-Za-z0-9_-]+)/.exec(u || '');
    return m ? m[1] : null;
  }
  function href(u) {
    var id = docId(u);
    if (id && data && data.pages && data.pages[id]) return { h: '#/p/' + id, ext: false };
    if (id && data && id === data.menuDoc) return { h: '#/', ext: false };
    return { h: u, ext: !/^(tel:|mailto:|#)/.test(u) };
  }
  function runsHtml(runs) {
    return (runs || []).map(function (r) {
      var t = esc(r.t);
      if (r.s) t = '<span class="s">' + t + '</span>';
      else if (r.b && !r.u) t = '<b>' + t + '</b>';
      if (r.u) {
        var l = href(r.u);
        t = '<a href="' + esc(l.h) + '"' + (l.ext ? ' target="_blank" rel="noopener"' : '') + '>' + t + '</a>';
      }
      return t;
    }).join('');
  }
  function plain(runs) { return (runs || []).map(function (r) { return r.t; }).join(''); }

  function renderPage(page, isHome) {
    var html = '';
    (page.intro || []).forEach(function (runs) { html += '<p class="intro">' + runsHtml(runs) + '</p>'; });
    (page.items || []).forEach(function (it) {
      var lines = (it.lines || []).map(function (runs) { return '<p class="l">' + runsHtml(runs) + '</p>'; }).join('');
      var first = (it.title || [])[0];
      if (isHome && first && first.u && it.title.length === 1) {
        // whole menu row is one tap target
        var l = href(first.u);
        html += '<div class="item"><a class="row" href="' + esc(l.h) + '"' + (l.ext ? ' target="_blank" rel="noopener"' : '') +
          '><p class="t">' + esc(first.t) + '</p>' + lines.replace(/<a [^>]*>|<\/a>/g, '') + '</a></div>';
      } else {
        html += '<div class="item"><p class="t">' + runsHtml(it.title) + '</p>' + lines + '</div>';
      }
    });
    return html;
  }

  function route() {
    if (!data) return;
    var m = /^#\/p\/([A-Za-z0-9_-]+)/.exec(location.hash || '');
    var page = m && data.pages[m[1]];
    var home = !page;
    if (home) page = data.menu;
    $('title').textContent = home ? (data.title || CFG.APP_NAME || 'Start Here') : page.title;
    document.title = home ? (data.title || 'Start Here') : page.title + ' · ' + (data.title || 'Start Here');
    $('content').className = home ? 'home' : 'page';
    $('content').innerHTML = renderPage(page, home);
    $('back').hidden = home;
    if (!m || !m.restored) window.scrollTo(0, 0);
  }

  function status() {
    var s = '';
    if (data && data.updated) {
      var d = new Date(data.updated);
      s = 'Updated ' + d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    }
    if (!navigator.onLine) s += (s ? ' · ' : '') + '<span class="off">Offline, showing saved copy</span>';
    $('status').innerHTML = s;
  }

  function use(feed, source) {
    if (!feed || !feed.menu || !feed.pages) return false;
    data = feed; lastSource = source;
    route(); status();
    return true;
  }

  function refresh() {
    if (!CFG.FEED_URL || !navigator.onLine) { status(); return; }
    fetch(CFG.FEED_URL + (CFG.FEED_URL.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (feed) {
        if (feed && feed.menu && feed.pages) {
          var txt = JSON.stringify(feed);
          if (txt !== recall(KEY)) { store(KEY, txt); use(feed, 'live'); } else status();
        }
      })
      .catch(function () { status(); });
  }

  function start() {
    var saved = recall(KEY);
    var ok = false;
    if (saved) { try { ok = use(JSON.parse(saved), 'saved'); } catch (e) {} }
    var p = ok ? Promise.resolve() : fetch('data.json').then(function (r) { return r.json(); }).then(function (f) { use(f, 'snapshot'); });
    p.catch(function () { $('content').innerHTML = '<p class="intro">Open this once with a signal to load the tour details.</p>'; })
      .then(refresh);
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('online', refresh);
  window.addEventListener('offline', status);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });

  // Install hint
  var deferred = null;
  function standalone() { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone; }
  function showInstall(html) {
    if (standalone() || recall('installHidden')) return;
    var box = $('install');
    box.innerHTML = '<button class="x" aria-label="Dismiss">&times;</button>' + html;
    box.hidden = false;
    box.querySelector('.x').onclick = function () { box.hidden = true; store('installHidden', '1'); };
    var b = box.querySelector('.go');
    if (b) b.onclick = function () { if (deferred) { deferred.prompt(); deferred = null; } box.hidden = true; };
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    showInstall('Keep this on your phone, even without a signal.<br><button class="go">Add to Home Screen</button>');
  });
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone()) {
    showInstall('Keep this on your phone, even without a signal: tap <b>Share</b>, then <b>Add to Home Screen</b>.');
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
        document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
      }).catch(function () {});
    });
    // When a new version takes over, reload once so the new design shows.
    var hadController = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (hadController && !reloaded) { reloaded = true; location.reload(); }
    });
  }
  start();
})();
