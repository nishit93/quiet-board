(() => {
  const N = 8;
  const GOAL = MG.kids ? 300 : 1000;
  const boardEl = document.getElementById('board'), trayEl = document.getElementById('tray');
  const scoreEl = document.getElementById('score'), bestEl = document.getElementById('best');
  const undoBtn = document.getElementById('undo'), msg = document.getElementById('msg');
  const ov = MG.overlay(document.querySelector('.stage'));
  if (!ov.win) ov.win = ov.show; // an older shell.js has no celebration: show the plain message

  // Every shape as rows of a small picture, with how often it comes up. Turned versions are listed on their own.
  const SHAPES = [
    ['#', 3], ['##', 4], ['#/#', 4], ['###', 4], ['#/#/#', 4], ['##/##', 5],
    ['#./##', 3], ['.#/##', 3], ['##/#.', 3], ['##/.#', 3],
    ['####', 3], ['#/#/#/#', 3], ['###/###', 2], ['##/##/##', 2],
    ['#./#./##', 2], ['.#/.#/##', 2], ['##/#./#.', 2], ['##/.#/.#', 2], ['###/#..', 2], ['###/..#', 2], ['#../###', 2], ['..#/###', 2],
    ['###/.#.', 2], ['.#./###', 2], ['#./##/#.', 2], ['.#/##/.#', 2], ['##./.##', 1.5], ['.##/##.', 1.5], ['#./##/.#', 1.5], ['.#/##/#.', 1.5],
    ['#####', 1], ['#/#/#/#/#', 1], ['###/###/###', 1.2], ['#../#../###', 1], ['..#/..#/###', 1], ['###/#../#..', 1], ['###/..#/..#', 1],
  ].map(([pic, weight]) => {
    const rows = pic.split('/');
    return { weight, w: rows[0].length, h: rows.length, cells: rows.flatMap((row, r) => [...row].map((ch, c) => (ch === '#' ? [r, c] : null)).filter(Boolean)) };
  });
  const POOL = MG.kids ? SHAPES.map((s, i) => i).filter(i => SHAPES[i].cells.length <= 4) : SHAPES.map((s, i) => i);

  // board holds 0 for empty or a colour number; tray holds a shape number or null once placed.
  let board, tray, score, chain, prev, won, over, chosen = -1, drag = null;

  const squares = Array.from({ length: N * N }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bf-sq';
    b.setAttribute('aria-label', `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`);
    b.addEventListener('click', () => { if (chosen >= 0) place(chosen, ...aim(SHAPES[tray[chosen]], Math.floor(i / N), i % N)); });
    return b;
  });
  boardEl.replaceChildren(...squares);

  const fits = (b, s, r, c) => r >= 0 && c >= 0 && r + s.h <= N && c + s.w <= N && s.cells.every(([y, x]) => !b[(r + y) * N + c + x]);
  const spots = (b, s) => { const out = []; for (let r = 0; r <= N - s.h; r++) for (let c = 0; c <= N - s.w; c++) if (fits(b, s, r, c)) out.push([r, c]); return out; };

  // Tap to place: the tapped square is where the shape's middle goes, nudged back onto the board at the edges.
  function aim(s, r, c) {
    const clamp = (v, max) => Math.max(0, Math.min(max, v));
    return [clamp(r - Math.floor((s.h - 1) / 2), N - s.h), clamp(c - Math.floor((s.w - 1) / 2), N - s.w)];
  }

  // Puts a shape down on a copy of the board and clears full rows and columns.
  function put(b, s, r, c, colour) {
    const next = b.slice();
    s.cells.forEach(([y, x]) => { next[(r + y) * N + c + x] = colour; });
    const rows = [], cols = [];
    for (let i = 0; i < N; i++) {
      let across = true, down = true;
      for (let k = 0; k < N; k++) { across = across && !!next[i * N + k]; down = down && !!next[k * N + i]; }
      if (across) rows.push(i);
      if (down) cols.push(i);
    }
    const gone = new Set();
    rows.forEach(i => { for (let k = 0; k < N; k++) gone.add(i * N + k); });
    cols.forEach(i => { for (let k = 0; k < N; k++) gone.add(k * N + i); });
    gone.forEach(i => { next[i] = 0; });
    return { next, gone, lines: rows.length + cols.length };
  }

  function pickShape() {
    let x = Math.random() * POOL.reduce((a, i) => a + SHAPES[i].weight, 0);
    for (const i of POOL) { x -= SHAPES[i].weight; if (x < 0) return i; }
    return POOL[0];
  }

  // Can these three be placed one after another, in some order? Tries every order, and only a few places for each, so it is quick.
  function playable(b, list) {
    if (!list.length) return true;
    return list.some((id, i) => {
      if (list.indexOf(id) !== i) return false;
      const s = SHAPES[id], rest = list.filter((_, k) => k !== i);
      const tries = spots(b, s).map(([r, c]) => put(b, s, r, c, 1)).sort((p, q) => q.lines - p.lines).slice(0, 8);
      return tries.some(t => playable(t.next, rest));
    });
  }

  // Deals three shapes that can all be placed. On a very full board that may not be possible, and then the deal is just luck.
  function deal() {
    let three;
    for (let i = 0; i < 15; i++) {
      three = [pickShape(), pickShape(), pickShape()];
      if (playable(board, three)) return three;
    }
    return three;
  }

  const colourOf = id => (id % 5) + 1;

  function drawTray() {
    trayEl.replaceChildren(...tray.map((id, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bf-piece';
      if (id === null) { b.disabled = true; b.setAttribute('aria-label', 'Placed'); return b; }
      const s = SHAPES[id], can = spots(board, s).length > 0;
      b.setAttribute('aria-label', `Shape ${i + 1}, ${s.cells.length} squares`);
      b.setAttribute('aria-pressed', String(chosen === i));
      b.classList.toggle('stuck', !can);
      b.append(picture(s, colourOf(id)));
      b.addEventListener('pointerdown', e => lift(e, i));
      b.addEventListener('click', e => { if (e.detail === 0) choose(i); });   // keyboard; taps are handled by lift
      return b;
    }));
  }

  function picture(s, colour, size) {
    const g = document.createElement('span');
    g.className = 'bf-pic';
    g.style.gridTemplateColumns = `repeat(${s.w}, var(--u))`;
    if (size) g.style.setProperty('--u', size + 'px');
    s.cells.forEach(([y, x]) => { const q = document.createElement('i'); q.className = 'c' + colour; q.style.gridArea = `${y + 1} / ${x + 1}`; g.append(q); });
    return g;
  }

  function render(cleared) {
    squares.forEach((el, i) => { el.className = 'bf-sq' + (board[i] ? ' c' + board[i] : '') + (cleared && cleared.has(i) ? ' gone' : ''); });
    drawTray();
    scoreEl.textContent = score;
    const best = Math.max(score, +MG.store.get('blockfit-best') || 0);
    if (score > 0) MG.store.set('blockfit-best', best);
    bestEl.textContent = best;
    undoBtn.disabled = !prev;
  }

  function choose(i) {
    if (over || tray[i] === null) return;
    chosen = chosen === i ? -1 : i;
    [...trayEl.children].forEach((b, k) => { if (tray[k] !== null) b.setAttribute('aria-pressed', String(chosen === k)); });
    msg.textContent = chosen < 0 ? 'Drag a shape onto the board, or tap it and then tap a square.' : 'Now tap a square on the board.';
  }

  function place(i, r, c) {
    const id = tray[i];
    if (over || id === null || id === undefined) return false;
    const s = SHAPES[id];
    if (!fits(board, s, r, c)) { msg.textContent = 'It does not fit there.'; return false; }
    prev = { board: board.slice(), tray: tray.slice(), score, chain, won };
    const done = put(board, s, r, c, colourOf(id));
    board = done.next;
    tray[i] = null;
    chosen = -1;
    chain = done.lines ? chain + 1 : 0;
    // One point a square, and ten a line. Several lines at once, or lines on turns in a row, are worth more.
    const gained = s.cells.length + done.lines * done.lines * 10 + (done.lines && chain > 1 ? (chain - 1) * 10 : 0);
    score += gained;
    if (tray.every(t => t === null)) tray = deal();
    msg.textContent = done.lines ? `${done.lines === 1 ? 'A line' : done.lines + ' lines'} cleared: ${gained} points.` : 'Drag a shape onto the board, or tap it and then tap a square.';
    render(done.gone);
    if (!tray.some(t => t !== null && spots(board, SHAPES[t]).length)) {
      over = true;
      ov.show('No room left', `Final score ${score}.`, 'New game', newGame, 700);
    } else if (!won && score >= GOAL) {
      won = true;
      ov.win(`${GOAL} points`, `Score ${score}. Keep going for a higher score?`, 'Keep going', null, 500);
    }
    return true;
  }

  // ---- Dragging: the shape floats a little above the finger, and the squares it would fill light up.
  function lift(e, i) {
    if (over || tray[i] === null || (e.button !== undefined && e.button > 0)) return;
    endDrag();
    const s = SHAPES[tray[i]], cell = squares[1].getBoundingClientRect().left - squares[0].getBoundingClientRect().left;
    drag = { i, s, cell, x0: e.clientX, y0: e.clientY, id: e.pointerId, up: e.pointerType === 'mouse' ? 0 : 56, ghost: null, at: null };
    e.preventDefault();
  }

  function hint(at, s) {
    squares.forEach(el => el.classList.remove('aim'));
    if (at) s.cells.forEach(([y, x]) => squares[(at[0] + y) * N + at[1] + x].classList.add('aim'));
  }

  function moveDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { s, cell } = drag;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
      drag.ghost = picture(s, colourOf(tray[drag.i]), cell - 4);
      drag.ghost.classList.add('bf-ghost');
      document.body.append(drag.ghost);
      trayEl.children[drag.i].classList.add('lifted');
    }
    const left = e.clientX - (s.w * cell) / 2, top = e.clientY - drag.up - s.h * cell + (drag.up ? 0 : (s.h * cell) / 2);
    drag.ghost.style.transform = `translate(${left}px, ${top}px)`;
    const o = squares[0].getBoundingClientRect();
    const r = Math.round((top - o.top) / cell), c = Math.round((left - o.left) / cell);
    drag.at = fits(board, s, r, c) ? [r, c] : null;
    hint(drag.at, s);
  }

  function endDrag() {
    if (!drag) return;
    if (drag.ghost) drag.ghost.remove();
    hint(null);
    const b = trayEl.children[drag.i];
    if (b) b.classList.remove('lifted');
    drag = null;
  }

  function dropDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, at, ghost } = drag;
    endDrag();
    if (!ghost) choose(i);
    else if (at) place(i, at[0], at[1]);
  }

  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', dropDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', endDrag);

  function newGame() {
    endDrag();
    board = new Array(N * N).fill(0);
    score = chain = 0;
    prev = null;
    won = over = false;
    chosen = -1;
    tray = deal();
    msg.textContent = 'Drag a shape onto the board, or tap it and then tap a square.';
    ov.hide();
    render();
  }

  undoBtn.addEventListener('click', () => {
    if (!prev) return;
    endDrag();
    ({ board, tray, score, chain, won } = prev);
    prev = null;
    over = false;
    chosen = -1;
    msg.textContent = 'Drag a shape onto the board, or tap it and then tap a square.';
    ov.hide();
    render();
  });
  document.getElementById('new').addEventListener('click', newGame);

  // For the tests: set up a position, place a shape and read the board.
  window.__blockFit = {
    shapes: SHAPES,
    load(state) { endDrag(); ov.hide(); prev = null; won = over = false; chosen = -1; score = chain = 0; ({ board, tray } = state); render(); },
    spots: i => (tray[i] === null ? [] : spots(board, SHAPES[tray[i]])),
    place: (i, r, c) => place(i, r, c),
    state: () => ({ board: board.slice(), tray: tray.slice(), score, over }),
  };
  newGame();
})();
