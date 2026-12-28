(() => {
  const COUNT = { 4: 4, 5: 6, 6: 8, 7: 10 };   // words in the crossword for each number of letters
  const MAX = 9;                               // the widest and tallest crossword that stays readable on a phone
  const gridEl = document.getElementById('grid'), wheelEl = document.getElementById('wheel'), typedEl = document.getElementById('typed'), msg = document.getElementById('msg');
  const doneEl = document.getElementById('done'), extraEl = document.getElementById('extra'), solvedEl = document.getElementById('solved');
  const backBtn = document.getElementById('back'), enterBtn = document.getElementById('enter'), mixBtn = document.getElementById('mix'), hintBtn = document.getElementById('hint'), showBtn = document.getElementById('show');
  const ov = MG.overlay(document.querySelector('.stage'));
  if (!ov.win) ov.win = ov.show; // an older shell.js has no celebration: show the plain message

  let size = MG.kids ? 4 : +MG.store.get('lettercross-n') || 5;
  if (!(size >= 4 && size <= 7)) size = 5;
  // plan: { w, h, words: [{ word, cells: [cell number, …] }] }. open: cell numbers whose letter shows. fresh: cells opened by the last move.
  let letters, plan, open, fresh, placed, extra, helped, over, tiles = [];

  const cut = (s, n) => s.match(new RegExp(`.{${n}}`, 'g')) || [];
  const tally = w => { const a = {}; for (const c of w) a[c] = (a[c] || 0) + 1; return a; };
  const fits = (w, have) => { const a = tally(w); return Object.keys(a).every(c => a[c] <= (have[c] || 0)); };

  // The same words as Letter Wheel: none with an S (no dull plurals), and the longer words the shared lists leave out.
  let lists = null;
  function words() {
    if (lists) return lists;
    const familiar = [], real = new Set(), bases = {};
    for (let n = 3; n <= 7; n++) {
      const more = (window.MGWheelWords || {})[n] || ['', ''];
      const [easy, other, rest] = window.MGWords[n].map(s => cut(s.toUpperCase(), n).filter(w => !w.includes('S')));
      const [moreKnown, moreRest] = more.map(s => cut(s.toUpperCase(), n));
      familiar.push(...easy, ...other, ...moreKnown);
      for (const w of [...easy, ...other, ...moreKnown, ...rest, ...moreRest]) real.add(w);
      if (n >= 4) bases[n] = easy;
    }
    return (lists = { familiar, real, bases });
  }

  // Tries to lay out count words, the first one across. Every other word crosses one that is there, and words never
  // touch side by side or lie along each other (ways: the directions in which each square is used).
  function lay(list, count) {
    const at = new Map(), ways = new Set(), put = [], key = (x, y) => x * 100 + y;
    let x0 = 0, y0 = 0, x1 = -1, y1 = 0;
    const add = (word, x, y, down) => {
      [...word].forEach((c, i) => { const k = key(x + (down ? 0 : i), y + (down ? i : 0)); at.set(k, c); ways.add((down ? 'd' : 'a') + k); });
      put.push({ word, x, y, down });
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + (down ? 0 : word.length - 1)); y1 = Math.max(y1, y + (down ? word.length - 1 : 0));
    };
    const score = (word, x, y, down) => {
      const dx = down ? 0 : 1, dy = down ? 1 : 0, n = word.length;
      const w = Math.max(x1, x + dx * (n - 1)) - Math.min(x0, x) + 1, h = Math.max(y1, y + dy * (n - 1)) - Math.min(y0, y) + 1;
      if (w > MAX || h > MAX || at.has(key(x - dx, y - dy)) || at.has(key(x + dx * n, y + dy * n))) return -1;
      let cross = 0;
      for (let i = 0; i < n; i++) {
        const cx = x + dx * i, cy = y + dy * i, c = at.get(key(cx, cy));
        if (c) { if (c !== word[i] || ways.has((down ? 'd' : 'a') + key(cx, cy))) return -1; cross++; } else if (at.has(key(cx + dy, cy + dx)) || at.has(key(cx - dy, cy - dx))) return -1;
      }
      return cross && cross < n ? cross * 10 - w * h / 9 + Math.random() * 3 : -1;
    };
    add(list[0], 0, 0, false);
    for (const word of list.slice(1)) {
      let best = null, top = -1;
      for (const p of put) for (let i = 0; i < p.word.length; i++) for (let k = 0; k < word.length; k++) {
        if (p.word[i] !== word[k]) continue;
        const down = !p.down, x = p.x + (p.down ? 0 : i) - (down ? 0 : k), y = p.y + (p.down ? i : 0) - (down ? k : 0), s = score(word, x, y, down);
        if (s > top) { top = s; best = [word, x, y, down]; }
      }
      if (best) add(...best);
      if (put.length === count) break;
    }
    if (put.length < count) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    return { w, h, words: put.map(p => ({ word: p.word, cells: [...p.word].map((_, i) => (p.y - y0 + (p.down ? i : 0)) * w + p.x - x0 + (p.down ? 0 : i)) })) };
  }

  function make(n) {
    for (const base of MG.shuffle(words().bases[n].slice())) {
      const have = tally(base), list = words().familiar.filter(w => w !== base && w.length <= n && fits(w, have));
      if (list.length < COUNT[n] - 1) continue;
      // Longer words first, with some chance in it, so that not every word is a three-letter one.
      for (let k = 0; k < 6; k++) {
        const order = list.map(w => [w, w.length + Math.random() * 2.5]).sort((a, b) => b[1] - a[1]).map(e => e[0]);
        const p = lay([base, ...order], COUNT[n]);
        if (p) return { letters: MG.shuffle([...base]), plan: p };
      }
    }
    return null;
  }

  const typed = () => placed.map(i => letters[i]).join('');
  const full = w => w.cells.every(c => open.has(c));
  const say = (text = 'Find the words that fill the crossword.') => { msg.textContent = text; };

  function build() {
    tiles = letters.map((c, i) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'lc-tile', textContent: c });
      b.setAttribute('aria-label', `Letter ${c}`);
      const turn = i / letters.length * 2 * Math.PI;
      b.style.left = `${50 + 37 * Math.sin(turn)}%`;
      b.style.top = `${50 - 37 * Math.cos(turn)}%`;
      b.addEventListener('click', () => put(i));
      return b;
    });
    wheelEl.replaceChildren(...tiles);
  }

  function render() {
    const letter = {};
    for (const w of plan.words) w.cells.forEach((c, i) => { letter[c] = w.word[i]; });
    gridEl.style.setProperty('--w', plan.w);
    gridEl.replaceChildren(...Array.from({ length: plan.w * plan.h }, (_, c) => {
      const e = document.createElement('span');
      if (c in letter) { const on = open.has(c); e.className = `lc-cell${on ? ' on' : ''}${fresh.has(c) ? ' fresh' : ''}`; e.textContent = on ? letter[c] : ''; }
      return e;
    }));
    tiles.forEach((b, i) => { const used = placed.includes(i); b.classList.toggle('used', used); b.disabled = over || used; });
    typedEl.textContent = typed();
    doneEl.textContent = `${plan.words.filter(full).length}/${plan.words.length}`;
    extraEl.textContent = extra.length;
    solvedEl.textContent = +MG.store.get('lettercross-solved') || 0;
    backBtn.disabled = enterBtn.disabled = over || !placed.length;
    mixBtn.disabled = hintBtn.disabled = showBtn.disabled = over;
  }

  function put(i) {
    if (over || placed.includes(i)) return;
    placed.push(i);
    fresh = new Set();
    say();
    render();
  }

  function back() {
    if (over || !placed.length) return;
    placed.pop();
    say();
    render();
  }

  function refuse(text, keep) {
    say(text);
    if (!keep) { placed = []; render(); }
    typedEl.classList.remove('no'); void typedEl.offsetWidth; typedEl.classList.add('no');
  }

  function reveal(cells) {
    fresh = new Set(cells.filter(c => !open.has(c)));
    cells.forEach(c => open.add(c));
    if (!plan.words.every(full)) return;
    over = true;
    MG.store.set('lettercross-solved', (+MG.store.get('lettercross-solved') || 0) + 1);
    ov.win('Crossword finished', helped ? 'Every word is in place.' : `You found all ${plan.words.length} words without help.`, 'New crossword', () => newGame(), 1000);
  }

  function enter() {
    if (over || !placed.length) return;
    const w = typed(), hit = plan.words.find(p => p.word === w);
    if (w.length < 3) return refuse('Words need at least 3 letters.', true);
    if (hit) {
      if (full(hit)) return refuse(`You already have ${w}.`);
      placed = [];
      say('That one fits.');
      reveal(hit.cells);
      return render();
    }
    if (!words().real.has(w)) return refuse(`${w} is not in our word list.`, true);
    if (extra.includes(w)) return refuse(`You already have ${w}.`);
    extra.push(w);
    placed = [];
    say(`${w} is a real word, but it is not in this crossword.`);
    render();
  }

  // Opens one more letter, in the word that is closest to being finished.
  function hint() {
    if (over) return;
    const left = w => w.cells.filter(c => !open.has(c)).length, next = plan.words.filter(w => !full(w)).sort((a, b) => left(a) - left(b))[0];
    helped = true;
    placed = [];
    say('One more letter is open.');
    reveal([next.cells.find(c => !open.has(c))]);
    render();
  }

  function show() {
    if (over) return;
    over = true;
    placed = [];
    fresh = new Set();
    for (const w of plan.words) w.cells.forEach(c => { if (!open.has(c)) { open.add(c); fresh.add(c); } });
    say('Here is the whole crossword.');
    render();
  }

  function newGame(n = size) {
    size = n;
    MG.store.set('lettercross-n', size);
    ({ letters, plan } = make(size));
    open = new Set();
    fresh = new Set();
    placed = [];
    extra = [];
    helped = over = false;
    ov.hide();
    say();
    build();
    render();
  }

  backBtn.addEventListener('click', back);
  enterBtn.addEventListener('click', enter);
  hintBtn.addEventListener('click', hint);
  showBtn.addEventListener('click', show);
  mixBtn.addEventListener('click', () => { if (over) return; letters = MG.shuffle(letters.slice()); placed = []; say(); build(); render(); });
  document.getElementById('new').addEventListener('click', () => newGame());
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '') || document.querySelector('.sheet-wrap, .coach, .win.show') || document.body.classList.contains('drawer-open') || over) return;
    if (/^[a-z]$/i.test(e.key)) { const i = letters.findIndex((c, k) => c === e.key.toUpperCase() && !placed.includes(k)); if (i >= 0) { e.preventDefault(); put(i); } }
    else if (e.key === 'Backspace' && placed.length) { e.preventDefault(); back(); }
    else if (e.key === 'Enter' && placed.length && !(e.target.closest && e.target.closest('button, a, summary'))) { e.preventDefault(); enter(); }
  });

  // For the tests: read the crossword and its words.
  window.__letterCrossword = { state: () => ({ size, letters: letters.slice(), typed: typed(), plan, open: [...open], extra: extra.slice(), helped, over }), words, make, count: COUNT, max: MAX };
  MG.seg(document.getElementById('size'), size, v => newGame(+v));
  newGame();
})();
