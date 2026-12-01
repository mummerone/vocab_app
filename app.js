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
    return { version: 1, lists: [list], activeId: list.id, progress: {}, days: {}, best: {}, pin: '' };
  }
  var state;
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && Array.isArray(s.lists)) {
          s.progress = s.progress || {}; s.days = s.days || {}; s.best = s.best || {}; s.pin = s.pin || '';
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

  // ---------- speech ----------
  var canSpeak = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
  function speak(text) {
    if (!canSpeak) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = 0.85; u.pitch = 1.05;
      var voices = window.speechSynthesis.getVoices() || [];
      var v = voices.filter(function (x) { return /^en(-|_)US/i.test(x.lang); })[0] || voices.filter(function (x) { return /^en/i.test(x.lang); })[0];
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  // ---------- routing ----------
  var VIEWS = ['home', 'flash', 'match', 'progress', 'parent'];
  var parentUnlocked = false;
  function route() {
    var name = (location.hash || '#home').slice(1);
    if (VIEWS.indexOf(name) < 0) name = 'home';
    if (name !== 'match') stopTimer();
    $('confetti').innerHTML = '';
    if (canSpeak && name !== 'flash') { try { window.speechSynthesis.cancel(); } catch (e) {} }
    VIEWS.forEach(function (v) { $('view-' + v).hidden = v !== name; });
    window.scrollTo(0, 0);
    if (name === 'home') renderHome();
    if (name === 'flash') startFlash();
    if (name === 'match') newMatch();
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
    renderDots($('flashMastery'), Math.min(prog(w.id).level, MASTER_LEVEL));
    $('flashCount').textContent = 'Cards today: ' + flashCount;
  }
  function startFlash() {
    var words = activeList().words;
    $('flashEmpty').hidden = words.length > 0;
    $('flashArea').hidden = words.length === 0;
    $('speakBtn').hidden = !canSpeak;
    $('flashCheer').textContent = '';
    if (words.length) showCard(pickWord());
  }
  function answer(knewIt) {
    if (!current) return;
    var p = prog(current.id);
    var wasMastered = p.level >= MASTER_LEVEL;
    p.seen = (p.seen || 0) + 1;
    p.level = knewIt ? Math.min(p.level + 1, MASTER_LEVEL) : 0;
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
    var pick = shuffle(words).slice(0, Math.min(MATCH_SIZE, words.length));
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
    var sel = $('listSelect'); sel.innerHTML = '';
    state.lists.forEach(function (l) {
      var o = el('option', '', l.name + ' (' + l.words.length + ')'); o.value = l.id;
      if (l.id === state.activeId) o.selected = true;
      sel.appendChild(o);
    });
    $('deleteListBtn').disabled = state.lists.length < 2;
    var l = activeList();
    $('wordCount').textContent = l.words.length;
    var ul = $('wordAdmin'); ul.innerHTML = '';
    if (!l.words.length) ul.appendChild(el('li', 'note', 'No words yet. Add some above or paste a list below.'));
    l.words.forEach(function (w) {
      var li = el('li');
      var txt = el('div', 'wa-text');
      txt.appendChild(el('div', 'wa-word', w.word));
      txt.appendChild(el('div', 'wa-meaning', w.meaning + (w.sentence ? ' \u2014 \u201C' + w.sentence + '\u201D' : '')));
      li.appendChild(txt);
      var btns = el('div', 'wa-btns');
      var e = el('button', 'icon-btn', '✏️'); e.type = 'button'; e.setAttribute('aria-label', 'Edit ' + w.word);
      e.addEventListener('click', function () { startEdit(w); });
      var d = el('button', 'icon-btn', '🗑️'); d.type = 'button'; d.setAttribute('aria-label', 'Delete ' + w.word);
      d.addEventListener('click', function () {
        if (!confirm('Delete \u201C' + w.word + '\u201D?')) return;
        l.words = l.words.filter(function (x) { return x.id !== w.id; });
        delete state.progress[w.id];
        if ($('editId').value === w.id) resetForm();
        save(); renderParent(); toast('Deleted ' + w.word);
      });
      btns.appendChild(e); btns.appendChild(d); li.appendChild(btns);
      ul.appendChild(li);
    });
  }
  function resetForm() {
    $('wordForm').reset(); $('editId').value = '';
    $('addTitle').textContent = 'Add a word'; $('saveWordBtn').textContent = 'Add word';
    $('cancelEditBtn').hidden = true;
  }
  function startEdit(w) {
    $('editId').value = w.id; $('fWord').value = w.word; $('fMeaning').value = w.meaning; $('fSentence').value = w.sentence || '';
    $('addTitle').textContent = 'Edit \u201C' + w.word + '\u201D'; $('saveWordBtn').textContent = 'Save changes';
    $('cancelEditBtn').hidden = false;
    $('addTitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('fWord').focus({ preventScroll: true });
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
        if (w.word.toLowerCase() !== word.toLowerCase()) delete state.progress[w.id]; // new word = fresh start
        w.word = word; w.meaning = meaning; w.sentence = sentence;
      }
      toast('Saved ' + word);
    } else {
      l.words.push({ id: uid(), word: word, meaning: meaning, sentence: sentence });
      toast('Added ' + word);
    }
    save(); resetForm(); renderParent(); $('fWord').focus();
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
    var l = activeList(), added = 0, dup = 0;
    r.items.forEach(function (it) {
      if (hasWord(l, it.word)) { dup++; return; }
      l.words.push({ id: uid(), word: it.word, meaning: it.meaning, sentence: it.sentence }); added++;
    });
    save(); renderParent();
    var msg = 'Added ' + added + ' word' + (added === 1 ? '' : 's') + '.';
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
      speak($('card').classList.contains('flipped') ? current.word + '. ' + current.meaning : current.word);
    });
    $('knowBtn').addEventListener('click', function () { answer(true); });
    $('learningBtn').addEventListener('click', function () { answer(false); });

    $('playAgainBtn').addEventListener('click', newMatch);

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
      l.words.forEach(function (w) { delete state.progress[w.id]; });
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
      if (!confirm('Reset all stars, streaks, best times and mastered words? Word lists stay.')) return;
      state.progress = {}; state.days = {}; state.best = {}; save(); renderTopStats();
      $('settingsMsg').textContent = 'Progress reset.';
    });

    // Lock grown-ups again when the app goes to the background.
    document.addEventListener('visibilitychange', function () { if (document.hidden) parentUnlocked = false; });

    if (canSpeak && window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = function () {};
    }

    route();

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  // expose small bits for testing only
  window.__wordWizard = { parseBulk: parseBulk, getState: function () { return state; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
