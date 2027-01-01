/* live_engine.js - the advanced 2D live match (movement v2, ball simulation, set pieces) that the 3D view runs on.
   Loaded ONLY when the 3D test switch is on (?3d=1). It replaces the standard live-match functions. */

 function removeRotateHint() { const r = document.getElementById('rotateHint'); if (r) r.remove(); } function maybeLandscapeHint() {   try { if (localStorage.getItem('mm_rotate_hint')) return; } catch (e) { }   if (!window.matchMedia) return;   const mq = window.matchMedia('(max-width: 760px) and (orientation: portrait)');   const app = document.getElementById('app');   if (!mq.matches || !app || document.getElementById('rotateHint')) return;   try { localStorage.setItem('mm_rotate_hint', '1'); } catch (e) { }   const el = document.createElement('div');   el.id = 'rotateHint';   el.innerHTML = '<span>📱 Turn your phone sideways for the best match view</span><button type="button">Got it</button>';   app.appendChild(el);   const close = () => { el.remove(); if (mq.removeEventListener) mq.removeEventListener('change', onChange); };   const onChange = () => { if (!mq.matches) close(); };   if (mq.addEventListener) mq.addEventListener('change', onChange);   el.querySelector('button').onclick = close;   setTimeout(close, 12000); }  async function requestLiveWakeLock() {   try {     if ('wakeLock' in navigator) liveWakeLock = await navigator.wakeLock.request('screen');   } catch (e) { liveWakeLock = null; } } function releaseLiveWakeLock() {   if (liveWakeLock) { try { liveWakeLock.release(); } catch (e) { } liveWakeLock = null; } } document.addEventListener('visibilitychange', () => {   if (!(window.mmLive && window.mmLive.mode() === '3d')) return;   if (document.visibilityState === 'hidden' && liveState && liveState.started && !liveState.paused && !liveState.ft) livePause();   if (document.visibilityState === 'visible' && liveState) requestLiveWakeLock(); }); function setLiveFullscreen(on) {   const a = document.getElementById('app');   if (!a) return;   a.classList.toggle('live-full', !!on);   if (on) {     a.style.position = 'fixed';     a.style.inset = '0';     a.style.display = 'flex';     a.style.flexDirection = 'column';     a.style.overflow = 'hidden';     a.style.zIndex = '500';     requestLiveWakeLock();   } else {     a.style.position = '';     a.style.inset = '';     a.style.display = 'block';     a.style.flexDirection = '';     a.style.overflow = '';     a.style.zIndex = '';     releaseLiveWakeLock();     removeRotateHint();   } }

function afterLeaguePortion(res) {
  afterRound(); showMatchdayModal(res);
}
function beginLiveMatch(ctx, m, kind, tier) {
  G.liveView = '3d';   /* 3D-only: the 2D view is not offered in this build */
  if (tab !== 'match') { tab = 'match'; document.querySelectorAll('.view').forEach(v => v.classList.remove('on')); const av = $('#v-match'); if (av) av.classList.add('on'); }
  playSound('whistle');
  try { musicFade(0.05 * musicVol, 1500); } catch (x) { if (bgMusic) bgMusic.volume = 0.05; }
  const mySide = m.h === G.myTeam ? 'h' : 'a';
  const oppPool = MANAGER_AVATARS.filter(a => a !== G.manager.avatar);
  const oppAvatar = oppPool[Math.floor(rnd() * oppPool.length)] || MANAGER_AVATARS[0];
  liveState = {
    ctx, m, tier, mySide, kind, minute: 0, half: 1,
    speed: 1, paused: false, started: false, ft: false,
    timer: null, raf: null,
    ballX: 50, ballY: 75, ball: { tx: 50, ty: 75 },
    pos: {}, flash: null, oppAvatar
  };
  ctx.evAll = [];
  runPeriod(G, ctx, 1, 45);
  liveState.firstHalf = ctx.ev.slice();
  renderLive();
  requestAnimationFrame(liveDraw);
  startCrowd();
}
function startLive() {
  const t = me(), tier = t.tier;
  const idx = myMatchIndex(G, G.round);
  if (idx < 0) {
    const cup = myCupTieThisRound(G);
    if (G.liveMode && cup) { const res = playRound(G, true); afterLeaguePortion(res); return; }
    simRounds(1); return;
  }
  const m = G.fixtures[tier][G.round][idx];
  const ctx = createMatch(G, m.h, m.a, false);
  beginLiveMatch(ctx, m, 'league', tier);
}
function startLiveCup() {
  const m = G.cup.mine;
  if (!m) return;
  const ctx = createMatch(G, m.h, m.a, true);
  beginLiveMatch(ctx, m, 'cup', null);
}

