/* Press conference + team talk redesign (test-host only). Compact colourful cards, bright sponsor-board scene.
   Overrides showPressConference / showTeamTalk / postMatchPress from game2.js; falls back to the originals on any error. */
(function () {
  if (window.__pressUI2) return; window.__pressUI2 = 1;
  var css = document.createElement('style'); css.textContent =
    '#modal.pcm{width:min(430px,100%)}#modal.pcm header{padding:8px 12px}#modal.pcm header h3{font-size:15px}#modal.pcm .body{padding:8px 10px 6px}#modal.pcm footer{padding:7px 10px}' +
    '.pcScene{position:relative;border-radius:12px;overflow:hidden;height:136px;background:#fff;border:1px solid #2b3445;box-shadow:0 4px 14px rgba(0,0,0,.35)}' +
    '.pcScene:before{content:none}' +
    '.pcBoard{position:absolute;left:0;right:0;top:0;bottom:40px;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(3,1fr);gap:0;padding:0;background:#fff}' +
    '.pcBoard i{display:flex;align-items:center;justify-content:center;background:transparent;overflow:hidden;padding:2px 5px;border-right:1px solid #e6e9ef;border-bottom:1px solid #e6e9ef}' +
    '.pcBoard.dr i{border:0;border-radius:0}' +
    '' +
    '' +
    '' +
    '.pcBoard img,.pcBoard svg{max-height:100%;max-width:100%;height:17px;width:auto;object-fit:contain;display:block}' +
    '.pcBoard b{font:800 8px/1.05 var(--head,system-ui);letter-spacing:.04em;color:#1c2a44;text-transform:uppercase;text-align:center}' +
    '.pcTag{position:absolute;left:8px;top:6px;z-index:5;font:800 9px var(--head,system-ui);letter-spacing:.12em;color:#fff;background:#1c2a44;padding:3px 8px;border-radius:99px;text-transform:uppercase}' +
    '.pcLive{position:absolute;right:8px;top:6px;z-index:5;display:flex;align-items:center;gap:5px;background:rgba(10,20,50,.7);padding:3px 8px;border-radius:99px;font:800 9px var(--head,system-ui);letter-spacing:.1em;color:#fff}.pcLive u{width:6px;height:6px;border-radius:50%;background:#ff3b30;animation:pcb 1.1s infinite}@keyframes pcb{50%{opacity:.25}}' +
    '.pcDesk{position:absolute;left:0;right:0;bottom:0;height:42px;background:linear-gradient(180deg,#2a3346,#161c29);border-top:2px solid #c9a227;z-index:3}' +
    '.pcDesk .pcL,.pcDesk .pcR{position:absolute;bottom:5px;height:20px;display:flex;align-items:center;gap:6px}.pcDesk .pcL{left:8px}.pcDesk .pcR{right:8px}.pcDesk img{height:20px;width:auto;border-radius:4px;display:block}' +
    '.pcDesk b{font:800 8.5px var(--head,system-ui);letter-spacing:.1em;color:#fff;opacity:.9}' +
    '.pcMgr{position:absolute;left:50%;transform:translateX(-50%);bottom:30px;z-index:2;display:flex;flex-direction:column;align-items:center}' +
    '.pcAv{width:60px;height:60px;border-radius:50%;overflow:hidden;border:3px solid #fff;background:#cfe3ff;box-shadow:0 3px 10px rgba(0,0,0,.4)}.pcAv svg,.pcAv img{width:100%;height:100%;display:block}' +
    '.pcPlate{position:absolute;left:50%;transform:translateX(-50%);bottom:5px;z-index:4;background:#fff;color:#0b2a66;border-radius:4px;padding:1px 8px;font:800 10px/1.5 var(--head,system-ui);white-space:nowrap;max-width:60%;overflow:hidden;text-overflow:ellipsis;box-shadow:0 1px 3px rgba(0,0,0,.4)}' +
    '.pcMic{position:absolute;z-index:4;left:calc(50% + 24px);bottom:36px;width:30px;height:46px;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))}' +
    '.pcBall{position:absolute;z-index:4;left:calc(50% - 74px);bottom:34px;font-size:22px;filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))}' +
    '.pcBottle{position:absolute;z-index:4;left:calc(50% + 62px);bottom:41px;width:11px;height:24px;border-radius:4px 4px 3px 3px;background:linear-gradient(180deg,#ff8a1f,#e5560a);border-top:5px solid #fff}' +
    '.pcQ{display:flex;gap:8px;align-items:flex-start;margin:9px 0 8px}.pcRep{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:2px}.pcRep span{width:30px;height:30px;border-radius:50%;background:#2f394d;display:flex;align-items:center;justify-content:center;font-size:16px;filter:grayscale(1)}.pcRep em{font:700 8.5px var(--body,system-ui);color:var(--dim);font-style:normal;max-width:48px;text-align:center;line-height:1.1}' +
    '.pcBub{position:relative;flex:1;background:#eceff4;color:#0f1c3a;border-radius:4px 12px 12px 12px;padding:7px 10px;font:700 13px/1.3 var(--body,system-ui)}' +
    '.pcOpts{display:grid;grid-template-columns:1fr 1fr;gap:6px}' +
    '.pcOpt{position:relative;text-align:left;border:1px solid #2f394d;background:#151b28;border-radius:10px;padding:6px 7px 6px 7px;color:#fff;display:flex;gap:6px;align-items:flex-start;min-height:54px;cursor:pointer;font:inherit}' +
    '.pcOpt:active{transform:scale(.97)}.pcOpt .ic{flex:0 0 26px;width:26px;height:26px;border-radius:8px;background:#232c3f;display:flex;align-items:center;justify-content:center;font-size:15px;filter:grayscale(1) brightness(1.3)}' +
    '.pcOpt .tx{min-width:0;flex:1}.pcOpt .tg{display:block;font:800 8.5px var(--head,system-ui);letter-spacing:.09em;text-transform:uppercase;color:#c9a227}' +
    '.pcOpt .lb{display:block;font:700 11.5px/1.22 var(--body,system-ui);margin-top:1px}.pcOpt .ht{display:block;font:500 9.5px/1.2 var(--body,system-ui);color:#aeb8cc;margin-top:2px}' +
    '@media (max-width:360px){.pcOpts{grid-template-columns:1fr}}' +
    '@media (max-height:480px){.pcBoard b{font-size:7px}.pcScene{height:96px}.pcBoard{top:20px;bottom:30px}.pcBoard img,.pcBoard svg{height:16px}.pcDesk{height:30px}.pcAv{width:42px;height:42px;border-width:2px}.pcMgr{bottom:22px}.pcPlate{font-size:8.5px;bottom:3px}.pcMic{height:34px;width:22px;bottom:26px;left:calc(50% + 18px)}.pcBall{font-size:16px;bottom:24px}.pcBottle{display:none}.pcOpt{min-height:44px}.pcOpt .ht{display:none}.pcQ{margin:6px 0}.pcBub{font-size:12px;padding:5px 8px}}';
  document.head.appendChild(css);

  var css3 = document.createElement('style'); css3.textContent =
    '.pcScene.v3{height:200px;background:#0c1322;border:1px solid #2b3445;box-shadow:0 6px 18px rgba(0,0,0,.45);perspective:600px}' +
    '.v3 .pcWall{position:absolute;left:0;right:0;top:24px;height:96px;background:#fff;overflow:hidden;box-shadow:0 3px 0 #b8bfcc,0 8px 14px rgba(0,0,0,.45)}' +
    '.v3 .pcWall:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.0) 55%,rgba(10,20,40,.22));pointer-events:none}' +
    '.v3 .pcRow{display:flex;height:48px;border-bottom:2px solid #d5dae4}.v3 .pcRow.off{margin-left:-12.5%;width:125%}' +
    '.v3 .pcRow i{flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;border-right:2px solid #d5dae4;padding:0 9px;overflow:hidden;background:#fff}' +
    '.v3 .pcRow i.hot{background:#fff8e1}' +
    '.v3 .pcRow img,.v3 .pcRow svg{height:30px;max-height:34px;max-width:100%;width:auto;object-fit:contain;display:block}' +
    '.v3 .pcRow b{font:900 10px/1.05 var(--head,system-ui);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;letter-spacing:.05em;color:#1c2a44;text-transform:uppercase;text-align:center}' +
    '.v3 .pcWall.dr .pcRow i{border-color:rgba(255,255,255,.25)}' +
    '.v3 .pcFloor{position:absolute;left:0;right:0;top:120px;bottom:0;background:linear-gradient(180deg,#1a2234,#0b101c)}' +
    '.v3 .pcFloor:before{content:"";position:absolute;left:8%;right:8%;top:0;height:10px;background:radial-gradient(ellipse at 50% 0,rgba(255,255,255,.18),transparent 70%)}' +
    '.v3 .pcMgr{bottom:54px;z-index:2}' +
    '.v3 .pcBody{position:absolute;left:50%;transform:translateX(-50%);bottom:46px;z-index:1;width:92px;height:46px;border-radius:30px 30px 4px 4px;background:linear-gradient(180deg,var(--k1,#1f3a8a),var(--k2,#12275c));box-shadow:inset 0 3px 0 rgba(255,255,255,.18)}' +
    '.v3 .pcBody:before{content:"";position:absolute;left:50%;top:0;width:18px;height:20px;transform:translateX(-50%);background:#f2f2f2;clip-path:polygon(0 0,100% 0,50% 100%)}' +
    '.v3 .pcAv{width:64px;height:64px}' +
    '.v3 .pcDeskTop{position:absolute;left:5%;right:5%;bottom:30px;height:26px;z-index:3;background:linear-gradient(180deg,#7a5230,#5b3a1f);transform:rotateX(62deg);transform-origin:50% 100%;border-radius:4px 4px 0 0;box-shadow:0 -1px 0 #c9a227 inset}' +
    '.v3 .pcDeskTop:after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 6px,rgba(0,0,0,.05) 6px 12px)}' +
    '.v3 .pcDeskFront{position:absolute;left:5%;right:5%;bottom:0;height:31px;z-index:4;background:linear-gradient(180deg,#3d2814,#241608);border-top:2px solid #c9a227;display:flex;align-items:center;justify-content:space-between;padding:0 12px;box-shadow:0 -4px 10px rgba(0,0,0,.4)}' +
    '.v3 .pcDeskFront img{height:20px;width:auto;border-radius:4px;display:block}.v3 .pcDeskFront b{font:800 9px var(--head,system-ui);letter-spacing:.1em;color:#fff}' +
    '.v3 .pcPlate{bottom:34px;z-index:5;border:1px solid #c9a227;background:linear-gradient(180deg,#fff,#dfe6f3);font-size:10px;padding:1px 10px;transform:translateX(-50%)}' +
    '.v3 .pcMic{bottom:48px;left:calc(50% + 34px);z-index:5;height:40px;width:26px}' +
    '.v3 .pcMic.m2{left:calc(50% - 60px);height:36px;width:24px;bottom:49px}' +
    '.v3 .pcBall{bottom:50px;left:calc(50% + 70px);z-index:5;font-size:19px}' +
    '.v3 .pcBottle{bottom:54px;left:calc(50% - 82px);z-index:5}' +
    '.v3 .pcTag{background:#0f2566;top:4px}.v3 .pcLive{z-index:6;top:4px}' +
    '.pcOpt{border-left:4px solid var(--c,#c9a227);background:linear-gradient(135deg,rgba(255,255,255,.06),rgba(255,255,255,0) 60%),#151b28}' +
    '.pcOpt .ic{flex:0 0 30px;width:30px;height:30px;border-radius:9px;font-size:18px;filter:none;background:linear-gradient(145deg,var(--c,#c9a227),rgba(0,0,0,.35));box-shadow:0 2px 5px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.35)}' +
    '.pcOpt .tg{color:var(--c,#c9a227);filter:brightness(1.25)}' +
    '.pcRep span{filter:none;background:linear-gradient(145deg,#4b6fe0,#23356e)}' +
    '@media (max-height:480px){.pcScene.v3{height:134px}.v3 .pcWall{height:58px;top:20px}.v3 .pcRow{height:29px}.v3 .pcRow img,.v3 .pcRow svg{height:19px}.v3 .pcRow b{font-size:9px}.v3 .pcFloor{top:78px}.v3 .pcMgr{bottom:34px}.v3 .pcAv{width:42px;height:42px}.v3 .pcBody{width:62px;height:30px;bottom:28px}.v3 .pcDeskTop{bottom:20px;height:16px}.v3 .pcDeskFront{height:20px}.v3 .pcDeskFront img{height:14px}.v3 .pcPlate{bottom:22px;font-size:8px}.v3 .pcMic{bottom:30px;height:26px;width:17px;left:calc(50% + 24px)}.v3 .pcMic.m2{display:none}.v3 .pcBall{bottom:30px;font-size:13px;left:calc(50% + 48px)}.v3 .pcBottle{display:none}}';
  document.head.appendChild(css3);
  var css4 = document.createElement('style'); css4.textContent =
    '.v3 .pcWall{background:linear-gradient(180deg,#f4f6fa,#dfe4ee)}' +
    '.v3 .pcRow{border:0;height:48px;padding:0 4px}.v3 .pcRow i,.v3 .pcRow i.hot{background:transparent!important;border:0;padding:0 6px}' +
    '.v3 .pcRow img,.v3 .pcRow svg{height:40px;max-height:42px;max-width:94%;filter:drop-shadow(0 1px 1px rgba(0,0,0,.25))}' +
    '.v3 .pcWall.dr{background:linear-gradient(180deg,#1b2a4a,#0f1a33)}' +
    '@media (max-height:480px){.v3 .pcRow img,.v3 .pcRow svg{height:25px;max-height:26px}}';
  document.head.appendChild(css4);

  var TONE = {
    confident: { n: 'Confident', c: '#22c55e', i: '💪' }, humble: { n: 'Humble', c: '#3b82f6', i: '🙏' }, fiery: { n: 'Fiery', c: '#ef4444', i: '🔥' },
    cool: { n: 'Cool', c: '#94a3b8', i: '😎' }, fans: { n: 'For the fans', c: '#a855f7', i: '📣' }, tactical: { n: 'Tactical', c: '#06b6d4', i: '📋' },
    joke: { n: 'Joker', c: '#f5b301', i: '😂' }, bold: { n: 'Bold', c: '#f97316', i: '🎯' }
  };
  function pk(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function E(x) { try { return esc(x); } catch (e) { return String(x).replace(/[&<>"]/g, ''); } }

  /* ---------- scene ---------- */
  function tileHTML(s) {
    var inner = '';
    try { inner = sponsorLogoSVG(s, 24).replace('<img ', '<img onerror="this.outerHTML=\'<b>' + E(s.name).replace(/[\'"]/g, '') + '</b>\'" '); } catch (e) { inner = '<b>' + E(s.name) + '</b>'; }
    return inner;
  }
  function scene(label, dressing) {
    var m = {}, mine = null, team = null, list = [];
    try { m = G.manager || {}; } catch (e) { }
    try { mine = me().currentSponsor; team = G.teams[G.myTeam]; } catch (e) { }
    try { list = (typeof SPONSORS !== 'undefined' ? SPONSORS : []).filter(function (s) { return !mine || s.name !== mine.name; }); } catch (e) { }
    var mm = '<img src="mm-logo.jpg" alt="MM" onerror="this.outerHTML=\'<b>MZANSI MANAGER</b>\'">', am = '<img src="img/amagemu-studios-white.webp" alt="" style="background:#0f2566;padding:2px 5px" onerror="this.outerHTML=\'<b>AMAGEMU</b>\'">';
    var tiles = [];
    if (dressing) {
      var c1 = (team && team.c1) || '#c0392b', c2 = (team && team.c2) || '#fff', nmS = '';
      try { nmS = team ? E(team.s || team.n) : ''; } catch (e) { }
      for (var q = 0; q < 9; q++) { var bg = q % 3 === 0 ? c1 : q % 3 === 1 ? '#fff' : c2; tiles.push('<i style="background:' + bg + '"><b style="color:' + (q % 3 === 1 ? '#0b2a66' : '#fff') + '">' + (q % 2 ? '⚽' : nmS) + '</b></i>'); }
    } else {
      var sh = shuffle(list), k = 0;
      var next = function () { var s = sh[k++ % Math.max(1, sh.length)]; return s ? '<i>' + tileHTML(s) + '</i>' : '<i>' + mm + '</i>'; };
      var hot = mine ? '<i class="hot">' + tileHTML(mine) + '</i>' : '<i class="hot">' + mm + '</i>';
      for (var q2 = 0; q2 < 9; q2++) tiles.push(q2 === 0 || q2 === 5 ? hot : q2 === 3 ? '<i>' + mm + '</i>' : q2 === 7 ? '<i>' + am + '</i>' : next());
    }
    var av = ''; try { av = avatarSVG(m.avatar, 64); } catch (e) { }
    var nm = E(m.name || 'Manager'), cl = ''; try { cl = team ? E(team.n) : ''; } catch (e) { }
    var k1 = (team && team.c1) || '#1f3a8a', k2 = (team && team.c2) || '#12275c';
    var mic = '<svg class="pcMic" viewBox="0 0 30 46"><rect x="13.5" y="22" width="3" height="22" fill="#1d1f24"/><rect x="5" y="42" width="20" height="4" rx="2" fill="#111"/><rect x="7" y="1" width="16" height="24" rx="8" fill="#3b3f48"/><rect x="9" y="4" width="12" height="3" rx="1.5" fill="#6b7280"/></svg>';
    var mic2 = mic.replace('class="pcMic"', 'class="pcMic m2"');
    return '<div class="pcScene v3"><span class="pcTag">' + label + '</span>' + (dressing ? '' : '<span class="pcLive"><u></u>LIVE</span>') +
      '<div class="pcWall' + (dressing ? ' dr' : '') + '"><div class="pcRow">' + tiles.slice(0, 4).join('') + '</div><div class="pcRow off">' + tiles.slice(4, 9).join('') + '</div></div><div class="pcFloor"></div>' +
      '<div class="pcBody" style="--k1:' + k1 + ';--k2:' + k2 + '"></div><div class="pcMgr"><div class="pcAv">' + av + '</div></div>' +
      '<div class="pcDeskTop"></div>' + mic + mic2 + '<span class="pcBall">⚽</span><span class="pcBottle"></span>' +
      '<div class="pcPlate">' + nm + (cl ? ' · ' + cl : '') + '</div><div class="pcDeskFront">' + mm + am + '</div></div>';
  }
  function optCard(o, idx) {
    var t = TONE[o.t] || TONE.cool;
    return '<button class="pcOpt" data-o="' + idx + '" style="--c:' + t.c + '"><span class="ic">' + (o.i || t.i) + '</span><span class="tx"><span class="tg">' + (o.tag || t.n) + '</span><span class="lb">' + E(o.l) + '</span>' + (o.h ? '<span class="ht">' + E(o.h) + '</span>' : '') + '</span></button>';
  }
  function open(title, label, qHtml, opts, skipId, skipLabel, onPick, onSkip, dressing, rep) {
    openModal(title, scene(label, dressing) + qHtml + '<div class="pcOpts">' + opts.map(optCard).join('') + '</div>', '<button class="btn ghost sm" id="' + skipId + '">' + skipLabel + '</button>');
    var md = document.getElementById('modal'); if (md) md.classList.add('pcm');
    document.querySelectorAll('.pcOpt').forEach(function (b) { b.onclick = function () { onPick(opts[+b.dataset.o]); }; });
    var sk = document.getElementById(skipId); if (sk) sk.onclick = onSkip;
  }
  function qBlock(text, outlet) {
    var o = outlet || pk(['SuperSport', 'Kick Off Daily', 'Radio Sports', 'The Sunday Paper', 'Pitch Report', 'Soccer Zone']);
    return '<div class="pcQ"><div class="pcRep"><span>🎙️</span><em>' + E(o) + '</em></div><div class="pcBub">' + E(text) + '</div></div>';
  }

  /* ---------- pre-match press ---------- */
  var PRE = [
    { q: 'How are you feeling about today\'s match?', a: [
      { l: 'We are going out there to win it.', t: 'confident', m: 0.3, i: '💪' }, { l: 'It will be a tough, even game.', t: 'humble', m: 0.1, i: '🤝' },
      { l: 'I will let the football do the talking.', t: 'cool', m: 0.15, i: '🤐' }, { l: 'We are hungry. Bring it on!', t: 'fiery', m: 0.4, i: '🔥' }, { l: 'My wife says I am already the best manager.', t: 'joke', m: 0.2, i: '😂' }] },
    { q: 'What is your message to the fans before kick-off?', a: [
      { l: 'Be our twelfth man today!', t: 'fans', m: 0.3, i: '📣' }, { l: 'Thank you. We will give everything.', t: 'humble', m: 0.2, i: '🙏' },
      { l: 'Judge us at full-time, not before.', t: 'cool', m: 0.1, i: '😎' }, { l: 'Come loud — the noise wins us points.', t: 'fiery', m: 0.35, i: '🥁' }] },
    { q: 'Any thoughts on the opposition?', a: [
      { l: 'We respect them, but we fear no one.', t: 'confident', m: 0.25, i: '🛡️' }, { l: 'We have studied them. We know their weaknesses.', t: 'tactical', m: 0.3, i: '📋' },
      { l: 'I do not talk about other teams.', t: 'cool', m: 0.12, i: '🚫' }, { l: 'They should be worried about us.', t: 'bold', m: function () { return Math.random() < 0.6 ? 0.55 : -0.25; }, i: '🎯', h: 'Risky' }] },
    { q: 'Is there pressure on you right now?', a: [
      { l: 'Pressure is a privilege.', t: 'confident', m: 0.3, i: '👑' }, { l: 'I am only focused on my players.', t: 'humble', m: 0.15, i: '👥' },
      { l: 'Ask me after the game.', t: 'cool', m: 0.1, i: '⏳' }, { l: 'Not at all. I am enjoying every minute.', t: 'joke', m: 0.2, i: '😄' }] },
    { q: 'Any injury worries or team news?', a: [
      { l: 'Everyone is fit and ready.', t: 'confident', m: 0.25, i: '✅' }, { l: 'We are managing a few knocks.', t: 'humble', m: 0.1, i: '🩹' },
      { l: 'You will see the team at kick-off.', t: 'cool', m: 0.12, i: '🤫' }, { l: 'Selection headaches — the best kind.', t: 'tactical', m: 0.3, i: '🧠' }] },
    { q: 'Are the players in good spirits?', a: [
      { l: 'The mood in camp is superb.', t: 'confident', m: 0.3, i: '😁' }, { l: 'They trained hard all week.', t: 'humble', m: 0.2, i: '🏃' },
      { l: 'They know exactly what is at stake.', t: 'tactical', m: 0.2, i: '🎯' }, { l: 'That stays in the dressing room.', t: 'cool', m: 0.1, i: '🚪' }] },
    { q: 'Your tactics have been questioned lately. Your reaction?', a: [
      { l: 'Results will answer the critics.', t: 'confident', m: 0.3, i: '🏆' }, { l: 'I back my system 100%.', t: 'tactical', m: 0.25, i: '🧩' },
      { l: 'Fair criticism. We keep learning.', t: 'humble', m: 0.15, i: '📚' }, { l: 'Critics do not play the game.', t: 'fiery', m: function () { return Math.random() < 0.55 ? 0.5 : -0.3; }, i: '🗯️', h: 'Risky' }] },
    { q: 'What would a win today mean for the club?', a: [
      { l: 'Momentum. Everything starts today.', t: 'confident', m: 0.3, i: '🚀' }, { l: 'Three points. Nothing else matters.', t: 'tactical', m: 0.25, i: '3️⃣' },
      { l: 'The world to our supporters.', t: 'fans', m: 0.3, i: '❤️' }, { l: 'One game at a time.', t: 'cool', m: 0.15, i: '🧊' }] }
  ];
  function pre(oppName, onDone) {
    var Q = pk(PRE), opts = shuffle(Q.a).slice(0, 4);
    var finish = function (tone) { closeModal(); onDone(tone); };
    open('Pre-match press', 'Pre-match press', qBlock(Q.q.replace('the opposition', oppName ? oppName : 'the opposition')), opts, 'pressSkip', 'No comment',
      function (o) { var mood = typeof o.m === 'function' ? o.m() : o.m; finish({ key: o.t, label: o.l, mood: mood }); },
      function () { finish({ key: 'skip', label: 'No comment', mood: 0 }); });
  }

  /* ---------- team talk ---------- */
  function talk(myOverall, oppOverall, onDone) {
    var gap = myOverall - oppOverall, star = '';
    try { var sq = me().squad.slice().sort(function (a, b) { return (b.rating || b.ovr || 0) - (a.rating || a.ovr || 0); }); star = sq[0] ? (sq[0].name || '').split(' ').slice(-1)[0] : ''; } catch (e) { }
    var all = [
      { k: 'calm', l: 'Calm & Focused', h: 'A steady, reliable word.', d: 0.4, t: 'cool', i: '🧘' },
      { k: 'fireup', l: 'Fire Them Up', h: gap >= 8 ? 'Risky — you are big favourites.' : 'Rouse the troops.', d: gap >= 8 ? -0.4 : 1.3, t: 'fiery', i: '🔥' },
      { k: 'underdog', l: 'Underdog Talk', h: gap <= -8 ? 'Nobody gives you a chance.' : 'Will not land — you are stronger.', d: gap <= -8 ? 1.3 : 0.2, t: 'bold', i: '🐺' },
      { k: 'fans', l: 'Do It For The Fans', h: 'Remember who you play for.', d: 0.7, t: 'fans', i: '📣' },
      { k: 'express', l: 'Express Yourselves', h: 'Play with freedom and flair.', d: gap >= 0 ? 0.9 : 0.3, t: 'confident', i: '✨' },
      { k: 'compact', l: 'Stay Compact', h: 'Defend deep, hit them on the break.', d: gap <= -3 ? 1.0 : 0.3, t: 'tactical', i: '🧱' },
      { k: 'hairdryer', l: 'The Hairdryer', h: 'Shout! Could fire them up… or backfire.', d: null, t: 'fiery', i: '😤' },
      { k: 'star', l: star ? 'Back ' + star : 'Back Your Stars', h: 'Tell your best player this is his day.', d: 0.6, t: 'humble', i: '⭐' },
      { k: 'joke', l: 'Lighten The Mood', h: 'A joke to calm the nerves.', d: gap <= 0 ? 0.8 : 0.5, t: 'joke', i: '😂' }
    ];
    var pickd = shuffle(all.filter(function (x) { return x.k !== 'calm'; })).slice(0, 5); pickd.unshift(all[0]);
    var opts = pickd.map(function (x) { return { l: x.l, h: x.h, t: x.t, i: x.i, tag: x.k === 'hairdryer' ? 'Risky' : null, x: x }; });
    var finish = function (o) { closeModal(); onDone(o); };
    open('Team talk', 'Dressing room', '<div class="pcQ" style="margin:8px 0 6px"><div class="pcBub" style="border-radius:12px">The dressing room is quiet. What do you say to the players?</div></div>', opts, 'talkSkip', 'Say nothing',
      function (o) { var x = o.x, d = x.d; if (d == null) d = Math.random() < 0.55 ? 1.6 : -0.8; finish({ key: x.k, label: x.l, hint: x.h, delta: d }); },
      function () { finish({ key: 'skip', label: 'Nothing said', delta: 0 }); }, false);
  }

  /* ---------- post-match press ---------- */
  function post(m, done) {
    if (!m || m.forfeit || (m.h !== G.myTeam && m.a !== G.myTeam)) { done(); return; }
    var mine = m.h === G.myTeam ? m.hg : m.ag, theirs = m.h === G.myTeam ? m.ag : m.hg, gd = mine - theirs;
    if (!(Math.abs(gd) >= 3 || (gd < 0 && rnd() < 0.6) || rnd() < 0.3)) { done(); return; }
    var t = me(), st = stadiumOf(t), opp = G.teams[m.h === G.myTeam ? m.a : m.h];
    var played = Object.keys(m.rt || {}).map(Number).map(function (id) { return t.squad.find(function (p) { return p.id === id; }); }).filter(Boolean);
    var star = m.potm && t.squad.find(function (p) { return p.id === m.potm.id; });
    var squad = function (v, txt) { (played.length ? played : t.squad).forEach(function (p) { moodAddEv(p, 'press', v, 3, txt); }); };
    var board = function (d) { G.board = clamp((G.board != null ? G.board : 62) + d, 0, 100); };
    var fans = function (d) { st.loyalty = clamp((st.loyalty != null ? st.loyalty : 50) + d, 0, 100); };
    var Q, A;
    if (gd > 0) {
      Q = pk(['A good result against ' + opp.s + '. What was the difference today?', 'Three points! How satisfying is that?', 'You made it look easy. Is it?']);
      A = [
        { l: 'The players were fantastic. All the credit goes to them.', t: 'humble', f: function () { squad(3, 'Pleased to be praised in public'); board(0.5); } },
        star ? { l: star.name + ' was outstanding today.', t: 'fans', i: '⭐', f: function () { moodAddEv(star, 'press', 7, 4, 'Delighted by the manager\'s praise'); board(0.5); } } : { l: 'We worked hard on the training pitch all week.', t: 'tactical', f: function () { squad(1, 'Pleased with the manager\'s words'); board(0.5); } },
        { l: 'Good, but there is a lot more to do.', t: 'cool', f: function () { board(1.5); fans(1); } },
        { l: 'This one is for our supporters.', t: 'fans', f: function () { fans(2); board(0.3); } },
        { l: 'The plan worked to perfection.', t: 'tactical', f: function () { board(1); squad(1, 'Proud the plan worked'); } },
        { l: 'We are title contenders — write that down!', t: 'bold', f: function () { if (Math.random() < 0.55) { fans(2); board(0.3); } else { board(-1); squad(-1, 'Uneasy about the big talk'); } }, h: 'Risky' }];
    } else if (gd === 0) {
      Q = pk(['A draw with ' + opp.s + '. Are you satisfied?', 'A share of the spoils. Fair result?']);
      A = [
        { l: 'We deserved more than a point.', t: 'confident', f: function () { squad(2, 'Backed by the manager'); board(-0.5); } },
        { l: 'A point is a point. We move on.', t: 'cool', f: function () { board(0.5); } },
        { l: 'We must be sharper in front of goal.', t: 'tactical', f: function () { squad(-1, 'Stung by the manager\'s criticism'); board(1); } },
        { l: 'Credit to ' + opp.s + ', they were good.', t: 'humble', f: function () { board(0.5); fans(-0.3); } },
        { l: 'Some decisions did not go our way.', t: 'fiery', f: function () { squad(1, 'Pleased the manager has their back'); board(-1.2); fans(-0.5); }, h: 'Risky' }];
    } else {
      Q = pk(['A defeat at the hands of ' + opp.s + '. What went wrong?', 'The fans are disappointed. What do you say to them?']);
      A = [
        { l: 'That one is on me. I will fix it.', t: 'humble', f: function () { squad(2, 'Grateful that the manager took the blame'); board(1); fans(0.5); } },
        { l: 'The players let themselves and the fans down.', t: 'fiery', f: function () { squad(-3, 'Hurt by the manager\'s public criticism'); board(0.5); } },
        { l: 'The referee made some big mistakes today.', t: 'bold', f: function () { squad(1, 'Pleased the manager has their back'); board(-2); fans(-1); }, h: 'Risky' },
        { l: 'Credit to ' + opp.s + '. We move on quickly.', t: 'cool', f: function () { board(0.5); } },
        { l: 'We need reinforcements in January.', t: 'tactical', f: function () { board(-1); squad(1, 'Encouraged by talk of signings'); } },
        { l: 'Stay with us — this team will bounce back.', t: 'fans', f: function () { fans(1.2); board(0.2); } }];
    }
    var opts = shuffle(A).slice(0, 5);
    open('Post-match press', 'Post-match press', qBlock(Q), opts, 'ppSkip', 'No comment',
      function (o) { closeModal(); try { o.f(); } catch (e) { console.error(e); } try { news(G, 'career', 'After the ' + mine + '–' + theirs + ' result vs ' + opp.s + ': "' + o.l + '"'); } catch (e) { } try { save(); } catch (e) { } done(); },
      function () { closeModal(); done(); });
  }


  /* ---------- 3D line-up board (match preview) ---------- */
  var cssL = document.createElement('style'); cssL.textContent =
    '#modal .mpLU{perspective:900px;margin:0 0 10px;background:radial-gradient(ellipse at 50% 0,#2f5fd0,#16306e 70%);border-radius:14px;padding:10px 6px 14px;border:1px solid #3d63b8}' +
    '#modal .mpLU h4{margin:0 0 8px;text-align:center;font:800 15px var(--head,system-ui);letter-spacing:.12em;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.5)}' +
    '#modal .mpLU .mpPitches{gap:10px;transform:rotateX(14deg);transform-origin:50% 100%;transform-style:preserve-3d}' +
    '#modal .mpLU .mpLabel{color:#fff;font-size:12px;letter-spacing:.1em;text-shadow:0 1px 3px #000}' +
    '#modal .mpLU .fifa{aspect-ratio:1/1.7;overflow:visible;max-width:none;border:2px solid #fff;border-radius:4px;background:linear-gradient(180deg,#3a3d45,#25272d);box-shadow:0 14px 22px rgba(0,0,0,.55),0 0 0 3px rgba(255,255,255,.1)}' +
    '#modal .mpLU .fifa .fpl{width:60px}' +
    '#modal .mpLU .fifa .prate,#modal .mpLU .fifa .ppos,#modal .mpLU .fifa .cbadge{display:none}' +
    '#modal .mpLU .fifa .prow3{display:block}' +
    '#modal .mpLU .fifa .pface{width:38px;height:38px;margin:0 auto;border:2px solid #fff;box-shadow:0 5px 8px rgba(0,0,0,.6)}' +
    '#modal .mpLU .fifa .pface svg{width:100%;height:100%}' +
    '#modal .mpLU .fifa .fnm2{max-width:none;overflow:visible;white-space:nowrap;display:block;background:#fff;color:#0b1730;font:800 8.5px/1 var(--head,system-ui);padding:2px 4px;margin-top:-4px;border-radius:2px;text-transform:uppercase;box-shadow:0 3px 5px rgba(0,0,0,.5);position:relative}' +
    '#modal .mpLU .fifa .luCr{position:absolute;right:2px;top:26px;width:18px;height:18px;z-index:2;filter:drop-shadow(0 2px 2px rgba(0,0,0,.6))}' +
    '#modal .mpLU .fifa .luCr *{max-width:100%;max-height:100%}' +
    '@media (max-width:520px){#modal .mpLU .fifa .fpl{width:46px}#modal .mpLU .fifa .pface{width:26px;height:26px}#modal .mpLU .fifa .fnm2{font-size:6.5px;padding:1px 2px}#modal .mpLU .fifa .luCr{width:13px;height:13px;top:20px;right:1px}}';
  document.head.appendChild(cssL);
  function lineupBoard(opp, mySide) {
    try {
      var box = document.querySelector('#modal .mpPitches'); if (!box || box.parentNode.classList.contains('mpLU')) return;
      var mine = me(), homeT = mySide === 'h' ? mine : opp, awayT = mySide === 'h' ? opp : mine;
      var wrapEl = document.createElement('div'); wrapEl.className = 'mpLU'; wrapEl.innerHTML = '<h4>STARTING LINE-UPS</h4>';
      box.parentNode.insertBefore(wrapEl, box.parentNode.firstChild); wrapEl.appendChild(box);
      var cols = box.querySelectorAll('.mpPitchCol'), ts = [homeT, awayT];
      cols.forEach(function (c, i) { c.querySelectorAll('.fpl').forEach(function (p) { var d = document.createElement('span'); d.className = 'luCr'; try { d.innerHTML = crestBaseHTML(ts[i], 18); } catch (e) { } p.appendChild(d); }); });
      var rows = document.querySelector('#modal .mpTeams'); if (rows) rows.style.display = 'none';
    } catch (e) { try { console.error(e); } catch (x) { } }
  }

  /* ---------- full time: other scorelines + league table, with dates ---------- */
  function fullTimePanels(res) {
    if (!res || !res.tiers || typeof G === 'undefined') return;
    var mt = G.teams[G.myTeam], tier = mt.tier, list = res.tiers[tier]; if (!list || !list.length) return;
    var modal = document.getElementById('modal'); var fx = modal && modal.querySelector('.fixture'); if (!fx || modal.querySelector('.ftPanels')) return;
    var iso; try { iso = dateForRound(res.round - 1, G.season); } catch (e) { iso = null; }
    var dt = ''; if (iso) { var d = new Date(iso + 'T12:00:00Z'); dt = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]; }
    var esc2 = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var rows = list.filter(function (m) { return !(m.h === G.myTeam || m.a === G.myTeam) && m.hg != null; }).map(function (m) {
      return '<div class="ftR"><span class="h">' + esc2(G.teams[m.h].s) + '</span><b>' + m.hg + ' – ' + m.ag + '</b><span class="a">' + esc2(G.teams[m.a].s) + '</span></div>';
    }).join('');
    var tb = sortTable(G, tier), pos = tb.findIndex(function (r) { return r.id === G.myTeam; }), lo = Math.max(0, Math.min(pos - 3, tb.length - 7)), hi = Math.min(tb.length, lo + 7);
    var trs = tb.slice(lo, hi).map(function (r, i) { var T = G.teams[r.id]; return '<tr' + (r.id === G.myTeam ? ' class="me"' : '') + '><td>' + (lo + i + 1) + '</td><td>' + esc2(T.s) + '</td><td>' + r.p + '</td><td>' + (r.gf - r.ga > 0 ? '+' : '') + (r.gf - r.ga) + '</td><td><b>' + r.pts + '</b></td></tr>'; }).join('');
    var css = document.getElementById('ftPanelCss'); if (!css) { css = document.createElement('style'); css.id = 'ftPanelCss'; css.textContent = '.ftPanels{margin:10px 0 0;display:grid;gap:10px}.ftPanels h4{margin:0 0 4px;font:700 12px var(--head,system-ui);letter-spacing:.08em;color:#f2b928}.ftPanels h4 small{color:#9aa3ad;font-weight:600;letter-spacing:0;margin-left:6px}.ftR{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.07);font-size:13px}.ftR .a{text-align:left}.ftR .h{text-align:right}.ftR b{min-width:46px;text-align:center}.ftT{width:100%;border-collapse:collapse;font-size:13px}.ftT td{padding:3px 4px;text-align:center}.ftT td:nth-child(2){text-align:left}.ftT tr.me{background:rgba(242,185,40,.16)}'; document.head.appendChild(css); }
    var box = document.createElement('div'); box.className = 'ftPanels';
    box.innerHTML = (rows ? '<div><h4>OTHER RESULTS<small>' + esc2(dt) + '</small></h4>' + rows + '</div>' : '') + '<div><h4>TABLE<small>after ' + res.round + ' games · ' + esc2(dt) + '</small></h4><table class="ftT"><tr><td></td><td></td><td>P</td><td>GD</td><td>Pts</td></tr>' + trs + '</table></div>';
    var host = fx.parentNode; host.insertBefore(box, fx.nextSibling ? fx.nextSibling.nextSibling : null);
  }
  /* ---------- install, with graceful fallback ---------- */
  function wrap(name, fn) {
    var orig = window[name]; if (typeof orig !== 'function') return;
    window[name] = function () { try { return fn.apply(this, arguments); } catch (e) { try { console.error('press_ui', e); } catch (x) { } return orig.apply(this, arguments); } };
  }
  function install() {
    if (typeof openModal !== 'function' || typeof showPressConference !== 'function') return setTimeout(install, 300);
    wrap('showPressConference', pre); wrap('showTeamTalk', talk); wrap('postMatchPress', post);

    var om = window.showMatchdayModal; if (typeof om === 'function') window.showMatchdayModal = function (res) {
      var r = om.apply(this, arguments);
      try { fullTimePanels(res); } catch (e) { try { console.error('ftpanels', e); } catch (x) { } }
      return r;
    };
    var o = window.showMatchPreview; if (typeof o === 'function') window.showMatchPreview = function (opp, mySide) { var r = o.apply(this, arguments); try { lineupBoard(opp, mySide); } catch (e) { } setTimeout(function () { lineupBoard(opp, mySide); }, 0); return r; };
  }
  install();
})();
