/* Mzansi Manager storage overflow: browsers cap localStorage at ~5M characters. Long careers (season 40+) with 2-3 slots
   plus the backup copy blow past it and saves silently stopped landing. Big saves that no longer fit are kept in IndexedDB
   instead; localStorage keeps a tiny marker and the game never notices (getItem/setItem behave the same). */
(function () {
  var P = window.Storage && Storage.prototype; if (!P || !window.indexedDB) { window.mmStoreReady = Promise.resolve(); return; }
  var rawGet = P.getItem, rawSet = P.setItem, rawRem = P.removeItem, MARK = 'IDB1:', PFX = 'mzansi_manager_2026', cache = {}, db = null;
  function mine(s, k) { return s === window.localStorage && typeof k === 'string' && k.indexOf(PFX) === 0; }
  function open() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open('mm_store', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
        r.onsuccess = function () { db = r.result; res(db); };
        r.onerror = r.onblocked = function () { res(null); };
      } catch (e) { res(null); }
    });
  }
  function put(k, v) { if (!db) return; try { db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch (e) { } }
  function del(k) { if (!db) return; try { db.transaction('kv', 'readwrite').objectStore('kv').delete(k); } catch (e) { } }
  window.mmStoreReady = Promise.race([
    open().then(function (d) {
      if (!d) return;
      return new Promise(function (res) {
        try {
          var st = d.transaction('kv', 'readonly').objectStore('kv'), rq = st.openCursor();
          rq.onsuccess = function () { var c = rq.result; if (c) { cache[c.key] = c.value; c.continue(); } else res(); };
          rq.onerror = function () { res(); };
        } catch (e) { res(); }
      });
    }),
    new Promise(function (res) { setTimeout(res, 4000); })
  ]);
  P.getItem = function (k) {
    var v = rawGet.call(this, k);
    if (v && mine(this, k) && v.slice(0, 5) === MARK) return cache[k] != null ? cache[k] : null;
    return v;
  };
  P.setItem = function (k, v) {
    if (!mine(this, k)) return rawSet.call(this, k, v);
    var had = rawGet.call(this, k), wasIdb = had && had.slice(0, 5) === MARK;
    try {
      rawSet.call(this, k, v);               /* fits: plain localStorage, nothing changes */
      if (wasIdb) { delete cache[k]; del(k); }
      return;
    } catch (e) {
      if (!db || String(v).length < 50000) throw e;
      /* overflow: keep the real data in IndexedDB, a tiny marker in localStorage */
      cache[k] = v; put(k, v);
      try { rawSet.call(this, k, MARK + Date.now()); } catch (e2) { rawRem.call(this, k); rawSet.call(this, k, MARK + Date.now()); }
    }
  };
  P.removeItem = function (k) {
    if (mine(this, k)) { var had = rawGet.call(this, k); if (had && had.slice(0, 5) === MARK) { delete cache[k]; del(k); } }
    return rawRem.call(this, k);
  };
})();
