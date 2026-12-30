/* 2D / 3D live match choice. Loaded BEFORE live_engine.js so the official 2D engine can be remembered, then live3d.js calls mmLive.ready().
   2D = the official match screen exactly as in game2.js. 3D = live_engine.js + live3d.js. The choice is stored in this browser (mm_live). */
(function () {
  var NAMES = ["removeRotateHint","maybeLandscapeHint","requestLiveWakeLock","releaseLiveWakeLock","setLiveFullscreen","afterLeaguePortion","beginLiveMatch","startLive","startLiveCup","clubInitials","liveFplHTML","renderLive","showLivePlayerCard","showFullTimeCard","liveControls","liveGo","livePause","liveBanner","setTickFilter","initTickFilter","liveStatsStep","liveStatsTick","renderLiveStats","updateLiveScore","pushTick","liveSchedule","pushSetPieceTick","triggerSetPiece","liveTick","skipLive","liveDraw","endLive","refreshLiveMarkers","rerollRemainder","openLiveSubs","halfTime"];
  var ORIG = {}, NEW = {}, cur = '2d', isReady = false;
  NAMES.forEach(function (n) { try { ORIG[n] = window[n]; } catch (e) { } });
  function pref() { try { var v = localStorage.getItem('mm_live'); if (v === '2d' || v === '3d') return v; } catch (e) { } return '2d'; }
  function busy() { try { return typeof liveState !== 'undefined' && !!liveState; } catch (e) { return false; } }
  function install(mode) {
    if (!isReady) return;
    NAMES.forEach(function (n) { var f = mode === '3d' ? NEW[n] : ORIG[n]; if (typeof f === 'function') window[n] = f; });
    /* the matchday page (game2.js) wraps startLive / startLiveCup; the 3D engine must not replace those wrappers */
    ['startLive', 'startLiveCup'].forEach(function (n) { if (KEEP[n]) window[n] = KEEP[n]; });
    cur = mode;
    if (document.body) document.body.classList.toggle('mm3d', mode === '3d');
    var l = document.getElementById('live3dCss'); if (l) l.disabled = mode !== '3d';
  }
  var KEEP = {};
  window.mmLive = {
    mode: function () { return cur; },
    ready: function () {
      NAMES.forEach(function (n) { try { NEW[n] = window[n]; } catch (e) { } });
      /* the engine files redeclared startLive/startLiveCup, which removed game2.js's "How do you want to play?" wrappers: put the originals back */
      ['startLive', 'startLiveCup'].forEach(function (n) { KEEP[n] = WRAP[n]; });
      isReady = true; install(pref()); hook();
    },
    set: function (m) { try { localStorage.setItem('mm_live', m); } catch (e) { } if (!busy()) install(m); }
  };
  /* the wrappers installed by game2.js are captured now, before the engine files replace them */
  var WRAP = {}; ['startLive', 'startLiveCup'].forEach(function (n) { WRAP[n] = window[n]; });
  /* matchday page: make the "Play in 3D" card real, and install the engine that matches the card that was tapped */
  var fwd = false;
  function hook() {
    var mo = new MutationObserver(function () {
      document.querySelectorAll('.mdCard.soon[data-m="3d"]').forEach(function (c) {
        c.classList.remove('soon');
        var sm = c.querySelector('small'); if (sm) sm.textContent = 'Highlights, goals, cards and set pieces on a full 3D pitch. Every player with their real portrait.';
        var so = c.querySelector('.mdSoon'); if (so) { so.className = 'mdGo'; so.textContent = 'Play \u203a'; }
        var ic = c.querySelector('.mdIco svg'); if (ic) { ic.setAttribute('stroke', '#f2b928'); }
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('click', function (e) {
      var c = e.target && e.target.closest ? e.target.closest('.mdCard') : null; if (!c || busy()) return;
      var m = c.dataset.m;
      if (m === '2d') { if (!fwd) window.mmLive.set('2d'); return; }
      if (m === '3d') {
        e.stopImmediatePropagation(); e.preventDefault();
        window.mmLive.set('3d');
        var two = c.parentNode.querySelector('.mdCard[data-m="2d"]'); if (two) { fwd = true; try { two.click(); } finally { fwd = false; } }
      }
    }, true);
  }
})();
