(() => {
  // Fewest steps wanted at each word length: from, to.
  const RANGE = { 3: [3, 4], 4: [4, 5], 5: [4, 6] };
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const ladderEl = document.getElementById('ladder'), keysEl = document.getElementById('keys'), msg = document.getElementById('msg');
  const stepsEl = document.getElementById('steps'), fewestEl = document.getElementById('fewest'), solvedEl = document.getElementById('solved');
  const undoBtn = document.getElementById('undo'), hintBtn = document.getElementById('hint'), showBtn = document.getElementById('show');
  const ov = MG.overlay(document.querySelector('.stage'));
  if (!ov.win) ov.win = ov.show; // an older shell.js has no celebration: show the plain message

  let size = MG.kids ? 3 : +MG.store.get('ladder-n') || 4;
  if (!RANGE[size]) size = 4;
  let start, goal, fewest, path, pos, done, lists = {};

  // easy: starts and goals. known: every familiar word, used for answers. real: every word that is accepted.
  function words(n) {
    if (lists[n]) return lists[n];
    const cut = s => s.toUpperCase().match(new RegExp(`.{${n}}`, 'g')) || [];
    const [easy, known, rest] = window.MGWords[n].map(cut);
    return (lists[n] = { easy, known: new Set([...easy, ...known]), real: new Set([...easy, ...known, ...rest]) });
  }

  function neighbours(w, set) {
    const out = [];
    for (let i = 0; i < w.length; i++) for (const c of LETTERS) {
      if (c === w[i]) continue;
      const x = w.slice(0, i) + c + w.slice(i + 1);
      if (set.has(x)) out.push(x);
    }
    return out;
  }

  // Steps from one word to every other word within reach.
  function distances(from, set, max) {
    const d = new Map([[from, 0]]);
    let edge = [from];
    for (let k = 1; k <= max && edge.length; k++) {
      const next = [];
      for (const w of edge) for (const x of neighbours(w, set)) if (!d.has(x)) { d.set(x, k); next.push(x); }
      edge = next;
    }
    return d;
  }

  // A shortest way from a to b through familiar words, or null. The words in between, and b.
  function route(a, b) {
    const { known } = words(size);
    const set = new Set(known); set.add(a);
    const d = distances(b, set, 14);
    if (!d.has(a)) return null;
    const out = [];
    for (let w = a; w !== b;) { w = neighbours(w, set).find(x => d.get(x) === d.get(w) - 1); out.push(w); }
    return out;
  }

  // The goal is only used when familiar words get there just as quickly as all real words do, so "fewest" is really the fewest.
  function makePuzzle() {
    const { easy, known, real } = words(size), [lo, hi] = RANGE[size];
    for (let tries = 0; tries < 60; tries++) {
      const a = easy[Math.floor(Math.random() * easy.length)];
      const near = distances(a, known, hi);
      const goals = easy.filter(w => near.get(w) >= lo);
      if (!goals.length) continue;
      const all = distances(a, real, hi);
      const fair = goals.filter(w => all.get(w) === near.get(w));
      if (!fair.length) continue;
      const b = fair[Math.floor(Math.random() * fair.length)];
      return { a, b, n: near.get(b) };
    }
    return size === 3 ? { a: 'CAT', b: 'DOG', n: 3 } : size === 4 ? { a: 'COLD', b: 'WARM', n: 4 } : { a: 'BEACH', b: 'PATCH', n: 4 };
  }

  const now = () => path[path.length - 1];

  function row(word, kind) {
    const r = document.createElement('div');
    r.className = 'wl-row ' + kind;
    [...word].forEach((ch, i) => {
      const live = kind === 'now' && !done;
      const t = document.createElement(live ? 'button' : 'span');
      t.className = 'wl-tile';
      t.textContent = ch;
      if (live) {
        t.type = 'button';
        t.setAttribute('aria-label', `Letter ${i + 1}, ${ch}`);
        t.setAttribute('aria-pressed', String(i === pos));
        t.addEventListener('click', () => { pos = i; render(); say(); });
      } else if (kind !== 'now' && ch === goal[i]) t.classList.add('hit');
      r.append(t);
    });
    return r;
  }

  function render() {
    const rows = path.map((w, i) => row(w, i === path.length - 1 ? 'now' : 'past'));
    if (now() !== goal) rows.push(Object.assign(document.createElement('div'), { className: 'wl-gap', textContent: '⋮' }), row(goal, 'goal'));
    ladderEl.replaceChildren(...rows);
    stepsEl.textContent = path.length - 1;
    fewestEl.textContent = fewest;
    solvedEl.textContent = +MG.store.get('ladder-solved') || 0;
    undoBtn.disabled = done || path.length < 2;
    hintBtn.disabled = showBtn.disabled = done;
    [...keysEl.querySelectorAll('button')].forEach(b => { b.disabled = done; });
  }

  const say = (text = 'Tap a letter in the outlined word, then choose a new one.') => { msg.textContent = text; };

  function type(letter) {
    if (done) return;
    const w = now().slice(0, pos) + letter + now().slice(pos + 1);
    if (w === now()) return;
    if (path.length > 1 && w === path[path.length - 2]) { undo(); return; }
    if (path.includes(w)) return refuse(`You have already used ${w}.`);
    if (!words(size).real.has(w)) return refuse(`${w} is not in our word list.`);
    path.push(w);
    if (w === goal) return finish();
    say();
    render();
  }

  function refuse(text) {
    say(text);
    const r = ladderEl.querySelector('.now');
    if (r) { r.classList.remove('no'); void r.offsetWidth; r.classList.add('no'); }
  }

  function undo() {
    if (done || path.length < 2) return;
    path.pop();
    say();
    render();
  }

  function finish() {
    done = true;
    MG.store.set('ladder-solved', (+MG.store.get('ladder-solved') || 0) + 1);
    say('');
    render();
    const n = path.length - 1;
    ov.win(`You reached ${goal}`, n === fewest ? `${n} steps, the fewest possible.` : `${n} steps. It can be done in ${fewest}.`, 'New puzzle', () => newGame(), 700);
  }

  function hint() {
    if (done) return;
    const way = route(now(), goal);
    if (!way) { refuse('This word is a dead end. Try Undo.'); return; }
    pos = [...way[0]].findIndex((c, i) => c !== now()[i]);
    render();
    say('Try changing the marked letter.');
  }

  function show() {
    if (done) return;
    const way = route(now(), goal) || null;
    path = way ? [...path, ...way] : [start, ...route(start, goal)];
    done = true;
    render();
    say('Here is one way to do it.');
  }

  function newGame(n = size) {
    size = n;
    MG.store.set('ladder-n', size);
    ladderEl.style.setProperty('--n', size);
    const p = makePuzzle();
    ({ a: start, b: goal, n: fewest } = p);
    path = [start];
    pos = 0;
    done = false;
    ov.hide();
    say();
    render();
  }

  ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].forEach(line => {
    const r = document.createElement('div');
    r.className = 'wl-keys';
    [...line].forEach(ch => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: ch });
      b.addEventListener('click', () => type(ch));
      r.append(b);
    });
    keysEl.append(r);
  });
  document.addEventListener('keydown', e => {
    if (done || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '') || document.querySelector('.sheet-wrap, .coach') || document.body.classList.contains('drawer-open')) return;
    if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); type(e.key.toUpperCase()); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); pos = (pos + (e.key === 'ArrowLeft' ? size - 1 : 1)) % size; render(); }
    else if (e.key === 'Backspace') { e.preventDefault(); undo(); }
  });
  undoBtn.addEventListener('click', undo);
  hintBtn.addEventListener('click', hint);
  showBtn.addEventListener('click', show);
  document.getElementById('new').addEventListener('click', () => newGame());

  // For the tests: read the puzzle and find a way through it.
  window.__wordLadder = { state: () => ({ start, goal, fewest, path: path.slice(), pos, done, size }), route: () => route(now(), goal), words };
  MG.seg(document.getElementById('size'), size, v => newGame(+v));
  newGame();
})();
