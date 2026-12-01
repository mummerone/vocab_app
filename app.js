/* Word Wizard — vocabulary practice. Everything stays in this browser (localStorage). */
(function () {
  'use strict';

  var STORE_KEY = 'wordWizard.v1';
  var MASTER_LEVEL = 3; // "I know it" 3 times in a row = mastered
  var MATCH_SIZE = 6;

  var STARTER = [
    ['ancient', 'very, very old; from a long time ago', 'We saw ancient dinosaur bones at the museum.'],
    ['brave', 'not afraid to do something hard or scary', 'The brave firefighter ran in to help.'],
    ['cautious', 'careful, so you stay safe', 'Be cautious when you cross the street.'],
    ['curious', 'wanting to know or learn about something', 'The curious kitten sniffed the new box.'],
    ['enormous', 'very, very big', 'A blue whale is an enormous animal.'],
    ['fragile', 'easy to break', 'Hold the eggs gently because they are fragile.'],
    ['generous', 'happy to share and give to others', 'It was generous of Mia to share her snack.'],
    ['habitat', 'the natural home of an animal or plant', 'The desert is a camel\u2019s habitat.'],
    ['observe', 'to watch something carefully', 'We will observe the bean plant every day.'],
    ['predict', 'to guess what will happen next, using clues', 'Look at the dark clouds. Can you predict the weather?'],
    ['recycle', 'to turn used things into something new', 'We recycle cans and paper at school.'],
    ['frequent', 'happening often', 'We make frequent trips to the library.']
  ];

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function clean(s, max) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
  function fmtTime(ms) { return (ms / 1000).toFixed(1) + 's'; }

  // ---------- storage ----------
  function makeStarter() {
    return {
      id: 'starter',
      name: 'Starter words',
      words: STARTER.map(function (w, i) { return { id: 's' + i, word: w[0], meaning: w[1], sentence: w[2] }; })
    };
  }
  function defaultState() {
    var list = makeStarter();
    return { version: 1, lists: [list], activeId: list.id, progress: {}, days: {}, best: {}, spell: {}, spellBest: {}, pin: '', justAdded: [] };
  }
  var state;
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && Array.isArray(s.lists)) {
          s.progress = s.progress || {}; s.days = s.days || {}; s.best = s.best || {}; s.spell = s.spell || {}; s.spellBest = s.spellBest || {}; s.pin = s.pin || ''; s.justAdded = Array.isArray(s.justAdded) ? s.justAdded : [];
          if (!s.lists.length) s.lists.push(makeStarter());
          if (!s.lists.some(function (l) { return l.id === s.activeId; })) s.activeId = s.lists[0].id;
          return s;
        }
      }
    } catch (e) { /* fall through to defaults */ }
    return defaultState();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { toast('Could not save on this device.'); }
  }
  function activeList() {
    for (var i = 0; i < state.lists.length; i++) if (state.lists[i].id === state.activeId) return state.lists[i];
    return state.lists[0];
  }
  function wordById(list, id) {
    for (var i = 0; i < list.words.length; i++) if (list.words[i].id === id) return list.words[i];
    return null;
  }
  // Newly added words are remembered so they show up first in the next game, not lost in a shuffle.
  function markJustAdded(ids) {
    state.justAdded = (state.justAdded || []).filter(function (id) { return ids.indexOf(id) < 0; });
    state.justAdded = ids.concat(state.justAdded);
  }
  function takeJustAdded(list, n) {
    var out = [], seen = {};
    (state.justAdded || []).forEach(function (id) {
      if (out.length >= n || seen[id]) return;
      var w = wordById(list, id);
      if (w) { seen[id] = true; out.push(w); }
    });
    return out;
  }
  function clearJustAdded(ids) {
    if (!ids || !ids.length) return;
    var drop = {};
    ids.forEach(function (id) { drop[id] = true; });
    var next = (state.justAdded || []).filter(function (id) { return !drop[id]; });
    if (next.length === (state.justAdded || []).length) return;
    state.justAdded = next;
    save();
  }
  function pruneJustAdded() {
    var keep = {};
    state.lists.forEach(function (l) { l.words.forEach(function (w) { keep[w.id] = true; }); });
    state.justAdded = (state.justAdded || []).filter(function (id) { return keep[id]; });
  }
  function prog(wordId) {
    var p = state.progress[wordId];
    if (!p) { p = state.progress[wordId] = { level: 0, seen: 0 }; }
    return p;
  }
  function isMastered(w) { var p = state.progress[w.id]; return !!p && p.level >= MASTER_LEVEL; }
  function masteredCount() { return activeList().words.filter(isMastered).length; }

  function addStars(n) {
    var k = dayKey();
    state.days[k] = (state.days[k] || 0) + n;
    save();
    renderTopStats();
  }
  function starsToday() { return state.days[dayKey()] || 0; }
  function streak() {
    var d = new Date(); var count = 0;
    // If no stars yet today, the streak is still alive from yesterday.
    if (!state.days[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (state.days[dayKey(d)] > 0) { count++; d.setDate(d.getDate() - 1); }
    return count;
  }

  // ---------- UI basics ----------
  var toastTimer;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function renderTopStats() {
    $('starsToday').textContent = starsToday();
    $('streakNum').textContent = streak();
  }
  function confetti() {
    var box = $('confetti');
    var colors = ['#FFD54F', '#5B3CC4', '#1B7A3A', '#C2410C', '#1D5FB8', '#C2185B', '#4FC3F7', '#81C784'];
    for (var i = 0; i < 90; i++) {
      var c = el('i');
      c.style.left = (Math.random() * 100) + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = (2 + Math.random() * 1.8) + 's';
      c.style.animationDelay = (Math.random() * 0.6) + 's';
      c.style.setProperty('--drift', (Math.random() * 160 - 80) + 'px');
      if (i % 3 === 0) { c.style.width = '12px'; c.style.height = '12px'; c.style.borderRadius = '50%'; }
      box.appendChild(c);
    }
    setTimeout(function () { box.innerHTML = ''; }, 4600);
  }

  // ---------- voice: recorded clips first, then the clearest device voice ----------
  var canSpeak = !!window.speechSynthesis && typeof window.speechSynthesis.speak === 'function' && typeof window.SpeechSynthesisUtterance === 'function';
  function slug(w) { return String(w).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  // Natural-voice recordings (en-US-JennyNeural) shipped in audio/ for the starter words.
  // A meaning/sentence clip is only used while the text still matches what was recorded.
  var RECORDED = {};
  STARTER.forEach(function (s) { RECORDED[slug(s[0])] = { m: s[1], s: s[2] }; });
  var DEFAULT_RATE = 0.8;
  function voicePrefs() { if (!state.voice) state.voice = { name: '', rate: DEFAULT_RATE }; return state.voice; }

  var NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|grandma|grandpa|eddy|flo\b|reed|rocko|sandy|shelley|hysterical/i;
  function voiceScore(v) {
    var s = 0, n = v.name || '', lang = (v.lang || '').replace('_', '-');
    if (/^en-US/i.test(lang)) s += 50; else if (/^en/i.test(lang)) s += 20; else return -1000;
    if (/premium/i.test(n)) s += 45;
    if (/enhanced/i.test(n)) s += 40;
    if (/neural|natural/i.test(n)) s += 40;
    if (/google us english/i.test(n)) s += 35;
    if (/samantha|ava|allison|aria|jenny|zoe|susan|nicky|evan|nathan|joelle|noelle|emma|michelle/i.test(n)) s += 20;
    if (/microsoft/i.test(n) && /online/i.test(n)) s += 10;
    if (/compact|espeak/i.test(n)) s -= 40;
    if (NOVELTY.test(n)) s -= 200;
    return s;
  }
  var voiceList = [];
  function loadVoices() {
    if (!canSpeak) return;
    try {
      voiceList = (window.speechSynthesis.getVoices() || [])
        .filter(function (v) { return /^en/i.test(v.lang || ''); })
        .sort(function (a, b) { return voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name); });
    } catch (e) { voiceList = []; }
    if (typeof onVoicesLoaded === 'function') onVoicesLoaded();
  }
  var onVoicesLoaded = null;
  function chosenVoice() {
    var name = voicePrefs().name;
    if (name) { for (var i = 0; i < voiceList.length; i++) if (voiceList[i].name === name) return voiceList[i]; }
    return voiceList.filter(function (v) { return voiceScore(v) > 0; })[0] || voiceList[0] || null;
  }

  // Parent recordings (IndexedDB), loaded at start into blob URLs keyed by word id.
  var myClips = {};
  var player = (typeof Audio === 'function') ? new Audio() : null;
  if (player) player.preload = 'auto';
  var playToken = 0, playLog = [];
  function stopVoice() {
    playToken++;
    if (player) { try { player.onended = player.onerror = null; player.pause(); } catch (e) {} }
    if (canSpeak) { try { window.speechSynthesis.cancel(); } catch (e) {} }
  }
  function ttsOne(text, tok, done) {
    if (!canSpeak || !text) { done(false); return; }
    var finished = false;
    function fin(ok) { if (finished) return; finished = true; clearTimeout(guard); if (tok === playToken) done(ok); }
    var guard = setTimeout(function () { fin(true); }, 2500 + text.length * 150); // some browsers never fire onend
    try {
      var u = new SpeechSynthesisUtterance(text);
      var v = chosenVoice();
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
      u.rate = voicePrefs().rate || DEFAULT_RATE; u.pitch = 1; u.volume = 1;
      u.onend = function () { fin(true); };
      u.onerror = function () { fin(false); };
      playLog.push(['tts', text]);
      window.speechSynthesis.speak(u);
    } catch (e) { fin(false); }
  }
  function clipOne(src, tok, done) {
    if (!player) { done(false); return; }
    var finished = false;
    function fin(ok) { if (finished) return; finished = true; clearTimeout(guard); if (tok === playToken) done(ok); }
    var guard = setTimeout(function () { fin(false); }, 8000);
    player.onended = function () { fin(true); };
    player.onerror = function () { fin(false); };
    try {
      player.src = src;
      // Recorded clips are made at a calm pace; the speed slider nudges them too.
      player.playbackRate = Math.max(0.7, Math.min(1.25, (voicePrefs().rate || DEFAULT_RATE) / DEFAULT_RATE));
      playLog.push(['clip', src]);
      var p = player.play();
      if (p && p.catch) p.catch(function () { fin(false); });
    } catch (e) { fin(false); }
  }
  // items: {src, text} (clip with spoken fallback), {text} (device voice), or {gap: ms}
  function playPlan(items, onFail) {
    stopVoice();
    var tok = playToken, i = 0, anyFail = false;
    function next() {
      if (tok !== playToken) return;
      if (i >= items.length) { if (anyFail && onFail) onFail(); return; }
      var it = items[i++];
      if (it.gap) { setTimeout(next, it.gap); return; }
      if (it.src) {
        clipOne(it.src, tok, function (ok) {
          if (ok) return next();
          ttsOne(it.text, tok, function (ok2) { if (!ok2) anyFail = true; next(); });
        });
        return;
      }
      ttsOne(it.text, tok, function (ok) { if (!ok) anyFail = true; next(); });
    }
    next();
  }
  function wordItem(w) {
    if (myClips[w.id]) return { src: myClips[w.id], text: w.word };
    if (RECORDED[slug(w.word)]) return { src: 'audio/' + slug(w.word) + '.mp3', text: w.word };
    return { text: w.word };
  }
  function extraItem(w, kind) { // kind 'm' (meaning) or 's' (sentence)
    var text = kind === 'm' ? w.meaning : w.sentence;
    var r = RECORDED[slug(w.word)];
    if (r && clean(r[kind]) === clean(text)) return { src: 'audio/' + slug(w.word) + '-' + kind + '.mp3', text: text };
    return { text: text };
  }
  function hasAudio(w) { return canSpeak || !!myClips[w.id] || !!RECORDED[slug(w.word)]; }
  function sayWord(w, twice, onFail) {
    var it = wordItem(w);
    playPlan(twice ? [it, { gap: 700 }, it] : [it], onFail);
  }
  function sayMeaning(w) { playPlan([wordItem(w), { gap: 500 }, extraItem(w, 'm')]); }
  function saySentence(w) {
    var it = wordItem(w);
    playPlan(w.sentence ? [it, { gap: 500 }, extraItem(w, 's'), { gap: 600 }, it] : [it]);
  }
  // Plain device speech (used by "Test voice").
  function speak(text) { playPlan([{ text: text }]); }

  // ---------- parent voice recordings (IndexedDB) ----------
  var canRecord = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.indexedDB);
  var dbp = null;
  function db() {
    if (!window.indexedDB) return Promise.reject(new Error('no idb'));
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open('wordWizardAudio', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('clips'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function idb(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction('clips', mode), st = tx.objectStore('clips'), out = fn(st);
        tx.oncomplete = function () { res(out && out.result); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function loadClips() {
    if (!window.indexedDB) return Promise.resolve();
    return db().then(function (d) {
      return new Promise(function (res) {
        var tx = d.transaction('clips', 'readonly'), req = tx.objectStore('clips').openCursor();
        req.onsuccess = function () {
          var c = req.result;
          if (c) { if (c.value instanceof Blob) myClips[c.key] = URL.createObjectURL(c.value); c.continue(); } else res();
        };
        req.onerror = function () { res(); };
      });
    }).catch(function () {});
  }
  function saveClip(id, blob) {
    return idb('readwrite', function (st) { return st.put(blob, id); }).then(function () {
      if (myClips[id]) URL.revokeObjectURL(myClips[id]);
      myClips[id] = URL.createObjectURL(blob);
    });
  }
  function deleteClip(id) {
    if (myClips[id]) { URL.revokeObjectURL(myClips[id]); delete myClips[id]; }
    if (!window.indexedDB) return Promise.resolve();
    return idb('readwrite', function (st) { return st.delete(id); }).catch(function () {});
  }
  var rec = null, freshRec = {};
  function startRecording(id, onState) {
    if (!canRecord) { toast('This browser can\u2019t record. Try Safari or Chrome.'); return; }
    if (rec) { rec.stop(); return; }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
      var types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
      var type = types.filter(function (t) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0];
      var mr, chunks = [];
      try { mr = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream); }
      catch (e) { stream.getTracks().forEach(function (t) { t.stop(); }); toast('Recording didn\u2019t start. Try again.'); return; }
      rec = mr;
      var autoStop = setTimeout(function () { if (mr.state !== 'inactive') mr.stop(); }, 4000);
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () {
        clearTimeout(autoStop); rec = null;
        stream.getTracks().forEach(function (t) { t.stop(); });
        var blob = new Blob(chunks, { type: mr.mimeType || type || 'audio/webm' });
        if (blob.size < 500) { onState('idle'); toast('That was too short. Tap Record and say the word.'); return; }
        saveClip(id, blob).then(function () { freshRec[id] = true; onState('saved'); toast('Saved your voice!'); playPlan([{ src: myClips[id] }]); })
          .catch(function () { onState('idle'); toast('Could not save the recording.'); });
      };
      mr.start();
      onState('recording');
    }).catch(function () { onState('idle'); toast('Microphone not allowed. Check the browser\u2019s mic permission.'); });
  }

  // ---------- routing ----------
  var VIEWS = ['home', 'flash', 'match', 'spell', 'progress', 'parent'];
  var parentUnlocked = false;
  function route() {
    var name = (location.hash || '#home').slice(1);
    if (VIEWS.indexOf(name) < 0) name = 'home';
    if (name !== 'match') stopTimer();
    $('confetti').innerHTML = '';
    if (name !== 'spell' && sp) { clearTimeout(sp.timer); sp = null; }
    stopVoice();
    VIEWS.forEach(function (v) { $('view-' + v).hidden = v !== name; });
    window.scrollTo(0, 0);
    if (name === 'home') renderHome();
    if (name === 'flash') startFlash();
    if (name === 'match') newMatch();
    if (name === 'spell') { startSpell(); return; }
    if (name === 'progress') renderProgress();
    if (name === 'parent') openParent();
    var h = $('view-' + name).querySelector('h1');
    if (h) { h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); } }
  }

  // ---------- home ----------
  function renderHome() {
    var l = activeList();
    $('homeListName').textContent = l.name;
    $('homeWordCount').textContent = l.words.length;
    $('homeMastered').textContent = masteredCount();
    renderTopStats();
  }

  // ---------- flashcards ----------
  var current = null, lastId = null, flashCount = 0;
  var CHEERS_KNOW = ['Awesome! 🌟', 'You got it! 🎉', 'Super smart! 🧠', 'Way to go! 🚀', 'Nice work! 👏'];
  var CHEERS_LEARN = ['Good practice! It will come back soon. 💪', 'Keep going, you\u2019re learning! 🌱', 'That\u2019s how brains grow! 🧠'];

  function pickWord() {
    var words = activeList().words;
    if (!words.length) return null;
    if (words.length === 1) return words[0];
    // A word just added by a grown-up comes first, so they can tell it worked.
    var fresh = takeJustAdded(activeList(), words.length);
    for (var f = 0; f < fresh.length; f++) if (fresh[f].id !== lastId) return fresh[f];
    // Still-learning words come back much more often than mastered ones.
    var weights = { 0: 6, 1: 4, 2: 2 };
    var pool = words.filter(function (w) { return w.id !== lastId; });
    var total = 0;
    var ws = pool.map(function (w) {
      var p = state.progress[w.id];
      var lvl = p ? p.level : 0;
      var wt = lvl >= MASTER_LEVEL ? 1 : weights[lvl];
      if (!p || !p.seen) wt += 2; // brand-new words get a boost
      total += wt; return wt;
    });
    var r = Math.random() * total;
    for (var i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }
  function setFlipped(on) {
    var c = $('card');
    c.classList.toggle('flipped', on);
    c.setAttribute('aria-label', on
      ? current.word + ' means: ' + current.meaning + (current.sentence ? '. Example: ' + current.sentence : '') + '. Tap to flip back.'
      : 'Word: ' + current.word + '. Tap to see what it means.');
  }
  function renderDots(container, level) {
    container.innerHTML = '';
    var d = el('span', 'dots');
    for (var i = 0; i < MASTER_LEVEL; i++) d.appendChild(el('span', 'dot' + (i < level ? ' on' : '')));
    container.appendChild(d);
    container.setAttribute('aria-label', level >= MASTER_LEVEL ? 'Mastered' : level + ' of ' + MASTER_LEVEL + ' toward mastered');
  }
  function showCard(w) {
    current = w; lastId = w.id;
    var c = $('card');
    c.classList.add('noanim'); // flip back instantly so the next meaning is never peeked
    c.classList.remove('flipped');
    $('cardWord').textContent = w.word;
    $('cardWordBack').textContent = w.word;
    $('cardMeaning').textContent = w.meaning;
    $('cardSentence').textContent = w.sentence ? '\u201C' + w.sentence + '\u201D' : '';
    setFlipped(false);
    $('speakBtn').hidden = !hasAudio(w);
    renderDots($('flashMastery'), Math.min(prog(w.id).level, MASTER_LEVEL));
    $('flashCount').textContent = 'Cards today: ' + flashCount;
  }
  function startFlash() {
    var words = activeList().words;
    $('flashEmpty').hidden = words.length > 0;
    $('flashArea').hidden = words.length === 0;
    $('flashCheer').textContent = '';
    if (words.length) showCard(pickWord());
  }
  function answer(knewIt) {
    if (!current) return;
    var p = prog(current.id);
    var wasMastered = p.level >= MASTER_LEVEL;
    p.seen = (p.seen || 0) + 1;
    p.level = knewIt ? Math.min(p.level + 1, MASTER_LEVEL) : 0;
    clearJustAdded([current.id]);
    flashCount++;
    var msg;
    if (knewIt) {
      msg = CHEERS_KNOW[Math.floor(Math.random() * CHEERS_KNOW.length)];
      if (!wasMastered && p.level >= MASTER_LEVEL) { msg = 'You mastered \u201C' + current.word + '\u201D! 🏆 +3 stars'; confetti(); addStars(3); }
    } else {
      msg = CHEERS_LEARN[Math.floor(Math.random() * CHEERS_LEARN.length)];
    }
    addStars(1); // a star for every card practiced
    $('flashCheer').textContent = msg;
    showCard(pickWord());
  }

  // ---------- match game ----------
  var mState = null, timerId = null;
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function bestKey(n) { return state.activeId + ':' + n; }
  function newMatch() {
    stopTimer();
    var words = activeList().words;
    $('matchEmpty').hidden = words.length >= 2;
    $('matchArea').hidden = words.length < 2;
    if (words.length < 2) return;
    var n = Math.min(MATCH_SIZE, words.length);
    var fresh = takeJustAdded(activeList(), n);
    var rest = words.filter(function (w) { return !fresh.some(function (f) { return f.id === w.id; }); });
    var pick = fresh.concat(shuffle(rest)).slice(0, n);
    mState = { pairs: pick, sel: null, left: pick.length, start: 0, mistakes: 0, done: false };
    $('matchDone').hidden = true;
    $('matchBoard').hidden = false;
    $('matchHelp').hidden = false;
    $('timer').textContent = '0.0';
    var b = state.best[bestKey(pick.length)];
    $('bestTime').textContent = b ? fmtTime(b) : '—';
    var cw = $('colWords'), cm = $('colMeanings');
    cw.innerHTML = ''; cm.innerHTML = '';
    shuffle(pick).forEach(function (w) { cw.appendChild(makeTile(w, 'word', w.word)); });
    shuffle(pick).forEach(function (w) { cm.appendChild(makeTile(w, 'meaning', w.meaning)); });
  }
  function makeTile(w, kind, text) {
    var t = el('button', 'tile ' + kind, text);
    t.type = 'button';
    t.dataset.id = w.id; t.dataset.kind = kind;
    t.setAttribute('aria-pressed', 'false');
    t.addEventListener('click', function () { tapTile(t); });
    return t;
  }
  function startTimer() {
    mState.start = performance.now();
    timerId = setInterval(function () {
      $('timer').textContent = ((performance.now() - mState.start) / 1000).toFixed(1);
    }, 100);
  }
  function tapTile(t) {
    if (!mState || mState.done || t.classList.contains('matched')) return;
    if (!mState.start) startTimer();
    var sel = mState.sel;
    if (!sel || sel === t) {
      if (sel === t) { t.classList.remove('selected'); t.setAttribute('aria-pressed', 'false'); mState.sel = null; return; }
      t.classList.add('selected'); t.setAttribute('aria-pressed', 'true'); mState.sel = t; return;
    }
    if (sel.dataset.kind === t.dataset.kind) { // switch choice within the same column
      sel.classList.remove('selected'); sel.setAttribute('aria-pressed', 'false');
      t.classList.add('selected'); t.setAttribute('aria-pressed', 'true'); mState.sel = t; return;
    }
    sel.classList.remove('selected'); sel.setAttribute('aria-pressed', 'false');
    mState.sel = null;
    if (sel.dataset.id === t.dataset.id) {
      [sel, t].forEach(function (x) { x.classList.add('matched'); x.disabled = true; });
      clearJustAdded([sel.dataset.id]);
      mState.left--;
      $('matchLive').textContent = 'Match!';
      if (mState.left === 0) finishMatch();
    } else {
      mState.mistakes++;
      [sel, t].forEach(function (x) {
        x.classList.remove('wrong'); void x.offsetWidth; x.classList.add('wrong');
        setTimeout(function () { x.classList.remove('wrong'); }, 450);
      });
      $('matchLive').textContent = 'Not quite, try again.';
    }
  }
  function finishMatch() {
    stopTimer();
    mState.done = true;
    var ms = performance.now() - mState.start;
    $('timer').textContent = (ms / 1000).toFixed(1);
    var k = bestKey(mState.pairs.length);
    var prev = state.best[k];
    var isBest = !prev || ms < prev;
    if (isBest) state.best[k] = Math.round(ms);
    addStars(5);
    $('bestTime').textContent = fmtTime(state.best[k]);
    $('doneMsg').textContent = isBest && prev ? 'New best time! 🏅🎉' : 'You did it! 🎉';
    $('doneTime').textContent = 'Time: ' + fmtTime(ms) + (mState.mistakes ? ' · ' + mState.mistakes + ' oops' : ' · no mistakes!') + ' · +5 stars ⭐';
    $('matchHelp').hidden = true;
    $('matchDone').hidden = false;
    confetti();
    save();
    setTimeout(function () {
      $('matchDone').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('playAgainBtn').focus({ preventScroll: true });
    }, 50);
  }

  // ---------- sounds (generated, no files) ----------
  var actx = null;
  function audio() {
    try {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        actx = new AC();
      }
      if (actx.state === 'suspended') actx.resume();
      return actx;
    } catch (e) { return null; }
  }
  function tone(ctx, type, freq, start, dur, vol, freqEnd) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, start);
    if (freqEnd) o.frequency.linearRampToValueAtTime(freqEnd, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
    g.gain.setValueAtTime(vol, start + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(start); o.stop(start + dur + 0.05);
  }
  function chime() {
    var ctx = audio(); if (!ctx) return;
    var t = ctx.currentTime + 0.01;
    [659.25, 783.99, 1046.5].forEach(function (f, i) { tone(ctx, 'sine', f, t + i * 0.11, 0.28, 0.25); });
  }
  function buzz() {
    var ctx = audio(); if (!ctx) return;
    var t = ctx.currentTime + 0.01;
    tone(ctx, 'sawtooth', 120, t, 0.42, 0.18, 95);
    tone(ctx, 'square', 60, t, 0.42, 0.08);
  }

  // ---------- hear & spell ----------
  var SPELL_ROUND = 10;
  var sp = null;
  function spellRec(id) {
    var r = state.spell[id];
    if (!r) r = state.spell[id] = { level: 0, right: 0, wrong: 0 };
    return r;
  }
  function pickSpellRound() {
    var words = activeList().words.slice();
    var n = Math.min(SPELL_ROUND, words.length), out = [];
    // Newly added words go first in the round so a grown-up can hear that they landed.
    var fresh = takeJustAdded(activeList(), n);
    fresh.forEach(function (w) {
      out.push(w);
      words = words.filter(function (x) { return x.id !== w.id; });
    });
    // Weighted pick without repeats: missed words come back more often.
    var weights = { 0: 6, 1: 4, 2: 2 };
    while (out.length < n) {
      var total = 0;
      var ws = words.map(function (w) {
        var r = state.spell[w.id];
        var wt = !r ? 5 : (r.level >= 3 ? 1 : weights[r.level]);
        if (r && r.wrong > r.right) wt += 2;
        total += wt; return wt;
      });
      var x = Math.random() * total, k = words.length - 1;
      for (var i = 0; i < words.length; i++) { x -= ws[i]; if (x <= 0) { k = i; break; } }
      out.push(words.splice(k, 1)[0]);
    }
    return out;
  }
  function spellSpeak(w, twice, delay) {
    var mine = sp;
    setTimeout(function () { if (sp && sp === mine) sayWord(w, twice, showClue); }, delay || 0);
  }
  function showClue() { if (sp && sp.phase !== 'done') { $('spellNoVoice').hidden = false; } }
  function startSpell() {
    clearTimeout(sp && sp.timer);
    var words = activeList().words;
    $('spellEmpty').hidden = words.length > 0;
    $('spellArea').hidden = words.length === 0;
    if (!words.length) { sp = null; return; }
    sp = { queue: pickSpellRound(), idx: 0, score: 0, missed: [], phase: 'answer', timer: null };
    $('spellEnd').hidden = true;
    $('spellPlay').hidden = false;
    showSpellWord();
  }
  function spellWord() { return sp.queue[sp.idx]; }
  function showSpellWord() {
    var w = spellWord();
    sp.phase = 'answer';
    var inp = $('spellInput');
    inp.value = ''; inp.classList.remove('ok', 'bad');
    inp.setAttribute('aria-invalid', 'false');
    $('spellFeedback').innerHTML = '';
    $('spellActionBtn').textContent = 'Check';
    $('spellActionBtn').classList.remove('next');
    $('spellCount').textContent = 'Word ' + (sp.idx + 1) + ' of ' + sp.queue.length;
    $('spellScore').textContent = '⭐ ' + sp.score;
    var audible = hasAudio(w);
    $('spellHear').hidden = !audible;
    $('spellNoVoice').hidden = audible;
    $('hearSentenceBtn').hidden = !w.sentence;
    $('spellClue').textContent = w.meaning;
    try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); }
    if (audible) spellSpeak(w, true, 250);
  }
  function lcsMarks(a, b) {
    // Marks which letters of a (her try) and b (correct word) line up, so the differences can be highlighted.
    var n = a.length, m = b.length, i, j, dp = [];
    for (i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var ma = new Array(n).fill(false), mb = new Array(m).fill(false);
    i = 0; j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { ma[i] = mb[j] = true; i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
    }
    return { a: ma, b: mb };
  }
  function letters(text, marks, cls) {
    var span = el('span', 'fb-word');
    for (var i = 0; i < text.length; i++) span.appendChild(marks[i] ? document.createTextNode(text[i]) : el('span', cls, text[i]));
    return span;
  }
  function spellAction() {
    if (!sp) return;
    if (sp.phase === 'answer') checkSpelling();
    else if (sp.phase === 'ok' || sp.phase === 'wrong') nextSpell();
  }
  function checkSpelling() {
    var inp = $('spellInput');
    var tryText = inp.value.trim();
    if (!tryText) { toast('Type the word first, then press Check.'); inp.focus(); return; }
    var w = spellWord();
    var p = prog(w.id), r = spellRec(w.id);
    p.seen = (p.seen || 0) + 1;
    clearJustAdded([w.id]);
    var fb = $('spellFeedback'); fb.innerHTML = '';
    sp.shown = inp.value;
    if (tryText.toLowerCase() === w.word.trim().toLowerCase()) {
      sp.phase = 'ok'; sp.score++;
      r.right++; r.level = Math.min(r.level + 1, MASTER_LEVEL);
      var wasMastered = p.level >= MASTER_LEVEL;
      p.level = Math.min(p.level + 1, MASTER_LEVEL);
      inp.classList.add('ok');
      chime();
      var msg = ['Correct! 🎉', 'You spelled it! 🌟', 'Perfect! ✅', 'Super speller! 🚀'][Math.floor(Math.random() * 4)];
      if (!wasMastered && p.level >= MASTER_LEVEL) { msg = 'Correct! You mastered \u201C' + w.word + '\u201D! 🏆'; addStars(3); }
      fb.appendChild(el('p', 'fb-ok', msg + ' +1 ⭐'));
      addStars(1);
      $('spellScore').textContent = '⭐ ' + sp.score;
      $('spellActionBtn').textContent = 'Next ▶';
      $('spellActionBtn').classList.add('next');
      sp.timer = setTimeout(nextSpell, 1100);
    } else {
      sp.phase = 'wrong';
      r.wrong++; r.level = 0; p.level = 0;
      sp.missed.push({ word: w.word, tried: tryText, meaning: w.meaning });
      inp.classList.remove('bad'); void inp.offsetWidth; inp.classList.add('bad');
      inp.setAttribute('aria-invalid', 'true');
      buzz();
      if (navigator.vibrate) { try { navigator.vibrate(250); } catch (e) {} }
      var m = lcsMarks(tryText.toLowerCase(), w.word.toLowerCase());
      var box = el('div', 'fb-box');
      var row1 = el('p', 'fb-row fb-try'); row1.appendChild(el('span', 'fb-label', 'You typed:'));
      row1.appendChild(letters(tryText, m.a, 'extra'));
      var row2 = el('p', 'fb-row fb-right'); row2.appendChild(el('span', 'fb-label', 'Correct spelling:'));
      row2.appendChild(letters(w.word, m.b, 'miss'));
      box.appendChild(row2); box.appendChild(row1);
      box.appendChild(el('p', 'fb-hint', 'Yellow letters are the tricky part. Tap Next or press Enter.'));
      fb.appendChild(box);
      $('spellActionBtn').textContent = 'Next ▶';
      $('spellActionBtn').classList.add('next');
      spellSpeak(w, false, 550);
      save();
    }
    inp.focus({ preventScroll: true });
  }
  function nextSpell() {
    if (!sp) return;
    clearTimeout(sp.timer); sp.timer = null;
    sp.idx++;
    if (sp.idx >= sp.queue.length) finishSpell(); else showSpellWord();
  }
  function finishSpell() {
    sp.phase = 'done';
    var total = sp.queue.length, score = sp.score;
    var prev = state.spellBest[state.activeId];
    var better = !prev || score / total > prev.score / prev.total || (score / total === prev.score / prev.total && total > prev.total);
    if (better) state.spellBest[state.activeId] = { score: score, total: total };
    save();
    $('spellPlay').hidden = true;
    $('spellEnd').hidden = false;
    $('spellFinal').textContent = score + '/' + total;
    var ratio = score / total;
    $('spellEndMsg').textContent = ratio === 1 ? 'Perfect spelling! 🏆' : ratio >= 0.7 ? 'Great spelling! 🎉' : 'Nice try! Keep practicing 💪';
    $('spellBestMsg').textContent = better && prev ? 'New best score! 🏅' : (prev && !better ? 'Best: ' + prev.score + '/' + prev.total : '');
    var ul = $('spellMissed'); ul.innerHTML = '';
    sp.missed.forEach(function (x) {
      var li = el('li'); li.appendChild(el('b', '', x.word));
      li.appendChild(el('span', '', 'You typed \u201C' + x.tried + '\u201D \u00B7 ' + x.meaning));
      ul.appendChild(li);
    });
    $('spellMissedWrap').hidden = !sp.missed.length;
    if (ratio >= 0.7) { confetti(); chime(); }
    setTimeout(function () { $('spellAgainBtn').focus({ preventScroll: true }); }, 50);
  }
  function wireSpell() {
    $('spellForm').addEventListener('submit', function (e) { e.preventDefault(); spellAction(); });
    $('spellInput').addEventListener('input', function () {
      // After Check, the box is frozen until Next so a stray key can't erase the answer.
      if (sp && sp.phase !== 'answer') this.value = sp.shown;
    });
    $('hearAgainBtn').addEventListener('click', function () { if (sp && sp.phase !== 'done') sayWord(spellWord(), false, showClue); $('spellInput').focus({ preventScroll: true }); });
    $('hearSentenceBtn').addEventListener('click', function () {
      if (!sp || sp.phase === 'done') return;
      saySentence(spellWord());
      $('spellInput').focus({ preventScroll: true });
    });
    // Keep the phone keyboard up: buttons don't steal focus from the text box.
    ['hearAgainBtn', 'hearSentenceBtn', 'spellActionBtn'].forEach(function (id) {
      $(id).addEventListener('mousedown', function (e) { e.preventDefault(); });
    });
    $('spellAgainBtn').addEventListener('click', startSpell);
  }

  // ---------- progress ----------
  function renderProgress() {
    renderTopStats();
    var l = activeList();
    $('pStars').textContent = starsToday();
    $('pStreak').textContent = streak();
    $('pMastered').textContent = masteredCount() + '/' + l.words.length;
    var bests = Object.keys(state.best).filter(function (k) { return k.indexOf(state.activeId + ':') === 0; })
      .map(function (k) { return state.best[k]; });
    $('pBest').textContent = bests.length ? fmtTime(Math.min.apply(null, bests)) : '—';
    var sb = state.spellBest[state.activeId];
    $('pSpell').textContent = sb ? sb.score + '/' + sb.total : '—';

    var wc = $('weekChart'); wc.innerHTML = '';
    var names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var vals = [], max = 1;
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var v = state.days[dayKey(d)] || 0; max = Math.max(max, v);
      vals.push({ d: d, v: v, today: i === 0 });
    }
    vals.forEach(function (x) {
      var col = el('div', 'wday' + (x.today ? ' today' : ''));
      col.setAttribute('aria-label', names[x.d.getDay()] + ': ' + x.v + ' stars');
      col.appendChild(el('span', 'wnum', x.v ? String(x.v) : ''));
      var bar = el('span', 'wbar'); bar.style.height = Math.max(4, Math.round((x.v / max) * 90)) + 'px';
      col.appendChild(bar);
      col.appendChild(el('span', 'wlabel', x.today ? 'Today' : names[x.d.getDay()]));
      wc.appendChild(col);
    });

    var ul = $('wordProgress'); ul.innerHTML = '';
    l.words.slice().sort(function (a, b) { return a.word.localeCompare(b.word); }).forEach(function (w) {
      var li = el('li');
      li.appendChild(el('span', 'wp-word', w.word + (isMastered(w) ? ' 🏆' : '')));
      var dots = el('span');
      renderDots(dots, Math.min((state.progress[w.id] || {}).level || 0, MASTER_LEVEL));
      li.appendChild(dots);
      ul.appendChild(li);
    });
    if (!l.words.length) ul.appendChild(el('li', '', 'No words yet.'));
  }

  // ---------- parent ----------
  function openParent() {
    var locked = !!state.pin && !parentUnlocked;
    $('pinGate').hidden = !locked;
    $('parentBody').hidden = locked;
    $('pinError').textContent = '';
    if (locked) { $('pinEntry').value = ''; setTimeout(function () { $('pinEntry').focus(); }, 30); return; }
    renderParent();
  }
  function tryPin() {
    if ($('pinEntry').value === state.pin) { parentUnlocked = true; openParent(); }
    else { $('pinError').textContent = 'That PIN is not right. Try again.'; $('pinEntry').value = ''; }
  }
  function renderParent() {
    renderVoiceSettings();
    renderRecBox();
    $('noSpeechNote').hidden = canSpeak;
    var sel = $('listSelect'); sel.innerHTML = '';
    state.lists.forEach(function (l) {
      var o = el('option', '', l.name + ' (' + l.words.length + ')'); o.value = l.id;
      if (l.id === state.activeId) o.selected = true;
      sel.appendChild(o);
    });
    $('deleteListBtn').disabled = state.lists.length < 2;
    var l = activeList();
    if (!$('editId').value) $('addTitle').textContent = 'Add a word to \u201C' + l.name + '\u201D';
    var note = 'Kids practice \u201C' + l.name + '\u201D (' + l.words.length + ' word' + (l.words.length === 1 ? '' : 's') + '). Words you add go into this list and come up first next time you play.';
    if (state.lists.length > 1) note = 'Kids practice \u201C' + l.name + '\u201D until you switch lists above. Words you add go into this list only, not the others.';
    $('listPlayNote').textContent = note;
    $('wordCount').textContent = l.words.length;
    var ul = $('wordAdmin'); ul.innerHTML = '';
    if (!l.words.length) ul.appendChild(el('li', 'note', 'No words yet. Add some above or paste a list below.'));
    l.words.forEach(function (w) {
      var li = el('li');
      var txt = el('div', 'wa-text');
      txt.appendChild(el('div', 'wa-word', w.word));
      if (myClips[w.id]) txt.appendChild(el('div', 'wa-mic', '🎙️ your voice'));
      txt.appendChild(el('div', 'wa-meaning', w.meaning + (w.sentence ? ' \u2014 \u201C' + w.sentence + '\u201D' : '')));
      li.appendChild(txt);
      var btns = el('div', 'wa-btns');
      var e = el('button', 'icon-btn', '✏️'); e.type = 'button'; e.setAttribute('aria-label', 'Edit ' + w.word);
      e.addEventListener('click', function () { startEdit(w); });
      var d = el('button', 'icon-btn', '🗑️'); d.type = 'button'; d.setAttribute('aria-label', 'Delete ' + w.word);
      d.addEventListener('click', function () {
        if (!confirm('Delete \u201C' + w.word + '\u201D?')) return;
        l.words = l.words.filter(function (x) { return x.id !== w.id; });
        delete state.progress[w.id]; delete state.spell[w.id]; deleteClip(w.id);
        pruneJustAdded();
        if ($('editId').value === w.id) resetForm();
        save(); renderParent(); toast('Deleted ' + w.word);
      });
      btns.appendChild(e); btns.appendChild(d); li.appendChild(btns);
      ul.appendChild(li);
    });
  }
  function resetForm() {
    $('wordForm').reset(); $('editId').value = '';
    $('addTitle').textContent = 'Add a word to \u201C' + activeList().name + '\u201D'; $('saveWordBtn').textContent = 'Add word';
    $('cancelEditBtn').hidden = true;
    if (rec) rec.stop();
    freshRec = {};
    renderRecBox();
  }
  function startEdit(w) {
    $('editId').value = w.id; $('fWord').value = w.word; $('fMeaning').value = w.meaning; $('fSentence').value = w.sentence || '';
    $('addTitle').textContent = 'Edit \u201C' + w.word + '\u201D'; $('saveWordBtn').textContent = 'Save changes';
    $('cancelEditBtn').hidden = false;
    $('addTitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('fWord').focus({ preventScroll: true });
    renderRecBox();
  }
  function hasWord(l, word, exceptId) {
    var k = word.toLowerCase();
    return l.words.some(function (x) { return x.word.toLowerCase() === k && x.id !== exceptId; });
  }
  function submitWord(ev) {
    ev.preventDefault();
    var l = activeList();
    var word = clean($('fWord').value, 40), meaning = clean($('fMeaning').value, 160), sentence = clean($('fSentence').value, 200);
    if (!word || !meaning) { toast('Please type a word and a meaning.'); return; }
    var id = $('editId').value;
    if (hasWord(l, word, id)) { toast('\u201C' + word + '\u201D is already in this list.'); return; }
    if (id) {
      var w = l.words.filter(function (x) { return x.id === id; })[0];
      if (w) {
        if (w.word.toLowerCase() !== word.toLowerCase()) { delete state.progress[w.id]; delete state.spell[w.id]; if (!freshRec[w.id]) deleteClip(w.id); } // new word = fresh start
        w.word = word; w.meaning = meaning; w.sentence = sentence;
      }
      toast('Saved ' + word);
    } else {
      var nw = { id: uid(), word: word, meaning: meaning, sentence: sentence };
      l.words.push(nw);
      markJustAdded([nw.id]);
      toast('Added ' + word + ' to \u201C' + l.name + '\u201D. It will come up first next time you play.');
    }
    save(); resetForm(); renderParent(); $('fWord').focus();
  }
  function renderRecBox() {
    var id = $('editId').value;
    $('recBox').hidden = !(canRecord && id);
    $('recTip').hidden = !(canRecord && !id);
    if (!id) return;
    var has = !!myClips[id];
    $('recPlayBtn').hidden = !has; $('recDelBtn').hidden = !has;
    if (!rec) { $('recBtn').textContent = has ? '🎙️ Record again' : '🎙️ Record'; $('recBtn').classList.remove('recording'); }
  }
  function renderVoiceSettings() {
    var vp = voicePrefs();
    var sel = $('voiceSelect'); sel.innerHTML = '';
    var auto = el('option', '', 'Automatic (clearest available)'); auto.value = ''; sel.appendChild(auto);
    var best = chosenVoice();
    if (best && !vp.name) auto.textContent = 'Automatic: ' + best.name;
    voiceList.filter(function (v) { return voiceScore(v) > -100 || v.name === vp.name; }).forEach(function (v) {
      var o = el('option', '', v.name + ' (' + v.lang + ')' + (voiceScore(v) >= 85 ? ' ★' : ''));
      o.value = v.name; if (v.name === vp.name) o.selected = true; sel.appendChild(o);
    });
    $('voiceControls').hidden = !canSpeak;
    $('testVoiceBtn').hidden = !canSpeak;
    $('rateRange').value = vp.rate || DEFAULT_RATE;
    $('rateVal').textContent = Number(vp.rate || DEFAULT_RATE).toFixed(2);
    $('voiceMsg').textContent = canSpeak && !voiceList.length ? 'No voice list from this browser yet, so its default voice is used.' : '';
  }
  function wireVoiceSettings() {
    $('voiceSelect').addEventListener('change', function () {
      voicePrefs().name = this.value; save();
      speak('enormous. A blue whale is an enormous animal.');
    });
    $('rateRange').addEventListener('input', function () {
      voicePrefs().rate = Number(this.value); $('rateVal').textContent = Number(this.value).toFixed(2);
    });
    $('rateRange').addEventListener('change', function () { save(); });
    $('testVoiceBtn').addEventListener('click', function () {
      var v = chosenVoice();
      $('voiceMsg').textContent = v ? 'Playing: ' + v.name : 'Playing the device’s default voice.';
      speak('enormous. A blue whale is an enormous animal.');
    });
    $('testRecordedBtn').addEventListener('click', function () {
      $('voiceMsg').textContent = 'Playing the recorded voice.';
      sayWord({ id: '-', word: 'enormous' }, false);
    });
    $('recBtn').addEventListener('click', function () {
      var id = $('editId').value; if (!id) return;
      startRecording(id, function (st) {
        if (st === 'recording') { $('recBtn').textContent = '⏹️ Stop'; $('recBtn').classList.add('recording'); }
        else { renderRecBox(); renderParent(); }
      });
    });
    $('recPlayBtn').addEventListener('click', function () { var id = $('editId').value; if (myClips[id]) playPlan([{ src: myClips[id] }]); });
    $('recDelBtn').addEventListener('click', function () {
      var id = $('editId').value;
      deleteClip(id).then(function () { renderRecBox(); renderParent(); toast('Recording removed'); });
    });
  }
  function parseBulk(text) {
    var out = [], bad = 0;
    text.split(/\r?\n/).forEach(function (line) {
      line = line.trim().replace(/^[\-\*\u2022\d]+[.)]?\s+/, ''); // strip "1." or "-" bullets
      if (!line) return;
      var sentence = '';
      var bar = line.indexOf('|');
      if (bar >= 0) { sentence = line.slice(bar + 1); line = line.slice(0, bar); }
      var m = line.match(/^(.+?)\s*(?:\s[-\u2013\u2014]\s|[:=\t]|\s[-\u2013\u2014]|[-\u2013\u2014]\s)\s*(.+)$/);
      if (!m) { bad++; return; }
      var word = clean(m[1], 40), meaning = clean(m[2], 160);
      if (!word || !meaning) { bad++; return; }
      out.push({ word: word, meaning: meaning, sentence: clean(sentence, 200) });
    });
    return { items: out, bad: bad };
  }
  function bulkAdd() {
    var r = parseBulk($('bulkText').value);
    var l = activeList(), added = 0, dup = 0, ids = [];
    r.items.forEach(function (it) {
      if (hasWord(l, it.word)) { dup++; return; }
      var nw = { id: uid(), word: it.word, meaning: it.meaning, sentence: it.sentence };
      l.words.push(nw); added++; ids.push(nw.id);
    });
    if (ids.length) markJustAdded(ids);
    save(); renderParent();
    var msg = 'Added ' + added + ' word' + (added === 1 ? '' : 's') + ' to \u201C' + l.name + '\u201D.';
    if (added) msg += ' They will come up first next time you play.';
    if (dup) msg += ' Skipped ' + dup + ' already in the list.';
    if (r.bad) msg += ' ' + r.bad + ' line' + (r.bad === 1 ? '' : 's') + ' had no \u201C - \u201D between word and meaning.';
    $('bulkResult').textContent = msg;
    if (added) $('bulkText').value = '';
  }

  // ---------- wire up ----------
  function init() {
    state = load();
    save();

    window.addEventListener('hashchange', route);

    $('card').addEventListener('click', function () {
      if (!current) return;
      $('card').classList.remove('noanim');
      setFlipped(!$('card').classList.contains('flipped'));
    });
    $('flipBtn').addEventListener('click', function () { $('card').click(); });
    $('speakBtn').addEventListener('click', function () {
      if (!current) return;
      if ($('card').classList.contains('flipped')) sayMeaning(current); else sayWord(current);
    });
    $('knowBtn').addEventListener('click', function () { answer(true); });
    $('learningBtn').addEventListener('click', function () { answer(false); });

    $('playAgainBtn').addEventListener('click', newMatch);
    wireSpell();

    $('pinGo').addEventListener('click', tryPin);
    $('pinEntry').addEventListener('keydown', function (e) { if (e.key === 'Enter') tryPin(); });
    $('listSelect').addEventListener('change', function () {
      state.activeId = this.value; save(); resetForm(); renderParent(); toast('Now practicing: ' + activeList().name);
    });
    $('newListBtn').addEventListener('click', function () {
      var d = new Date();
      var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      var name = prompt('Name for the new list:', 'Week of ' + months[d.getMonth()] + ' ' + d.getDate());
      name = clean(name, 40);
      if (!name) return;
      var l = { id: uid(), name: name, words: [] };
      state.lists.push(l); state.activeId = l.id; save(); resetForm(); renderParent();
      toast('Made \u201C' + name + '\u201D. Add its words below!');
    });
    $('renameListBtn').addEventListener('click', function () {
      var l = activeList();
      var name = clean(prompt('New name for this list:', l.name), 40);
      if (!name) return;
      l.name = name; save(); renderParent();
    });
    $('deleteListBtn').addEventListener('click', function () {
      if (state.lists.length < 2) { toast('You need at least one list.'); return; }
      var l = activeList();
      if (!confirm('Delete the list \u201C' + l.name + '\u201D and its ' + l.words.length + ' words?')) return;
      l.words.forEach(function (w) { delete state.progress[w.id]; delete state.spell[w.id]; deleteClip(w.id); });
      delete state.spellBest[l.id];
      pruneJustAdded();
      state.lists = state.lists.filter(function (x) { return x.id !== l.id; });
      state.activeId = state.lists[0].id; save(); resetForm(); renderParent(); toast('List deleted');
    });
    $('wordForm').addEventListener('submit', submitWord);
    $('cancelEditBtn').addEventListener('click', resetForm);
    $('bulkAddBtn').addEventListener('click', bulkAdd);
    $('pinSaveBtn').addEventListener('click', function () {
      var v = $('pinSet').value.trim();
      if (v && !/^\d{4}$/.test(v)) { $('settingsMsg').textContent = 'The PIN must be exactly 4 numbers (or blank for no PIN).'; return; }
      state.pin = v; parentUnlocked = true; save(); $('pinSet').value = '';
      $('settingsMsg').textContent = v ? 'PIN saved. You\u2019ll need it to open Grown-ups next time.' : 'PIN removed.';
    });
    $('resetProgressBtn').addEventListener('click', function () {
      if (!confirm('Reset all stars, streaks, best times, spelling scores and mastered words? Word lists stay.')) return;
      state.progress = {}; state.days = {}; state.best = {}; state.spell = {}; state.spellBest = {}; save(); renderTopStats();
      $('settingsMsg').textContent = 'Progress reset.';
    });

    // Lock grown-ups again when the app goes to the background.
    document.addEventListener('visibilitychange', function () { if (document.hidden) parentUnlocked = false; });

    if (canSpeak) {
      loadVoices();
      try {
        if (window.speechSynthesis.addEventListener) window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
        else window.speechSynthesis.onvoiceschanged = loadVoices;
      } catch (e) {}
      setTimeout(loadVoices, 1000); // Safari sometimes loads voices late without an event
    }
    onVoicesLoaded = function () { if (!$('view-parent').hidden && !$('parentBody').hidden) renderVoiceSettings(); };
    loadClips().then(function () { if (!$('view-parent').hidden) renderParent(); });
    wireVoiceSettings();

    route();

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  // expose small bits for testing only
  window.__wordWizard = { parseBulk: parseBulk, getState: function () { return state; }, spellNow: function () { return sp && sp.queue[sp.idx] ? sp.queue[sp.idx].word : null; }, spellQueue: function () { return sp && sp.queue ? sp.queue.map(function (w) { return w.word; }) : []; }, canSpeak: function () { return canSpeak; }, playLog: playLog, voices: function () { return voiceList.map(function (v) { return v.name + ' | ' + v.lang + ' | ' + voiceScore(v); }); }, clips: function () { return Object.keys(myClips); } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
