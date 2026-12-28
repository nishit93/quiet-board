(() => {
  const TRIES = 8;
  const listEl = document.getElementById('list'), nowEl = document.getElementById('now'), padEl = document.getElementById('pad'), msg = document.getElementById('msg');
  const leftEl = document.getElementById('left'), solvedEl = document.getElementById('solved');
  const backBtn = document.getElementById('back'), enterBtn = document.getElementById('enter'), hintBtn = document.getElementById('hint'), showBtn = document.getElementById('show');
  const ov = MG.overlay(document.querySelector('.stage'));
  if (!ov.win) ov.win = ov.show; // an older shell.js has no celebration: show the plain message

  let size = MG.kids ? 4 : +MG.store.get('hiddenword-n') || 5;
  if (size !== 4 && size !== 5) size = 5;
  // guesses: [{ word, marks }] with a mark for each letter: 2 right place, 1 somewhere else, 0 not there. sure: letters known by place.
  let word, guesses, typed, sure, helped, over;
  const lists = {}, pad = {};

  // easy: the words that can be hidden. real: every word that can be guessed.
  function words(n) {
    if (lists[n]) return lists[n];
    const [easy, known, rest] = window.MGWords[n].map(s => s.toUpperCase().match(new RegExp(`.{${n}}`, 'g')) || []);
    return (lists[n] = { easy, real: new Set([...easy, ...known, ...rest]) });
  }

  // A letter gets a ring only as often as it is still to be found, so that two rings never stand for one letter.
  function mark(guess, answer) {
    const marks = [...guess].map((c, i) => (c === answer[i] ? 2 : 0)), spare = [...answer].filter((c, i) => guess[i] !== c);
    [...guess].forEach((c, i) => { if (!marks[i] && spare.includes(c)) { marks[i] = 1; spare.splice(spare.indexOf(c), 1); } });
    return marks;
  }

  const TELL = ['not in the word', 'somewhere else', 'right place'];
  const say = (text = 'Type a word and press Enter.') => { msg.textContent = text; };
  const token = (c, cls, label) => { const e = Object.assign(document.createElement('span'), { className: `hw-token ${cls}`, textContent: c }); if (label) e.setAttribute('aria-label', label); return e; };

  function render() {
    const row = g => {
      const li = Object.assign(document.createElement('li'), { className: 'hw-row' });
      li.append(...[...g.word].map((c, i) => token(c, ['none', 'near', 'right'][g.marks[i]], `${c}, ${TELL[g.marks[i]]}`)));
      return li;
    };
    while (listEl.children.length > guesses.length) listEl.lastChild.remove();
    for (let i = listEl.children.length; i < guesses.length; i++) listEl.append(row(guesses[i]));
    nowEl.hidden = over;
    nowEl.replaceChildren(...Array.from({ length: size }, (_, i) => (i < typed.length ? token(typed[i], 'typed') : token(sure[i] || '', sure[i] ? 'known' : 'open'))));
    const best = {};
    for (const g of guesses) [...g.word].forEach((c, i) => { best[c] = Math.max(best[c] || 0, g.marks[i]); });
    Object.values(sure).forEach(c => { best[c] = 2; });
    for (const c in pad) { pad[c].className = c in best ? ['none', 'near', 'right'][best[c]] : ''; pad[c].disabled = over; pad[c].setAttribute('aria-label', c in best ? `${c}, ${best[c] === 2 ? 'found' : best[c] ? 'in the word' : 'not in the word'}` : c); }
    leftEl.textContent = TRIES - guesses.length;
    solvedEl.textContent = +MG.store.get('hiddenword-solved') || 0;
    backBtn.disabled = over || !typed;
    enterBtn.disabled = over || typed.length < size;
    hintBtn.disabled = over || Object.keys(sure).length >= size;
    showBtn.disabled = over;
  }

  function type(c) {
    if (over || typed.length >= size) return;
    typed += c;
    say();
    render();
  }

  function back() {
    if (over || !typed) return;
    typed = typed.slice(0, -1);
    say();
    render();
  }

  function refuse(text) {
    say(text);
    nowEl.classList.remove('no'); void nowEl.offsetWidth; nowEl.classList.add('no');
  }

  function enter() {
    if (over || typed.length < size) return;
    if (!words(size).real.has(typed)) return refuse(`${typed} is not in our word list.`);
    if (guesses.some(g => g.word === typed)) return refuse(`You already tried ${typed}.`);
    const g = { word: typed, marks: mark(typed, word) };
    guesses.push(g);
    g.marks.forEach((m, i) => { if (m === 2) sure[i] = g.word[i]; });
    typed = '';
    if (g.word === word) {
      over = true;
      MG.store.set('hiddenword-solved', (+MG.store.get('hiddenword-solved') || 0) + 1);
      say('That is the hidden word.');
      ov.win('Word found', helped ? 'You found the hidden word.' : guesses.length === 1 ? 'You found it with your very first guess.' : `You found it in ${guesses.length} guesses.`, 'New word', () => newGame(), 1100);
    } else if (guesses.length === TRIES) {
      over = true;
      say(`The hidden word was ${word}.`);
      ov.show('No guesses left', `The hidden word was ${word}.`, 'New word', () => newGame(), 900);
    } else say(g.marks.some(Boolean) ? 'A filled letter is in the right place. A ring means it belongs somewhere else.' : 'None of those letters are in the word. That helps too.');
    render();
  }

  // Shows one letter that is not known by place yet.
  function hint() {
    if (over) return;
    const i = MG.shuffle([...word].map((_, k) => k).filter(k => !sure[k]))[0];
    if (i === undefined) return;
    helped = true;
    sure[i] = word[i];
    typed = '';
    say(`Letter ${i + 1} is ${word[i]}.`);
    render();
  }

  function show() {
    if (over) return;
    over = true;
    typed = '';
    say(`The hidden word was ${word}.`);
    render();
  }

  function newGame(n = size) {
    size = n;
    MG.store.set('hiddenword-n', size);
    const list = words(size).easy;
    let next;
    do next = MG.shuffle(list.slice())[0]; while (next === word);
    word = next;
    guesses = [];
    typed = '';
    sure = {};
    helped = over = false;
    ov.hide();
    say();
    render();
  }

  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    pad[c] = Object.assign(document.createElement('button'), { type: 'button', textContent: c });
    pad[c].addEventListener('click', () => type(c));
    padEl.append(pad[c]);
  }
  backBtn.addEventListener('click', back);
  enterBtn.addEventListener('click', enter);
  hintBtn.addEventListener('click', hint);
  showBtn.addEventListener('click', show);
  document.getElementById('new').addEventListener('click', () => newGame());
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '') || document.querySelector('.sheet-wrap, .coach, .win.show') || document.body.classList.contains('drawer-open') || over) return;
    if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); type(e.key.toUpperCase()); }
    else if (e.key === 'Backspace' && typed) { e.preventDefault(); back(); }
    else if (e.key === 'Enter' && typed && !(e.target.closest && e.target.closest('button, a, summary'))) { e.preventDefault(); enter(); }
  });

  // For the tests: read the word and the guesses.
  window.__hiddenWord = { state: () => ({ size, word, guesses: guesses.map(g => ({ ...g })), typed, sure: { ...sure }, helped, over }), words, mark, tries: TRIES, load: w => { newGame(w.length); word = w; } };
  MG.seg(document.getElementById('size'), size, v => newGame(+v));
  newGame();
})();