function clubInitials(n) {   return ((n || '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 3)) || '??'; } function liveFplHTML(p, i, slots, teamObj, prefix, away) {
  const coords = FORM_COORDS[teamObj.formation] || FORM_COORDS['4-4-2'];
  const [cx, cy] = coords[i];
  const advX = cy * 0.48;
  const left = away ? (100 - advX) : advX;
  const top = away ? (100 - cx) : cx;
  return `<button class="fpl live" id="lv-${prefix}${i}" data-lpid="${p.id}" style="left:${left}%;top:${top}%">
    <div class="prow3"><div class="pface">${faceSVG(p, 18, teamObj.c1)}${teamObj.captainId === p.id ? '<span class="cband">C</span>' : ''}</div></div>
    <span class="fnm2">${esc(p.last || p.name)}</span></button>`;
}
function renderLive() {
  const ls = liveState, ctx = ls.ctx;
  const H = G.teams[ctx.h], A = G.teams[ctx.a];
  const v = $('#v-match'); v.classList.add('mmx');
  setLiveFullscreen(true);
  const homeCards = ctx.xiH.map((p, i) => liveFplHTML(p, i, ctx.slotsH, H, 'h', false)).join('');
  const awayCards = ctx.xiA.map((p, i) => liveFplHTML(p, i, ctx.slotsA, A, 'a', true)).join('');
  const homeMgr = ls.mySide === 'h' ? { av: G.manager.avatar, nm: G.manager.name } : { av: ls.oppAvatar, nm: clubInitials(H.n) + ' Manager' };
  const awayMgr = ls.mySide === 'a' ? { av: G.manager.avatar, nm: G.manager.name } : { av: ls.oppAvatar, nm: clubInitials(A.n) + ' Manager' };
  v.innerHTML = `<div class="livewrap">
    <div class="livemain">
      <div class="livebar">
        <div class="nm">${crestHTML(H, 28)} <span class="tn">${esc(H.n)}</span></div>
        <div class="sc"><span id="liveScore">0–0</span><span class="clock" id="liveClock">Kick-off</span></div>
        <div class="nm a"><span class="tn">${esc(A.n)}</span> ${crestHTML(A, 28)}</div>
      </div>
      <div class="liveMgrBar">
        <div class="liveMgr liveMgr-h">${avatarSVG(homeMgr.av, 22)}<span>${esc(homeMgr.nm)}</span></div>
        <div class="liveMgr liveMgr-a">${avatarSVG(awayMgr.av, 22)}<span>${esc(awayMgr.nm)}</span></div>
      </div>
      <div class="livedual"><div class="live3dwrap" id="live3dWrap"><canvas id="live3dCv"></canvas>${live3dControlsHTML()}</div><div class="livepitch" id="livePitch" aria-label="Live match view"><i class="hl"></i><i class="cc"></i><i class="bx1"></i><i class="bx2"></i><div class="ball" id="liveBall">⚽</div>${homeCards}${awayCards}</div></div>
      <div id="liveBanner"></div>
      <div class="chipbar" id="liveCtl"></div>
      <div id="liveSpot"></div>
      <div id="livePcard"></div>
    </div>
    <div class="liveside">
      <div class="livesideHead"><span>Commentary</span><span class="kbhint">Space pause · B subs · S skip</span></div>       <div class="liveStats" id="liveStats"></div>       <div class="tickFilter" id="tickFilter"><button type="button" data-tf="all">All</button><button type="button" data-tf="key">Key moments</button><button type="button" data-tf="goals">Goals</button></div>
      <div class="liveticker" id="liveTicker"><div class="hint" style="padding:8px 12px">Kick-off is moments away.</div></div>
    </div>
  </div>`;
  $('#actions').innerHTML = '';
  liveControls();
  updateLiveScore();
  renderLiveStats();
  initTickFilter();
  const pitchClick = $('#livePitch');
  if (pitchClick) pitchClick.onclick = e => {
    const b = e.target.closest('.fpl.live'); if (!b) return;
    const m = /^lv-([ha])(\d+)$/.exec(b.id); if (m) showLivePlayerCard(m[1], +m[2]);
  };
  live3dBind();   maybeLandscapeHint();
}
function showLivePlayerCard(side, i) {
  const ls = liveState, box = $('#livePcard'); if (!ls || !box) return;
  const xi = side === 'h' ? ls.ctx.xiH : ls.ctx.xiA;
  const slots = side === 'h' ? ls.ctx.slotsH : ls.ctx.slotsA;
  const p = xi[i]; if (!p) return;
  const teamId = side === 'h' ? ls.ctx.h : ls.ctx.a, T = G.teams[teamId];
  const evs = ls.ctx.ev.filter(e => e.min <= ls.minute && e.side === side);
  const goals = evs.filter(e => e.type === 'goal' && e.scorer === p.id).length;
  const assists = evs.filter(e => e.type === 'goal' && e.assist === p.id).length;
  const yel = evs.filter(e => e.type === 'card' && e.card === 'yellow' && e.scorer === p.id).length;
  const red = evs.filter(e => e.type === 'card' && e.card === 'red' && e.scorer === p.id).length;
  const bits = [];
  if (goals) bits.push('⚽ ' + goals);
  if (assists) bits.push('🅰️ ' + assists);
  if (yel) bits.push('🟨 ' + yel);
  if (red) bits.push('🟥');
  box.innerHTML = `<div class="livepcard">${faceSVG(p, 46, T.c1)}<div><b>${esc(p.name)}</b><span class="hint">${esc(slots[i] || p.pos)} · ${p.rating}</span><span class="hint">${esc(T.s)}</span><span class="hint">${bits.length ? bits.join(' ') : 'Quiet so far'}</span></div></div>`;
  clearTimeout(ls.pcardT);
  ls.pcardT = setTimeout(() => { const b = $('#livePcard'); if (b) b.innerHTML = ''; }, 4500);
}
function showFullTimeCard() {   const pitch = $('#livePitch'); if (!pitch || $('#liveFT')) return;   const ls = liveState, H = G.teams[ls.ctx.h], A = G.teams[ls.ctx.a];   const sc = $('#liveScore');   const el = document.createElement('div');   el.id = 'liveFT';   el.innerHTML = `<small>FULL TIME</small><b>${esc(H.s)} ${esc(sc ? sc.textContent : '')} ${esc(A.s)}</b>`;   pitch.appendChild(el); } function liveControls() {
  const ls = liveState, c = $('#liveCtl'); if (!c) return;
  let h = '';
  if (ls.ft) h = (ls.pso && !ls.pso.done) ? `<button class="chip" disabled>Penalty shootout…</button>` : `<button class="chip" id="liveDone">Full time — see the report</button>`;
  else if (!ls.started) h = `<button class="chip" id="liveGo">Kick off</button>`;
  else h = `<button class="chip" id="livePause" aria-pressed="${!!ls.paused}">${ls.paused ? 'Resume' : 'Pause'}</button><button class="chip" id="liveSkip">Show results</button>`;
  if (!ls.ft) {
    if (l3on()) ls.speed = 1;
    h += (l3on() ? [] : [1, 2, 4, 8]).map(s => `<button class="chip" data-sp="${s}" aria-pressed="${ls.speed === s}">${s}x</button>`).join('');
    if (ls.started) { const su = ls.mySide === 'h' ? ls.ctx.subsH : ls.ctx.subsA; h += `<button class="chip" id="liveSubs"${su >= 5 ? ' disabled' : ''}>Subs (${Math.max(0, 5 - su)})</button>`; }     if (ls.started) { const mt = (ls.ctx.ment && ls.ctx.ment[ls.mySide]) || 0; h += `<button class="chip" id="liveMent">${mt > 0 ? 'Attacking' : mt < 0 ? 'Defensive' : 'Balanced'}</button>`; }    
  }
  c.innerHTML = h;
  const pitchEl = $('#livePitch'); if (pitchEl) pitchEl.classList.toggle('paused', !!ls.paused && !ls.ft);
  const go = $('#liveGo'); if (go) go.onclick = liveGo;
  const pa = $('#livePause'); if (pa) pa.onclick = livePause;
  const done = $('#liveDone');   if (done) {     showFullTimeCard();     done.onclick = () => {       if (ls.leaving) return; ls.leaving = true;       const app = document.getElementById('app');       if (!app) { endLive(); return; }       app.style.transition = 'opacity .35s ease'; app.style.opacity = '0';       setTimeout(() => {         try { endLive(); } catch (err) { try { console.error('endLive', err); liveState = null; tab = 'match'; render(); } catch (e2) { } }         app.style.opacity = '';         setTimeout(() => { app.style.transition = ''; }, 400);       }, 350);     };   }
  c.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { ls.speed = +b.dataset.sp; liveControls(); if (ls.timer) liveSchedule(); });
  const sk = $('#liveSkip'); if (sk) sk.onclick = skipLive;   live3dRefreshCtl();   const sb = $('#liveSubs'); if (sb) sb.onclick = openLiveSubs;   const mb = $('#liveMent'); if (mb) mb.onclick = () => { const L = liveState; if (!L || L.ft || L.minute >= (L.half === 1 ? 45 : 92)) return; L.ctx.ment = L.ctx.ment || { h: 0, a: 0 }; const cur = L.ctx.ment[L.mySide] || 0; L.ctx.ment[L.mySide] = cur === 0 ? 1 : cur === 1 ? -1 : 0; rerollRemainder(L); liveControls(); toast('Style: ' + (L.ctx.ment[L.mySide] > 0 ? 'Attacking' : L.ctx.ment[L.mySide] < 0 ? 'Defensive' : 'Balanced')); };
}

function liveGo() {
  const ls = liveState;
  if (!ls || (ls.started && ls.timer)) return;
  /* pressed Play at half-time from the pitch screen: start the SECOND half, never replay the first */
  if (ls.half === 1 && ls.minute >= 45 && !ls.started && !ls.ft) { try { closeModal(); } catch (e) { } ls.half = 2; ls.minute = 45; aiSubs(G, ls.ctx); runPeriod(G, ls.ctx, 46, 92); try { refreshLiveMarkers(); } catch (e) { } }
  ls.started = true; ls.paused = false; ls.startedAt = performance.now();
  liveBanner('');
  liveControls();
  liveSchedule();
}

function livePause() {
  const ls = liveState;
  if (!ls) return;
  if (!ls.paused && ls.startedAt && performance.now() - ls.startedAt < 600) return;
  ls.paused = !ls.paused;
  if (ls.paused) { clearTimeout(ls.timer); ls.timer = null; } else liveSchedule();
  liveControls();
}

function liveBanner(txt) {
  const b = $('#liveBanner'); if (b) b.innerHTML = txt ? `<div class="banner">${txt}</div>` : '';
}

/* live match stats: generated for display from team strength, consistent with the score (does not affect results) */ function setTickFilter(mode) {
  if (mode !== 'key' && mode !== 'goals') mode = 'all';
  try { localStorage.setItem('mm_tickfilter', mode); } catch (e) { }
  const t = $('#liveTicker'); if (t) { t.classList.remove('f-key', 'f-goals'); if (mode !== 'all') t.classList.add('f-' + mode); }
  document.querySelectorAll('#tickFilter [data-tf]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tf === mode)));
}
function initTickFilter() {
  let mode = 'all';
  try { mode = localStorage.getItem('mm_tickfilter') || 'all'; } catch (e) { }
  document.querySelectorAll('#tickFilter [data-tf]').forEach(b => b.onclick = () => setTickFilter(b.dataset.tf));
  setTickFilter(mode);
}
function liveStatsStep(ls) {   const s = ls.st, c = ls.ctx;   const hS = c.sh.att + c.sh.def, aS = c.sa.att + c.sa.def;   const target = clamp(50 + (hS - aS) * 0.55, 32, 68);   s.pH = clamp(s.pH + (target - s.pH) * 0.06 + (Math.random() - 0.5) * 1.6, 25, 75);   s.pSum += s.pH; s.pn++;   [['h', c.sh, c.sa, s.pH], ['a', c.sa, c.sh, 100 - s.pH]].forEach(([side, me, op, poss], k) => {     const f = clamp(Math.pow(me.att / Math.max(1, op.def), 2), 0.65, 1.3);     if (Math.random() < 0.13 * f * Math.pow(poss / 50, 0.8)) { s.sh[k]++; if (Math.random() < 0.36) s.sot[k]++; }   }); } function liveStatsTick(ls) {   ls.st = ls.st || { pH: 50, pSum: 0, pn: 0, sh: [0, 0], sot: [0, 0], at: 0 };   while (ls.st.at < ls.minute) { ls.st.at++; liveStatsStep(ls); }   ls.ctx.ev.forEach(e => {     if (e.type === 'goal' && e._shown && !e._statd) { e._statd = true; const k = e.side === 'h' ? 0 : 1; ls.st.sh[k]++; ls.st.sot[k]++; }   });   renderLiveStats(); } function renderLiveStats() {   const ls = liveState, box = $('#liveStats'); if (!ls || !box) return;   const s = ls.st || { pSum: 0, pn: 0, sh: [0, 0], sot: [0, 0] };   const ph = s.pn ? Math.round(s.pSum / s.pn) : 50, pa = 100 - ph;   box.innerHTML = `<div class="lsrow"><b>${ph}%</b><span>Possession</span><b>${pa}%</b></div>     <div class="lsbar"><i style="width:${ph}%"></i></div>     <div class="lsrow"><b>${s.sh[0]}</b><span>Shots</span><b>${s.sh[1]}</b></div>     <div class="lsrow"><b>${s.sot[0]}</b><span>On target</span><b>${s.sot[1]}</b></div>${(l3on() && typeof l3sideInfo === 'function') ? l3sideInfo(ls) : ''}`; } function updateLiveScore() {
  const ls = liveState;
  const goals = ls.ctx.ev.filter(e => e.type === 'goal' && e.min <= ls.minute);
  const hg = goals.filter(e => e.side === 'h').length, ag = goals.filter(e => e.side === 'a').length;
  const sc = $('#liveScore'); if (sc) sc.textContent = `${hg}–${ag}`;
  const ck = $('#liveClock');
  if (ck) ck.className = 'clock ' + (ls.ft ? 'ft' : !ls.started ? 'ko' : ls.paused ? 'pz' : 'lv');   if (ck) ck.textContent = ls.ft ? 'Full time' : !ls.started ? (ls.minute > 0 ? 'Half-time' : 'Kick-off') : (ls.half === 1 && ls.minute > 45 ? '45+' + (ls.minute - 45) : ls.minute > 90 ? '90+' + (ls.minute - 90) : ls.minute) + "'";
}

function liveFlash(e) {
  const ls = liveState; if (!ls || !G.teams[e.team]) return;
  const team = G.teams[e.team]; let title, sub, col;
  if (e.type === 'sub' && ls.bs) return; /* 3D shows its own substitution scene */
  if (e.type === 'card') { title = e.card === 'red' ? (e.secondYellow ? 'SECOND YELLOW' : 'RED CARD') : 'YELLOW CARD'; col = e.card === 'red' ? '#e5484d' : '#f5c518'; sub = e.sName + ' · ' + team.s; }
  else if (e.type === 'injury') { title = 'INJURY'; col = '#4cc9f0'; sub = e.sName + ' · ' + team.s; }
  else { title = 'SUBSTITUTION'; col = '#7bd88f'; sub = e.sName + (e.outName ? ' on for ' + e.outName : ' on') + ' · ' + team.s; }
  const cnt = ls.ctx.ev.filter(x => x.type === 'card' && x.scorer === e.scorer && (x._shown || x === e)).length;   const l1 = e.type === 'card' ? title + ' · ' + e.min + "'" : e.type === 'injury' ? 'INJURED · ' + e.min + "'" : 'SUBSTITUTION · ' + e.min + "'";   const l2 = e.type === 'card' ? 'Cards this match: ' + cnt : e.type === 'injury' ? 'Needs treatment' : (e.outName ? 'On for ' + e.outName : 'Comes on');   ls.flash = { t0: performance.now(), title, sub, col, pid: e.scorer, side: e.side, l1, l2 };
}
function pushTick(e) {
  if (e.type !== 'goal') liveFlash(e);
  if (e.type === 'goal') playSound('goal');
  else if (e.type === 'card') playSound('card');
  const t = $('#liveTicker'); if (!t) return;
 const icon = e.type === 'goal' ? '⚽' : e.type === 'card' ? (e.card === 'red' ? '🟥' : '🟨') : e.type === 'injury' ? '＋' : '⇄';
  const team = G.teams[e.team];
  let txt;
  if (e.type === 'goal') txt = `<b>${esc(e.sName)}</b> scores ${e.penalty ? 'from the penalty spot' : 'for ' + esc(team.s)}${e.aName && !e.penalty ? `, set up by ${esc(e.aName)}` : ''}`;
  else if (e.type === 'card') txt = e.card === 'red' ? `<b>${esc(e.sName)}</b> (${esc(team.s)}) is sent off${e.secondYellow ? ' — second yellow!' : '!'}` : `${esc(e.sName)} (${esc(team.s)}) is booked`;
  else if (e.type === 'injury') txt = `${esc(e.sName)} (${esc(team.s)}) goes down injured`;
  else txt = `${esc(team.s)} bring on ${esc(e.sName)}${e.outName ? ' for ' + esc(e.outName) : ''}`;
  const row = el('div', 'tick' + (e.type === 'goal' ? ' goal' : ''), `<span class="m">${e.min}'</span><span>${icon}</span><span>${txt}</span>`);
  t.insertBefore(row, t.firstChild);
}

function stopExtra(ls) {   const base = ls.half === 1 ? 45 : 92;   if (ls.minute < base) return 0;   if (ls.stopAdd == null || ls.stopHalf !== ls.half) {     const lo = ls.half === 1 ? 0 : 46, hi = ls.half === 1 ? 45 : 92;     const n = ls.ctx.ev.filter(e => e.min >= lo && e.min <= hi && e.type !== 'goal').length;     ls.stopAdd = Math.max(ls.half === 1 ? 1 : 0, Math.min(ls.half === 1 ? 4 : 3, Math.round(n * 0.6)));     ls.stopHalf = ls.half;   }   return ls.stopAdd; } /* ---- HIGHLIGHTS: quiet spells are skipped quickly and only the key moments are shown (goals, cards, injuries, free kicks, penalties, corners) ---- */
const HL_MODE = true;
function hlNextKey(ls) {
  let nk = 1e9;
  ls.ctx.ev.forEach(e => { if (!e._shown && (e.type === 'goal' || e.type === 'card' || e.type === 'inj' || e.type === 'injury') && e.min < nk) nk = e.min; });
  return nk;
}
function hlSpKey(sp, now) { return !!(sp && now < sp.until + 600 && sp.type !== 'throwin' && sp.type !== 'kickoff' && sp.type !== 'corner'); }
const L3_DUMMY_EL = { style: {} };
function l3on() { try { return !!(window.mmLive && mmLive.mode && mmLive.mode() === '3d'); } catch (x) { return false; } }
function hlQuiet(ls, now) {
  if (l3on()) return false;
  if (!HL_MODE || !ls || !ls.started || ls.ft || ls.paused || ls.replay) return false;
  if (hlSpKey(ls.sp, now)) return false;
  if (ls.subScenes && ls.subScenes.some(z => !z.done)) return false;
  if (ls.flash && now - ls.flash.t0 < 6000) return false;
  if (ls.goalAt && now - ls.goalAt < 9000) return false;
  if (ls.saveAt && now - ls.saveAt < 2500) return false;
  return hlNextKey(ls) > ls.minute + 2;
}
function hlDelay(ls) {
  const base = (l3on() ? 3000 : 6520) / ls.speed, now = performance.now();
  if (!HL_MODE || !ls.started) return base;
  if (hlSpKey(ls.sp, now)) return Math.max(base, ls.sp.until + 900 - now);
  return hlQuiet(ls, now) ? Math.min(base, 220 / Math.sqrt(ls.speed)) : base;
}
function liveSchedule() {
  const ls = liveState;
  clearTimeout(ls.timer);
  ls.timer = setTimeout(liveTick, hlDelay(ls));
}

function pushSetPieceTick(label) {
  const t = $('#liveTicker'); if (!t) return;
  const row = el('div', 'tick' + (/^PENALTY/.test(label) ? '' : ' sp'), `<span class="m">${liveState.minute}'</span><span>⚑</span><span>${esc(label)}</span>`);
  t.insertBefore(row, t.firstChild);
}
function pushFoulTick(foulerName, victimName, min) {
  const t = $('#liveTicker'); if (!t) return;
  const row = el('div', 'tick sp', `<span class="m">${min}'</span><span>🟨</span><span>Foul by <b>${esc(foulerName)}</b> on ${esc(victimName)}</span>`);
  t.insertBefore(row, t.firstChild);
}
function pushFoulTick(foulerName, victimName, min) {
  const t = $('#liveTicker'); if (!t) return;
  const row = el('div', 'tick sp', `<span class="m">${min}'</span><span>🟨</span><span>Foul by <b>${esc(foulerName)}</b> on ${esc(victimName)}</span>`);
  t.insertBefore(row, t.firstChild);
}
function triggerSetPiece(ls, type, forceSide, at, foulerName, victimName) {
  if (type === 'throwin') { const hf = ls.half || 1, cap = (ls._tiCap = ls._tiCap || {}), cnt = (ls._tiN = ls._tiN || {}); if (cap[hf] == null) cap[hf] = 2 + Math.floor(Math.random() * 2); if ((cnt[hf] || 0) >= cap[hf]) return; cnt[hf] = (cnt[hf] || 0) + 1; }
  const side = forceSide || (Math.random() < 0.5 ? 'h' : 'a');
  if (!(ls._spLabel && /^Offside/.test(ls._spLabel))) { ls.spCnt = ls.spCnt || {}; ls.spCnt[side + type] = (ls.spCnt[side + type] || 0) + 1; }
  const name = side === 'h' ? G.teams[ls.ctx.h].s : G.teams[ls.ctx.a].s;
  let label, by, bx, hold = 2000, miss = null, gEv = null;
if (foulerName && victimName && (type === 'freekick' || type === 'penalty')) {
    pushFoulTick(foulerName, victimName, ls.minute);
  }
  if (type === 'corner') {
    label = `Corner to ${name}`;
    by = side === 'h' ? 1 : 149; bx = at ? (at.z < 34 ? 1 : 99) : (Math.random() < 0.5 ? 1 : 99);
  } else if (type === 'throwin') {
    label = `Throw-in, ${name}`;
    by = at ? l3cl((1 - at.x / 105) * 150, 4, 146) : 15 + Math.random() * 120; bx = at ? (at.z < 34 ? 0.5 : 99.5) : (Math.random() < 0.5 ? 0.5 : 99.5);
    hold = 1300;
  } else if (type === 'freekick') {
    label = `Free kick to ${name}`;
    by = at ? l3cl((1 - at.x / 105) * 150, 4, 146) : (side === 'h' ? 26 + Math.random() * 40 : 84 + Math.random() * 40);
    bx = at ? l3cl(at.z / 68 * 100, 6, 94) : 14 + Math.random() * 72;
  } else {
    const goalEv = ls._penEv || ls.ctx.ev.find(e => e.type === 'goal' && e.side === side && !e._shown && !e._arm && e.min >= ls.minute && e.min <= ls.minute + 2); ls._penEv = null;
    if (goalEv) { goalEv.penalty = true; gEv = goalEv; }
    label = `PENALTY to ${name}!`;
    by = side === 'h' ? 15.75 : 134.25; bx = 50;
    hold = goalEv ? 1200 : 2800;
    if (!goalEv) {
      miss = Math.random() < 0.5 ? 'wide' : 'saved';
    }
  }
  if (ls._spLabel) { label = ls._spLabel; ls._spLabel = null; }
  ls.ball.ty = by; ls.ball.tx = bx; ls.ballY = by; ls.ballX = bx;
  hold = (hold + 1400) / Math.sqrt(ls.speed || 1);   ls.ballHoldUntil = performance.now() + hold;   ls.sp = { type, side, left: (1 - by / 150) * 100, top: bx, until: performance.now() + hold, miss, gEv };
  liveBanner(label);
  pushSetPieceTick(label);
  try { if (typeof l3say === 'function') { const T3 = { freekick: 'FREE KICK', throwin: 'THROW-IN', corner: 'CORNER', penalty: 'PENALTY' }; let ti = T3[type] || 'SET PIECE', kd = type === 'throwin' ? 'throw' : type === 'corner' ? 'corner' : 'ref'; if (/^Offside/.test(label)) { ti = 'OFFSIDE'; kd = 'offside'; } l3say(ls, ti, label.replace(/^Offside \u00b7 /, ''), type === 'penalty' ? '#e5322d' : '#4cc9f0', kd); } } catch (x) { }
  clearTimeout(ls.flashT);
  ls.flashT = setTimeout(() => { if (liveState === ls && !ls.paused) liveBanner(''); }, hold);
}
/* ---- cards: the foul is played first, then the referee runs over and shows the card ---- */
function deliverCard(ls, e) {
  if (e._shown) return;
  if (e.card !== 'red') {
    const priorYellow = ls.ctx.ev.some(k => k !== e && k._shown && k.type === 'card' && k.card === 'yellow' && k.scorer === e.scorer);
    const priorRed = ls.ctx.ev.some(k => k !== e && k._shown && k.type === 'card' && k.card === 'red' && k.scorer === e.scorer);
    if (priorRed) { e._shown = true; return; }
    if (priorYellow) { e.card = 'red'; e.secondYellow = true; }
  }
  e._shown = true; pushTick(e);
  try { evSound('card'); } catch (x) { }
  liveBanner((e.card === 'red' ? '🟥 ' : '🟨 ') + e.sName + (e.card === 'red' ? ' sent off' : ' booked'));
  clearTimeout(ls.flashT);
  ls.flashT = setTimeout(() => { if (liveState === ls && !ls.paused) liveBanner(''); }, 2200);
}
function stageFoulForCard(ls, e) {
  const bs = ls.bs; if (!bs) return false;
  const xi = e.side === 'h' ? ls.ctx.xiH : ls.ctx.xiA;
  let fi = xi.findIndex(p => p.id === e.scorer); if (fi < 1) return false;
  const o = e.side === 'h' ? 'a' : 'h';
  /* the fouled player is the ball carrier if he plays for the other side, otherwise the opponent nearest the ball */
  let vk = bs.holder && bs.holder[0] === o && bs.holder[1] !== '0' ? bs.holder : null, vd = 1e9;
  if (!vk) for (let k = 1; k < 11; k++) { const vq = bsP(ls, o + k); if (!vq || bsOff(ls, o + k)) continue; const d = Math.hypot(vq.x - bs.x, vq.z - bs.z); if (d < vd) { vd = d; vk = o + k; } }
  if (!vk) return false;
  const V = bsP(ls, vk); if (!V) return false;
  /* the offender is the booked player if he is close, otherwise the nearest team-mate takes the blame */
  let fk = e.side + fi, F0 = bsP(ls, fk);
  if (!F0 || bsOff(ls, fk) || Math.hypot(F0.x - V.x, F0.z - V.z) > 14) {
    let best = null, bd = 1e9; for (let k = 1; k < 11; k++) { const q = bsP(ls, e.side + k); if (!q || bsOff(ls, e.side + k)) continue; const d = Math.hypot(q.x - V.x, q.z - V.z); if (d < bd) { bd = d; best = k; } }
    if (best != null && bd < 14 && xi[best]) { fi = best; fk = e.side + fi; e.scorer = xi[best].id; e.sName = xi[best].name; } else if (!F0) return false;
  }
  const fq = ls.pos[fk]; if (!fq) return false;
  const F = bsP(ls, fk), dd = Math.hypot(F.x - V.x, F.z - V.z);
  if (dd > 1.6) { fq.x = (V.x + (e.side === 'h' ? -0.9 : 0.9)) / 1.05; fq.y = V.z / 0.68; if (ls.mv && ls.mv[fk]) { ls.mv[fk].vx = 0; ls.mv[fk].vz = 0; } }
  const sc = Math.sqrt(ls.speed || 1), now = performance.now();
  if (!l3foul(ls, fk, vk, { slide: true, nocard: true })) return false;
  ls.cardShow = { key: fk, card: e.card === 'red' || xi.length && ls.ctx.ev.some(k => k !== e && k._shown && k.type === 'card' && k.card === 'yellow' && k.scorer === e.scorer) ? 'red' : 'yellow', at: now + 1700 / sc, until: now + 4600 / sc };
  setTimeout(() => { if (liveState === ls && !e._shown) deliverCard(ls, e); }, 2000 / sc);
  return true;
}
/* last resort when a scripted goal cannot be built up in time: the scorer is put on the ball in the box so the goal is still seen */
function bsInstantGoal(ls) {
  const bs = ls.bs, sc = bs && bs.script; if (!sc) return;
  const dir = sc.side === 'h' ? 1 : -1, gx = sc.side === 'h' ? 105 : 0;
  bs.holder = null; bs.mode = 'net'; bs.x = gx + dir * 1.1; bs.z = 34; bs.h = 0.35; bs.side = sc.side; bs.rcv = null;
  ls.goalAt = performance.now(); ls.goalSide = sc.side; sc.done = true; if (sc.e) sc.e._netted = true;
}
function bsForceGoal(ls) {
  const bs = ls.bs, sc = bs && bs.script; if (!sc) return;
  const dir = sc.side === 'h' ? 1 : -1, gx = sc.side === 'h' ? 105 : 0, key = sc.sk, q = ls.pos[key]; if (!q) return;
  const tx = gx - dir * 16;
  q.x = tx / 1.05; q.y = 34 / 0.68; if (ls.mv && ls.mv[key]) { ls.mv[key].vx = 0; ls.mv[key].vz = 0; }
  bs.holder = key; bs.side = sc.side; bs.mode = 'carry'; bs.x = tx; bs.z = 34; bs.cdest = null; bs.cdir = [dir, 0]; bs.act = bs.simT + 0.5; bs.rcv = null;
}
function liveTick() {
  const ls = liveState;
  if (!ls || ls.paused) return;
  if (ls.replay || ls.subFreeze || ls.redFreeze) { ls.timer = setTimeout(liveTick, 120); return; }
  if (l3on() && typeof l3gkCheck === 'function') { let gk = false; try { gk = l3gkCheck(ls); } catch (x) { console.error(x); } if (gk) return; }
  if (ls.bs && ls.bs.script && !ls.bs.script.done && ls.bs.script.go !== false && (!l3on() || ls.bs.script.e.min < ls.minute)) {
    const now0 = performance.now();
    if (ls.bs.simT < ls.bs.script.dl) { ls.timer = setTimeout(liveTick, 100); return; }
    if (!ls.bs.forcedShot) {
      ls.bs.forcedShot = true;
      if (ls.bs.holder && ls.bs.holder[0] === ls.bs.script.side) { bsShot(ls, true); ls.bs.script.graceUntil = ls.bs.simT + 2.5; }
      else if ((ls.bs.script.retries || 0) < 2) {
        ls.bs.script.retries = (ls.bs.script.retries || 0) + 1;
        bsTurnover(ls, ls.bs.script.side);
        ls.bs.forcedShot = false;
        ls.bs.script.dl = ls.bs.simT + 4;
      }
      else if ((ls.bs.script.forced2 || 0) < 3) {
        ls.bs.script.forced2 = (ls.bs.script.forced2 || 0) + 1;
        try { bsForceGoal(ls); } catch (x) { }
        ls.bs.forcedShot = false;
        ls.bs.script.dl = ls.bs.simT + 3;
      }
      else { try { bsInstantGoal(ls); } catch (x) { } }
      ls.timer = setTimeout(liveTick, 100);
      return;
    }
    if (ls.bs.script.graceUntil && ls.bs.simT < ls.bs.script.graceUntil) { ls.timer = setTimeout(liveTick, 100); return; }
    if (ls.bs.script.graceUntil && !ls.bs.script.done && ls.bs.simT < ls.bs.script.graceUntil + 6.5) { ls.timer = setTimeout(liveTick, 100); return; }
  }
  try {
    if (l3on() && ls.bs && ls.started && ls.minute + 1 >= (ls.half === 1 ? 45 : 92) + stopExtra(ls) && (ls._endWait || 0) < 100 && typeof l3endOK === 'function' && !l3endOK(ls)) { ls._endWait = (ls._endWait || 0) + 1; ls.timer = setTimeout(liveTick, 250); return; }
    ls._endWait = 0;
    ls.minute++;
    try { crowdMood(); } catch (x) { }
    if (!ls.bs && (!ls.ballHoldUntil || performance.now() > ls.ballHoldUntil)) {
      const s = ls.ctx.sh.att - ls.ctx.sa.att;
      const bias = clamp(s * 0.4, -5, 5);
      ls.ball.ty = clamp(ls.ballY - bias + (Math.random() - 0.5) * 70, 6, 144);
      ls.ball.tx = clamp(ls.ballX + (Math.random() - 0.5) * 46, 8, 92);
      const roll = Math.random();
      if (roll < 0.03) triggerSetPiece(ls, 'corner');
      else if (roll < 0.07) triggerSetPiece(ls, 'throwin');
      else if (roll < 0.10) triggerSetPiece(ls, 'freekick');
      else if (roll < 0.103) triggerSetPiece(ls, 'penalty');
    }
    ls.ctx.ev.forEach(e => {
      if (!e._shown && e.min <= ls.minute) {
        if (e.type !== 'goal' && ls.sp && (ls.sp.type === 'goal' || ls.sp.type === 'kickoff') && performance.now() < ls.sp.until + 900) return; /* nothing else happens until the kick-off has been taken */
        if (e.type === 'goal' && ls.bs && ls.started && l3on() && !e._netted) { if (ls.minute >= e.min + 4) e._netted = true; else return; } /* 3D: the score only changes once the ball is in the net */
        if (e.type === 'card') {
          if (e._staged) return;
          const lateHalf = ls.minute >= (ls.half === 1 ? 44 : 91);
          if (ls.bs && ls.started && !lateHalf && ((ls.bs.script && !ls.bs.script.done) || (typeof bsGoalSoon === 'function' && (bsGoalSoon(ls, 'h') || bsGoalSoon(ls, 'a'))))) return;
          if (ls.bs && ls.started && !ls.ft) { let ok = false; try { ok = stageFoulForCard(ls, e); } catch (x) { ok = false; } if (ok) { e._staged = true; return; } }
          deliverCard(ls, e); return;
        }
        if (e.type === 'goal' && e.penalty && !e._penTaken) e.penalty = false; /* only a penalty that was really taken is called a penalty */
        e._shown = true; pushTick(e);
        if (e.type !== 'goal') { try { evSound(e.type === 'card' ? 'card' : e.type); } catch (x) { } }
        if (e.type === 'goal') {
          liveBanner((e.penalty ? '⚽ PENALTY SCORED! ' : '⚽ GOAL! ') + e.sName);
          clearTimeout(ls.flashT);
          ls.flashT = setTimeout(() => { if (liveState === ls && !ls.paused) liveBanner(''); }, 1800);
          const netY = e.side === 'h' ? 8 : 142, netX = 50;
          ls.ball.tx = netX; ls.ball.ty = netY;
          ls.ballX = netX; ls.ballY = netY;
          ls.ballHoldUntil = performance.now() + 1800;
          if (e.side === ls.mySide) crowdRoar(); else crowdHush();
          shoutGoal();
          ls.sp = { type: 'goal', side: e.side, left: e.side === 'h' ? 98 : 2, top: 50, until: performance.now() + Math.max(5200, 6200 / Math.pow(ls.speed || 1, 0.4)), t0: performance.now(), miss: null, gEv: e };           if (!ls.goalAt || performance.now() - ls.goalAt > 3000) { ls.goalAt = performance.now(); ls.goalSide = e.side; }
        }
        if (e.type === 'injury') {
          const xi = e.side === 'h' ? ls.ctx.xiH : ls.ctx.xiA;
          const pi = xi.findIndex(pl => pl.id === e.scorer);
          const hold = 3200 / Math.sqrt(ls.speed || 1);
          liveBanner('🩹 ' + e.sName + ' is down injured');           if (e.side === ls.mySide) toast(e.sName + ' is hurt. You can make a change.');
          clearTimeout(ls.flashT);
          ls.flashT = setTimeout(() => { if (liveState === ls && !ls.paused) liveBanner(''); }, hold);
          ls.ballHoldUntil = performance.now() + hold;
          if (pi >= 0) {
            ls.injury = { key: e.side + pi, until: performance.now() + hold };
            const ip = ls.pos[e.side + pi];
            if (ip && !(ls.sp && performance.now() < ls.sp.until)) ls.sp = { type: 'injury', side: e.side === 'h' ? 'a' : 'h', left: ip.x, top: ip.y, until: performance.now() + hold, miss: null, gEv: null };
          }
        }
        if (e.scorer) {
          const xi = e.side === 'h' ? ls.ctx.xiH : ls.ctx.xiA;
          const slots = e.side === 'h' ? ls.ctx.slotsH : ls.ctx.slotsA;
          const pi = xi.findIndex(pl => pl.id === e.scorer);
          const p = pi >= 0 ? xi[pi] : null;
          const spot = $('#liveSpot');
                  if (p && spot) spot.innerHTML = `<div class="livespot">${faceSVG(p, 46, G.teams[e.team].c1)}<div><b>${esc(p.name)}</b><span class="hint">#${pi + 1} · ${slots[pi] || p.pos} · ${esc(G.teams[e.team].s)}</span></div></div>`;
        }
      }
    });
    liveStatsTick(ls);
    updateLiveScore();
bsLook(ls);
    if (ls.minute === 70 && ls.half === 2 && !ls.aiMentDone) { ls.aiMentDone = true; const ai = ls.mySide === 'h' ? 'a' : 'h', lead = ai === 'h' ? ls.ctx.hg - ls.ctx.ag : ls.ctx.ag - ls.ctx.hg; if (lead !== 0) { ls.ctx.ment = ls.ctx.ment || { h: 0, a: 0 }; ls.ctx.ment[ai] = lead < 0 ? 1 : -1; rerollRemainder(ls); } }     const endAt = (ls.half === 1 ? 45 : 92) + stopExtra(ls);
    if (ls.minute >= endAt) {
      ls.timer = null;
      try { uiSound('whistle2'); } catch (x) { }
      if (ls.half === 1) { ls.started = false; updateLiveScore(); liveBanner('Half-time'); liveControls(); halfTime(); }
      else { ls.ft = true; try { fadeOutCrowd(); } catch (x) { } liveBanner('Full time'); liveControls(); }
      return;
    }
    liveSchedule();
  } catch (err) {
    if (typeof console !== 'undefined' && console.error) console.error('Mzansi Manager live match error:', err);
    try { skipLive(); } catch (err2) {
      liveState = null;
      tab = 'match'; render();
      toastWarn('The live match hit a snag and had to be ended early.');
    }
  }
}

function skipLive() {
  const ls = liveState;
  if (!ls || ls.ft || ls.leaving) return;
  if (ls.timer) { clearTimeout(ls.timer); ls.timer = null; }
  ls._skipped = true; ls.paused = false; ls.sp = null; ls.injury = null;
  if (ls.half === 1) {
    aiSubs(G, ls.ctx);
    runPeriod(G, ls.ctx, 46, 92);
    ls.half = 2;
  }
  ls.minute = 92;
  ls.started = true;
  ls.ctx.ev.forEach(e => { if (!e._shown) { e._shown = true; pushTick(e); } });
  liveStatsTick(ls);
  updateLiveScore();
  ls.ft = true;
  liveBanner('Full time');
  liveControls();
}

  /* ===================== movement v2: time-based physics + positioning ===================== */ function lmEnsure(ls, key, pid) { const M = ls.mv || (ls.mv = {}); let m = M[key]; if (!m || m.pid !== pid) m = M[key] = { vx: 0, vz: 0, stam: 1, pid }; return m; } function lmVmax(ls, i, pl, role, m) {   let v = i === 0 ? 5.4 : 6.1 + (pl ? (pl.rating - 60) * 0.035 : 0) + (role > 0.7 ? 0.45 : role > 0.4 ? 0.15 : 0) - (pl ? Math.max(0, pl.age - 30) * 0.07 : 0);   if (pl && ls.ctx.ev.some(e => e._shown && e.type === 'injury' && e.scorer === pl.id)) v *= 0.7;   v *= 1 - Math.max(0, Math.min(ls.minute, 92) - 55) / 37 * (0.05 + (pl ? Math.max(0, pl.age - 27) * 0.008 : 0));   return v * (0.88 + 0.12 * m.stam); } function lmFrame(ls, now, coordsH, coordsA) {   const dtR = Math.min(0.05, Math.max(0, (now - (ls.lmT || now)) / 1000)); ls.lmT = now;   const run = !!(ls.started && !ls.paused && !ls.ft && !ls.replay && !ls.subFreeze && !ls.redFreeze), dtS = run ? dtR * bsSpd(ls) : 0, bs = ls.bs;   if (!ls.started) { const ks0 = ls.half === 2 ? 'a' : 'h'; let nb0 = null, nd0 = 1e9; for (let k = 1; k < 11; k++) { const q0 = ls.pos[ks0 + k]; if (!q0) continue; const dd0 = Math.hypot(q0.x - 50, q0.y - 50); if (dd0 < nd0) { nd0 = dd0; nb0 = ks0 + k; } } ls.preKick = nb0; } else ls.preKick = null;   const sp = !!(ls.sp && now < ls.sp.until); if (ls.lmSp && !sp) ls.lmReset = now + 3500; ls.lmSp = sp;   const Lm = ls.lm = { dt: dtS, n: Math.max(1, Math.ceil(dtS / 0.04)), run, ps: 'h', off: null, mark: {} };   if (!bs || !ls.pos.h0 || !ls.pos.a0) return;   if (ls.sp && ls.sp.type === 'injury' && !ls.sp.takerKey) { let nb = null, nd = 1e9; for (let k = 1; k < 11; k++) { const kk = ls.sp.side + k; if (!ls.pos[kk] || bsOff(ls, kk)) continue; const dd = Math.hypot(ls.pos[kk].x * 1.05 - bs.x, ls.pos[kk].y * 0.68 - bs.z); if (dd < nd) { nd = dd; nb = kk; } } if (nb) ls.sp.takerKey = nb; }   if (ls.sp && ls.sp.type !== 'goal') { if (!ls.sp.t0x) ls.sp.t0x = now; if (ls.sp.takerKey && !ls.sp.ready && now > ls.sp.until - 150 && now < ls.sp.t0x + 8500) ls.sp.until = now + 150; }   Lm.ps = bs.holder ? bs.holder[0] : bs.side;   const ex = (k) => ls.pos[k].x * 1.05, ez = (k) => ls.pos[k].y * 0.68;   let maxA = -1e9, minH = 1e9;   for (let k = 1; k < 11; k++) { if (ls.pos['a' + k] && !bsOff(ls, 'a' + k)) maxA = Math.max(maxA, ex('a' + k)); if (ls.pos['h' + k] && !bsOff(ls, 'h' + k)) minH = Math.min(minH, ex('h' + k)); }   Lm.off = { h: Math.max(bs.x, maxA), a: Math.min(bs.x, minH) };   ['h', 'a'].forEach(s => {     if (Lm.ps === s) return;     const o = s === 'h' ? 'a' : 'h', coords = s === 'h' ? coordsH : coordsA, ownGoal = s === 'h' ? 0 : 105, ballD = Math.abs(bs.x - ownGoal), w = l3cl((70 - ballD) / 50, 0.15, 0.8);     const defs = []; for (let k = 1; k < 11; k++) { const role = (coords[k] ? coords[k][1] : 50) / 100; if (role <= 0.55 && ls.pos[s + k] && !bsOff(ls, s + k)) defs.push({ k, role }); }     defs.sort((a, b) => a.role - b.role);     const used = {};     defs.forEach(d => {       const px = ex(s + d.k), pz = ez(s + d.k); let best = null, bd = 18;       for (let j = 1; j < 11; j++) { const kk = o + j; if (used[kk] || !ls.pos[kk]) continue; const ax = ex(kk), az = ez(kk); if (Math.abs(ax - ownGoal) > 58) continue; const dd = Math.hypot(ax - px, (az - pz) * 1.3); if (dd < bd) { bd = dd; best = kk; } }       if (best) { used[best] = 1; Lm.mark[s + d.k] = { x: ex(best), z: ez(best), w }; }     });   }); } function lmTarget(ls, prefix, i, role, isGK, bxp, byp, now) {   const bs = ls.bs, Lm = ls.lm; if (!bs || !Lm || !Lm.off) return { x: bxp, y: byp };   const dir = prefix === 'h' ? 1 : -1, ownGoal = prefix === 'h' ? 0 : 105, has = Lm.ps === prefix;   let Xt = bxp * 1.05, Zt = byp * 0.68;   if (isGK) { const dB = Math.abs(bs.x - ownGoal); return { x: (ownGoal + dir * (1.4 + l3cl((dB - 20) * 0.1, 0, 6.5))) / 1.05, y: (34 + l3cl((bs.z - 34) * 0.2, -3.3, 3.3)) / 0.68 }; }   const wide = role > 0.5 && role < 0.95 && Math.abs(Zt - 34) > 16;   let kz = 0.26 + 0.12 * (1 - Math.abs(role - 0.5) * 2); if (has && wide) kz *= 0.45; if (!has) kz *= 1.2;   Zt += (bs.z - Zt) * kz;   if (has) { if (role > 0.6) Xt += dir * l3cl((bs.x - 35) * dir / 45, 0, 1) * 3; if (role > 0.45) { const off = dir > 0 ? Lm.off.h : Lm.off.a; Xt = dir > 0 ? Math.min(Xt, off - 0.7) : Math.max(Xt, off + 0.7); } }   else { Xt += (bs.x - Xt) * (role > 0.7 ? 0.14 : role > 0.35 ? 0.1 : 0.04); }   const mk = Lm.mark[prefix + i]; if (mk) { const gd = ownGoal - mk.x, mx = mk.x + Math.sign(gd) * Math.min(2.2, Math.abs(gd)), mz = mk.z + (bs.z - mk.z) * 0.1; Xt += (mx - Xt) * mk.w; Zt += (mz - Zt) * mk.w; }   Xt += Math.sin(now / 5200 + i * 1.7 + (prefix === 'a' ? 2 : 0)) * 0.35; Zt += Math.cos(now / 6100 + i * 2.1) * 0.35;   return { x: l3cl(Xt, 1.5, 103.5) / 1.05, y: l3cl(Zt, 2, 66) / 0.68 }; } function lmMove(ls, key, q, tx, ty, urg, prefix, i, pl, role) {   const Lm = ls.lm; if (!Lm || !Lm.run || Lm.dt <= 0) return;   const m = lmEnsure(ls, key, pl ? pl.id : 0), vmax = lmVmax(ls, i, pl, role, m);   let px = q.x * 1.05, pz = q.y * 0.68; const Tx = tx * 1.05, Tz = ty * 0.68, d0 = Math.hypot(Tx - px, Tz - pz);   let cls, arrive;   if (urg === 'sp') { cls = 1.35; arrive = 2.2; }   else if (urg === 'off') { cls = 0.6; arrive = 3; }   else if (typeof urg === 'number') { cls = l3cl(urg * 0.88, 0.45, 1.4); arrive = urg > 0.9 ? 1.2 : 2.5; }   else { cls = d0 > 14 ? 0.8 : 0.56; arrive = 4.5; if (ls.lmReset && performance.now() < ls.lmReset) { cls = 1.15; arrive = 3; } }   const mates = [], opps = [];   for (const k in ls.pos) { if (k === key || !/^[ha]\d+$/.test(k)) continue; const o = ls.pos[k]; (k[0] === prefix ? mates : opps).push([o.x * 1.05, o.y * 0.68]); }   const n = Lm.n, h = Lm.dt / n, free = urg === 'off', hard = typeof urg === 'number' && urg >= 0.95;   for (let s = 0; s < n; s++) {     const dx = Tx - px, dz = Tz - pz, d = Math.hypot(dx, dz);     let want = d < 0.2 ? 0 : vmax * cls * Math.min(1, d / arrive); if (want > 0 && want < 0.9 && d > 0.5) want = 0.9;     let ax = ((d > 0 ? dx / d * want : 0) - m.vx) / 0.3, az = ((d > 0 ? dz / d * want : 0) - m.vz) / 0.3;     if (!free) {       for (let j = 0; j < mates.length; j++) { const ox = px - mates[j][0], oz = pz - mates[j][1], od = Math.hypot(ox, oz); if (od < 3.2 && od > 0.01) { const f = (urg === 'sp' ? 0.7 : 2.4) * (1 - od / 3.2); ax += ox / od * f; az += oz / od * f; } }       if (!hard) for (let j = 0; j < opps.length; j++) { const ox = px - opps[j][0], oz = pz - opps[j][1], od = Math.hypot(ox, oz); if (od < 1.3 && od > 0.01) { const f = 3 * (1 - od / 1.3); ax += ox / od * f; az += oz / od * f; } }     }     const am = Math.hypot(ax, az); if (am > 7.5) { ax *= 7.5 / am; az *= 7.5 / am; }     m.vx += ax * h; m.vz += az * h;     const sp2 = Math.hypot(m.vx, m.vz), cap = vmax * (urg === 'sp' ? 1.4 : 1.12); if (sp2 > cap) { m.vx *= cap / sp2; m.vz *= cap / sp2; }     px += m.vx * h; pz += m.vz * h;   }   if (urg === 'sp' && ls.sp && ls.sp.takerKey === key && Math.hypot(Tx - px, Tz - pz) < 1.3) ls.sp.ready = true;   const spd = Math.hypot(m.vx, m.vz); m.stam = l3cl(m.stam - Lm.dt * (spd > 0.8 * vmax ? 0.0006 : 0) + Lm.dt * (spd < 0.5 * vmax ? 0.0004 : 0), 0.15, 1);   q.x = (free ? px : l3cl(px, 0.5, 104.5)) / 1.05; q.y = (free ? pz : l3cl(pz, 0.5, 67.5)) / 0.68; } function liveDraw(ts) {
  const ls = liveState;
  if (!ls) return;
  if (ts != null && ls._frameTs === ts) return;
  ls._frameTs = ts;
  const pitchEl = $('#livePitch');
  if (!pitchEl) { requestAnimationFrame(liveDraw); return; }
  try {
    const H = G.teams[ls.ctx.h], A = G.teams[ls.ctx.a];
    const coordsH = FORM_COORDS[H.formation] || FORM_COORDS['4-4-2'];
    const coordsA = FORM_COORDS[A.formation] || FORM_COORDS['4-4-2'];
    const now = performance.now();
    /* fixed-pace simulation: slow frames are stepped in 1-4 slices so the match keeps its real speed at low fps */
    let gap = now - (ls.stepT || now - 16); ls.stepT = now; if (gap > 400 || gap < 0) gap = 16;
    const nSub = l3on() ? Math.min(4, Math.max(1, Math.ceil(gap / 45))) : 1, t0s = now - gap;
    for (let sk = 1; sk <= nSub; sk++) {
      const tk = nSub === 1 ? now : t0s + gap * sk / nSub;
      lmFrame(ls, tk, coordsH, coordsA);
      if (ls.ft && !ls.ftBall) { ls.ftBall = true; ls.ball.tx = 50; ls.ball.ty = 75; }
      if (!ls.replay) liveSim(ls, tk);
    }     if (!ls.bs) ls.ballX += (ls.ball.tx - ls.ballX) * 0.05;
    if (!ls.bs) ls.ballY += (ls.ball.ty - ls.ballY) * 0.05;
    const wobX = ls.bs ? 0 : Math.sin(now / 320) * 1.6, wobY = ls.bs ? 0 : Math.cos(now / 410) * 1.6;
    const ballLeft = (1 - ls.ballY / 150) * 100 + wobX, ballTop = ls.ballX + wobY;
    const ball = l3on() ? null : $('#liveBall'); if (ball) { ball.style.left = ballLeft + '%'; ball.style.top = ballTop + '%'; }
    const terr = (ballLeft - 50) / 50;
    ls.shapeShift = (ls.shapeShift || 0) + (terr * 11 - (ls.shapeShift || 0)) * 0.012;
    const sentOff = pid => ls.ctx.ev.some(e => e._shown && e.type === 'card' && e.card === 'red' && e.scorer === pid);
    const injKey = ls.injury && now < ls.injury.until ? ls.injury.key : null;
    const drawSide = (coords, prefix, away) => {
      const xiArr = prefix === 'h' ? ls.ctx.xiH : ls.ctx.xiA;
      coords.forEach((cc, i) => {
        const el = l3on() ? L3_DUMMY_EL : $('#lv-' + prefix + i); if (!el) return;
        const pl = xiArr[i];
        if (pl && sentOff(pl.id)) { el.style.opacity = '0.3'; el.style.pointerEvents = 'none'; el.style.filter = 'grayscale(1)'; { const qs = ls.pos[prefix + i] || (ls.pos[prefix + i] = { x: 50, y: 50 }); if (l3on()) { const rdt = ls._rdt || 0.016, txr = 52 / 1.05, tyr = -4 / 0.68, ddx = (txr - qs.x) * 1.05, ddy = (tyr - qs.y) * 0.68, dd = Math.hypot(ddx, ddy) || 1, stp = Math.min(dd, 6.5 * rdt); qs.x += ddx / dd * stp / 1.05; qs.y += ddy / dd * stp / 0.68; if (qs.y > -1.2 / 0.68) ls._redOn = true; } else lmMove(ls, prefix + i, qs, 52 / 1.05, -3 / 0.68, 'off', prefix, i, pl, 0.5); el.style.left = qs.x + '%'; el.style.top = qs.y + '%'; } return; }
        if (injKey === (prefix + i)) { el.style.opacity = '1'; el.style.pointerEvents = 'none'; el.style.filter = 'none'; el.style.transform = (away ? 'scaleY(-1) ' : '') + 'rotate(' + (away ? -90 : 90) + 'deg)'; return; }
        else { el.style.transform = ''; }
        const isGK = i === 0, role = cc[1] / 100;
        const advX = cc[1] * 0.48;
        let bx = away ? (100 - advX) : advX, by = away ? (100 - cc[0]) : cc[0];
        bx += ls.shapeShift * (isGK ? 0.08 : 0.35 + role * 0.65);         bx += bsPush(ls, prefix, isGK, role);
        let tx, ty; if (!ls.started) { tx = bx + (ballLeft - bx) * 0.02; ty = by + (ballTop - by) * 0.02; if (ls.preKick === prefix + i) { tx = prefix === 'h' ? 49 : 51; ty = 50; } } else { const T0 = lmTarget(ls, prefix, i, role, isGK, bx, by, now); tx = T0.x; ty = T0.y; }
        const spo = spOverride(ls, prefix, i, now), ov = spo || playOverride(ls, prefix, i, now); if (ov) { tx = ov.x; ty = ov.y; }
        let urg = ov ? (spo ? 'sp' : (ov.urg == null ? null : ov.urg)) : null;
        if (ls.sp && (ls.sp.type === 'kickoff' || ls.sp.type === 'injury') && ls.sp.takerKey === prefix + i && now < ls.sp.until) { tx = ls.sp.left + (prefix === 'h' ? -1.2 : 1.2); ty = ls.sp.top; urg = 'sp'; }
        const key = prefix + i;
        const q = ls.pos[key] || (ls.pos[key] = { x: bx, y: by });
        if (ls.ft && !LIVE_REDUCE_MOTION) {
          ls.ftAt = ls.ftAt || now;
          if (now - ls.ftAt > (ls.pso || ls._skipped ? 1200 : 7000) + i * 140 + (away ? 70 : 0)) {
            /* full time: walk off towards the tunnel at the middle of the bottom touchline */
            const wx = 50 + ((i % 4) - 1.5) * 3, wy = 135;
            const dx = wx - q.x, dy = wy - q.y, dd = Math.hypot(dx, dy) || 1, st = Math.min(0.3, dd);
            q.x += dx / dd * st; q.y += dy / dd * st;
            el.style.opacity = String(Math.max(0, Math.min(1, 1 - (q.y - 90) / 10)));
            el.style.pointerEvents = 'none';
          } else { q.x += (tx - q.x) * 0.1; q.y += (ty - q.y) * 0.1; }
        } else if (!ls.started) { q.x += (tx - q.x) * 0.1; q.y += (ty - q.y) * 0.1; } else lmMove(ls, key, q, tx, ty, urg, prefix, i, pl, role);
        el.style.left = q.x + '%'; el.style.top = q.y + '%';
      });
    };
    ls._rdt = Math.min(0.11, Math.max(0, (now - (ls._rdT || now)) / 1000)); ls._rdT = now; ls._redOn = false;
    drawSide(coordsH, 'h', false);
    drawSide(coordsA, 'a', true);     ls.redFreeze = !!(ls._redOn && l3on() && ls.started && !ls.ft);     try { if (l3on()) l3sep(ls); } catch (x) { }     live3dFrame(ls, now);
  } catch (err) {
    console.error('liveDraw error', err);
  }
  requestAnimationFrame(liveDraw);
}
function endLive() {
  const ls = liveState;
  setLiveFullscreen(false);
  stopCrowd();
  try { musicFade(0.25 * musicVol, 2000); } catch (x) { if (bgMusic) bgMusic.volume = 0.25; }
  finishMatch(G, ls.ctx);
  try { fullTimeSting(ls.mySide === 'h' ? ls.ctx.hg : ls.ctx.ag, ls.mySide === 'h' ? ls.ctx.ag : ls.ctx.hg); } catch (x) { }
  if (ls.kind === 'playoff') { poLiveDone(ls); return; }
  if (ls.kind === 'cont') { try { const L = contPending(); if (L && ls.pso) { const hA = contHome(L) === L.a; L.pens = { a: hA ? ls.pso.ph : ls.pso.pa, b: hA ? ls.pso.pa : ls.pso.ph }; } } catch (x) { } endLiveCont(ls); return; }
  if (ls.kind === 'cup') {
    let pens = null, winner;
    if (ls.ctx.hg === ls.ctx.ag) {
      let ph = 0, pa = 0;
      if (ls.pso) { ph = ls.pso.ph; pa = ls.pso.pa; pens = [ph, pa]; }
      else { do { ph += rnd() < 0.76 ? 1 : 0; pa += rnd() < 0.74 ? 1 : 0; } while (ph === pa); pens = [ph + 3, pa + 3]; }
      winner = ph > pa ? ls.m.h : ls.m.a;
    } else winner = ls.ctx.hg > ls.ctx.ag ? ls.m.h : ls.m.a;
    const result = { h: ls.m.h, a: ls.m.a, hg: ls.ctx.hg, ag: ls.ctx.ag, pens, winner, stage: G.cup.stage, ev: ls.ctx.ev };
    finishMyCupTie(G, result);
    liveState = null;
    afterCupMatchday({ cup: G.cup.ties });
    return;
  }
  commitMatch(G, ls.tier, ls.m, ls.ctx);
  const res = playRound(G, true);
  liveState = null;
  afterLeaguePortion(res);
}

