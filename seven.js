'use strict';
/* "Seven" mode (prototype). Words 0-3 have text clues; 4 links 0+1, 5 links 2+3, 6 links 4+5. */
const PARENTS = { 4: [0, 1], 5: [2, 3], 6: [4, 5] };
const ORDER = [0, 1, 4, 2, 3, 5, 6];
const COLOR = ['a', 'a', 'b', 'b', 'a', 'b', 'g'];
/* Language of the main game. Each language has its own words; progress is kept per scheme id ("uk-..." for Ukrainian). */
const LANG = (() => { try { return JSON.parse(localStorage.getItem('assoc.lang')) === 'uk' ? 'uk' : 'ru'; } catch (e) { return 'ru'; } })();
const POOL = { ru: 'ОЕАИНТСРВЛКМДПУЯЫЬГЗБЧЙХЖШ', uk: 'ОАНИІТСРВЛКМДПУЯЕЬГЗБЧЙХЖШЇЄ' }[LANG];
const TXT = {
  ru: {
    seven: 'Семёрка', main: 'Ассоциации', aud: { adult: 'Взрослые', kids: 'Дети' }, level: { 1: 'Обычный', 3: 'Сложный' },
    wrong: 'Не то слово. Нажми на букву, чтобы убрать', first: (a, b) => `Сначала отгадай слово ${a} или ${b}`,
    like: 'Нравится', dislike: 'Не нравится', change: 'Сменить', prev: 'Предыдущая', next: 'Следующая', word: 'Слово', small: 'слово',
    dots: n => `${n} букв, не отгадано`, closed: 'пока закрыто', askMain: 'Главное слово: что объединяет эти два?',
    askLink: n => `Слово ${n}: что приходит на ум от этих двух?`, refine: 'Дать уточнение', found: 'Главное слово найдено!',
    stars: n => `Звёзд: ${n} из 3`, links: 'Связи', rate: 'Оцени связи и подсказки: 👍 удачно, 👎 не очень', clues: 'Подсказки',
    again: 'Сыграть ещё раз', letter: 'Буква', clear: 'Стереть', sure: 'Точно?', show: 'Показать',
    noWords: 'Не удалось загрузить слова. Проверь интернет',
  },
  uk: {
    seven: 'Сімка', main: 'Асоціації', aud: { adult: 'Дорослі', kids: 'Діти' }, level: { 1: 'Звичайний', 3: 'Складний' },
    wrong: 'Не те слово. Натисни на літеру, щоб прибрати', first: (a, b) => `Спочатку відгадай слово ${a} або ${b}`,
    like: 'Подобається', dislike: 'Не подобається', change: 'Змінити', prev: 'Попередня', next: 'Наступна', word: 'Слово', small: 'слово',
    dots: n => `літер: ${n}, не відгадано`, closed: 'поки що закрито', askMain: 'Головне слово: що об’єднує ці два?',
    askLink: n => `Слово ${n}: що спадає на думку від цих двох?`, refine: 'Дати уточнення', found: 'Головне слово знайдено!',
    stars: n => `Зірок: ${n} із 3`, links: 'Зв’язки', rate: 'Оціни зв’язки та підказки: 👍 вдало, 👎 не дуже', clues: 'Підказки',
    again: 'Зіграти ще раз', letter: 'Літера', clear: 'Стерти', sure: 'Точно?', show: 'Показати',
    noWords: 'Не вдалося завантажити слова. Перевір інтернет',
  },
}[LANG];
document.documentElement.lang = LANG; document.title = TXT.seven;
const idxKey = i => (LANG === 'uk' ? 'uk_idx' : 'idx') + i;
const $app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('seven_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('seven_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};
const svg = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICON = {
  prev: svg('M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z'), next: svg('M8.6 16.6 10 18l6-6-6-6-1.4 1.4L13.2 12z'),
};

/* Sections: adults normal (1) and hard (3); kids are one section (0 = all levels), ordered from easy to hard. */
const SECTIONS = [['adult', 1], ['adult', 3], ['kids', 0]];
const secName = i => AUD[SECTIONS[i][0]] + (SECTIONS[i][1] ? ' · ' + LEVEL[SECTIONS[i][1]] : '');
const AUD = TXT.aud, LEVEL = TXT.level;
const lvIcon = lv => !lv ? '' : `<svg class="lvi" viewBox="0 0 18 16" width="18" height="16"><rect x="2" y="9" width="5" height="7" rx="1"/><rect x="9" y="2" width="5" height="14" rx="1"${lv === 3 ? '' : ' opacity=".28"'}/></svg>`;
let everything = [], data = [], sec = 0, menu = false;
let idx = 0, P = null, g = null, ui = null;
const inSection = i => everything.filter(x => x.aud === SECTIONS[i][0] && (!SECTIONS[i][1] || x.level === SECTIONS[i][1]));
const solvedIn = i => inSection(i).filter(wasSolved).length;
const wasSolved = x => (store.get('p_' + x.id, {}).done || []).includes(6);
/** The first scheme from i on that is not finished yet, going round; i itself when all are finished. */
function unsolvedFrom(i) {
  for (let k = 0; k < data.length; k++) { const j = (i + k) % data.length; if (!wasSolved(data[j])) return j; }
  return i % data.length;
}
/** First visit: take the audience and level chosen in the main game. */
function startSection() {
  const main = k => { try { return JSON.parse(localStorage.getItem('assoc.' + k)); } catch (e) { return null; } };
  const aud = main('audience') === 'kids' ? 'kids' : 'adult', lv = main('level') === 3 ? 3 : 1;
  // Follow the main game when adults/kids was switched there since the last visit.
  const same = store.get('mainAud', aud) === aud; store.set('mainAud', aud);
  const first = aud === 'kids' ? 2 : lv === 3 ? 1 : 0;
  return same ? Math.min(store.get('sec', first), 2) : first;
}
function openSection(i) {
  sec = SECTIONS[i] ? i : 0; store.set('sec', sec); data = inSection(sec);
  load(unsolvedFrom(Math.min(store.get(idxKey(sec), 0), data.length - 1)));
}

function rng(seed) {
  let a = 2166136261;
  for (const c of seed) { a ^= c.charCodeAt(0); a = Math.imul(a, 16777619); }
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let r = Math.imul(a ^ (a >>> 15), 1 | a); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
/** Leaves get up to 14 letters; links 18 and the main word 21, in three rows, so letters give less away.
    Easy (first half of the kids section): every word gets the short set. */
function makeTiles(word, seed, i, easy) {
  const r = rng(seed), out = [...word];
  let n = !easy && i > 3 ? (i === 6 ? 21 : 18) : Math.min(14, Math.max(10, word.length + 5)); if ((easy || i < 4) && n % 2) n++;
  while (out.length < n) out.push(POOL[Math.floor(r() * POOL.length)]);
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

const fresh = () => ({ done: [], shown: [], open: {}, hints: 0, refine: false });
const save = () => store.set('p_' + P.id, g);
const isDone = i => g.done.includes(i);
/** A link word can be tried as soon as one of its two words is known. */
const isOpen = i => i < 4 || isDone(i) || PARENTS[i].some(isDone);
const finished = () => isDone(6);
const starCount = () => (g.hints === 0 ? 3 : g.hints <= 3 ? 2 : 1);

function load(i) {
  idx = (i + data.length) % data.length; store.set(idxKey(sec), idx);
  P = data[idx]; g = Object.assign(fresh(), store.get('p_' + P.id, null));
  ui = { note: '', good: false, fresh: -1, ask: false };
  focusWord(ORDER.find(k => !isDone(k) && isOpen(k)));
}
function focusWord(i) {
  if (i === undefined) i = 6;
  ui.cur = i; ui.ask = false; ui.wrong = false;
  ui.tiles = makeTiles(P.words[i], P.id + i, i, P.aud === 'kids' && P.level === 1);
  ui.slots = [...P.words[i]].map(() => null);
  for (const pos of g.open[i] || []) place(pos);
}
const locked = () => g.open[ui.cur] || [];
/** Puts the right letter at a position (a paid hint), freeing the tile if the player used it elsewhere. */
function place(pos) {
  const ch = P.words[ui.cur][pos], fixed = locked();
  ui.slots[pos] = null;
  let id = ui.tiles.findIndex((c, t) => c === ch && !ui.slots.includes(t));
  if (id < 0) {
    const from = ui.slots.findIndex((t, k) => t !== null && ui.tiles[t] === ch && !fixed.includes(k));
    id = ui.slots[from]; ui.slots[from] = null;
  }
  ui.slots[pos] = id;
}
function check() {
  ui.wrong = false;
  if (ui.slots.includes(null)) return;
  if (ui.slots.map(t => ui.tiles[t]).join('') === P.words[ui.cur]) solve(false);
  else { ui.wrong = true; ui.shake = true; ui.note = TXT.wrong; ui.good = false; }
}
function solve(shown) {
  const i = ui.cur;
  g.done.push(i); if (shown) { g.shown.push(i); g.hints += 2; }
  save();
  ui.note = ''; ui.good = false; ui.fresh = i; // explanations wait for the final screen
  if (finished()) { window.scrollTo(0, 0); return; }
  // Stay in the same branch first, then follow the usual order.
  const up = { 0: [1, 4], 1: [0, 4], 2: [3, 5], 3: [2, 5] }[i] || (i === 4 || i === 5 ? PARENTS[i] : []);
  focusWord([...up, ...ORDER].find(k => !isDone(k) && isOpen(k)));
}

/* Likes and dislikes, as in the main game: 0-3 rate the text clues, 4-6 the links. They go to the same "feedback"
   collection; the answer is marked "7:" so that reports keep the two modes apart. Queued while offline. */
const rated = i => (i < 4 ? P.clues[i] : PARENTS[i].map(k => P.words[k]).join(' + '));
const voteKey = i => `${LANG === 'uk' ? 'uk:' : ''}${P.words[6]}|${P.words[i]}`;
const voteOf = i => store.get('votes', {})[voteKey(i)] || 0;
function castVote(i, v) {
  const key = voteKey(i), votes = store.get('votes', {}), pending = store.get('pending', {});
  votes[key] = votes[key] === v ? 0 : v; // tapping the same thumb again withdraws the vote
  pending[key] = { base: LANG + '_' + P.aud, answer: '7:' + P.words[6], i, clue: `${P.words[i]}: ${rated(i)}`, vote: votes[key] };
  store.set('votes', votes); store.set('pending', pending);
  flushVotes();
}
let flushing = false;
async function flushVotes() {
  if (flushing) return;
  flushing = true;
  try {
    for (let e; (e = Object.entries(store.get('pending', {}))[0]);) {
      const [key, x] = e;
      await saveVote(x.base || 'ru_adult', x.answer, x.i, x.clue, x.vote);
      const now = store.get('pending', {});
      if (now[key] && now[key].vote === x.vote) { delete now[key]; store.set('pending', now); }
    }
  } catch (err) { /* offline or server unavailable: stays queued */ }
  flushing = false;
}
window.addEventListener('online', flushVotes);
const votesView = i => { const v = voteOf(i), b = (d, face, name) => `<button class="vote${v === d ? ' on' : ''}" data-a="vote" data-v="${i}:${d}" aria-label="${name}" aria-pressed="${v === d}">${face}</button>`;
  return `<div class="ex-vote">${b(1, '👍', TXT.like)}${b(-1, '👎', TXT.dislike)}</div>`; };

const act = {
  vote(v) { const [i, d] = v.split(':').map(Number); castVote(i, d); },
  node(v) {
    const i = Number(v);
    ui.note = ''; ui.good = false;
    if (finished()) return;
    if (!isOpen(i)) { const [a, b] = PARENTS[i]; ui.note = TXT.first(a + 1, b + 1); return; }
    if (isDone(i)) { if (i >= 4) { ui.note = P.links[i - 4]; ui.good = true; } return; }
    focusWord(i);
  },
  tile(v) {
    const free = ui.slots.indexOf(null);
    if (free < 0) return;
    ui.slots[free] = Number(v); ui.note = ''; check();
  },
  slot(v) { const i = Number(v); if (!locked().includes(i)) { ui.slots[i] = null; ui.wrong = false; ui.note = ''; } },
  clear() { const f = locked(); ui.slots = ui.slots.map((t, i) => (f.includes(i) ? t : null)); ui.wrong = false; ui.note = ''; },
  letter() {
    const w = P.words[ui.cur], f = locked(), free = [...w].map((_, i) => i).filter(i => !f.includes(i));
    if (free.length < 2) return;
    const pos = free.find(i => ui.slots[i] === null || ui.tiles[ui.slots[i]] !== w[i]);
    if (pos === undefined) return;
    place(pos); g.open[ui.cur] = [...f, pos]; g.hints++; save(); ui.note = ''; check();
  },
  refine() { g.refine = true; g.hints++; save(); },
  show() { if (!ui.ask) { ui.ask = true; return; } solve(true); },
  menu() { menu = !menu; },
  section(v) { menu = false; openSection(Number(v)); window.scrollTo(0, 0); },
  prev() { load(idx - 1); }, next() { load(idx + 1); window.scrollTo(0, 0); },
  onward() { load(unsolvedFrom(idx + 1)); window.scrollTo(0, 0); Updates.apply(); },
  again() { g = fresh(); save(); load(idx); window.scrollTo(0, 0); },
};

function treeView() {
  // Line ends in percent of the tree box: columns 12.5/37.5/62.5/87.5, pairs 25/75, centre 50.
  const line = (from, x1, y1, x2, y2) => `<path class="${COLOR[from]}${isDone(from) || finished() ? ' on' : ''}" d="M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}"/>`;
  const lines = line(0, 12.5, 23, 25, 37) + line(1, 37.5, 23, 25, 37) + line(2, 62.5, 23, 75, 37) + line(3, 87.5, 23, 75, 37) + line(4, 25, 59, 50, 73) + line(5, 75, 59, 50, 73);
  const node = i => {
    const w = P.words[i], done = isDone(i) || finished(), open = isOpen(i) || done, f = g.open[i] || [];
    const text = done ? w : open ? `<span class="dots">${[...w].map((c, k) => (f.includes(k) ? c : '·')).join('')}</span>` : '🔒';
    const label = `${TXT.word} ${i + 1}: ${done ? w : open ? TXT.dots(w.length) : TXT.closed}`;
    return `<button class="node n${i} ${COLOR[i]}${done ? ' done' : ''}${open ? '' : ' locked'}${!finished() && ui.cur === i ? ' active' : ''}${ui.fresh === i ? ' fresh' : ''}${w.length > (i < 4 ? 5 : 6) ? ' long' : ''}${i < 4 && w.length > 7 ? ' xlong' : ''}" data-a="node" data-v="${i}" aria-label="${esc(label)}"><i>${i + 1}</i>${text}</button>`;
  };
  return `<div class="tree"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${P.words.map((_, i) => node(i)).join('')}</div>`;
}

function askView() {
  const i = ui.cur;
  if (i < 4) return `<div class="ask"><small>${TXT.word} ${i + 1}</small><p>${esc(P.clues[i])}</p></div>`;
  const chip = k => `<button class="${isDone(k) ? COLOR[k] : 'un'}" data-a="node" data-v="${k}">${isDone(k) ? esc(P.words[k]) : `${TXT.small} ${k + 1}`}</button>`;
  const [a, b] = PARENTS[i];
  return `<div class="ask"><small>${i === 6 ? TXT.askMain : TXT.askLink(i + 1)}</small>
    <div class="pair">${chip(a)}<span>+</span>${chip(b)}</div>${i !== 6 ? '' : g.refine ? `<p class="refine">${esc(P.refine)}</p>` : `<button class="btn text ask-more" data-a="refine">💡 ${TXT.refine}</button>`}</div>`;
}

function render() {
  const head = `<nav class="modes"><a href="./">${TXT.main}</a><b aria-current="page">${TXT.seven}</b></nav><div class="top"><button class="chip lvl" data-a="menu" aria-expanded="${menu}" aria-label="${TXT.seven}. ${secName(sec)}. ${TXT.change}">${lvIcon(SECTIONS[sec][1])}<span>${AUD[P.aud]}</span> ▾</button>
    ${menu ? '<div class="scrim" data-a="menu"></div><div class="lvmenu">' + SECTIONS.map(([a, l], i) => `<button class="${i === sec ? 'on' : ''}" data-a="section" data-v="${i}">${lvIcon(l)}<b>${secName(i)}</b><small>${solvedIn(i)}/${inSection(i).length}</small></button>`).join('') + '</div>' : ''}<span class="grow"></span>
    <div class="nav"><button class="icon" data-a="prev" aria-label="${TXT.prev}">${ICON.prev}</button>${idx + 1}/${data.length}<button class="icon" data-a="next" aria-label="${TXT.next}">${ICON.next}</button></div></div>`;
  let h = `<div class="screen play">${head}${treeView()}`;
  if (finished()) {
    const n = starCount();
    h += `<div class="verdict ok" style="margin-top:4px">${TXT.found}</div><div class="stars" aria-label="${TXT.stars(n)}">${[1, 2, 3].map(k => `<span class="${k <= n ? 'on' : ''}">⭐</span>`).join('')}</div>` +
      `<h2>${TXT.links}</h2><p class="hint">${TXT.rate}</p>` +
      [4, 5, 6].map(i => `<div class="ex why ${COLOR[i]}"><div class="ex-text"><b>${esc(rated(i))} = ${esc(P.words[i])}</b><p>${esc(P.links[i - 4])}</p></div>${votesView(i)}</div>`).join('') +
      `<h2>${TXT.clues}</h2>` +
      [0, 1, 2, 3].map(i => `<div class="ex why ${COLOR[i]}"><div class="ex-text"><b>${esc(P.words[i])}</b><p>${esc(P.clues[i])}</p></div>${votesView(i)}</div>`).join('') +
      `<div class="grow"></div><div class="bottom"><button class="btn filled wide" data-a="onward">${TXT.next}</button><button class="btn text wide" data-a="again">${TXT.again}</button></div></div>`;
  } else {
    const f = locked(), w = P.words[ui.cur];
    h += askView() + '<div class="grow"></div>' +
      `<div class="slots${ui.wrong ? ' wrong' : ''}" id="slots" style="--n:${w.length}">` + ui.slots.map((t, i) =>
        `<button class="slot${t !== null ? ' filled' : ''}${f.includes(i) ? ' locked' : ''}" data-a="slot" data-v="${i}" aria-label="${TXT.letter} ${i + 1}">${t !== null ? ui.tiles[t] : ''}</button>`).join('') + '</div>' +
      `<div class="msg${ui.good ? ' good' : ''}" role="status">${esc(ui.note)}</div>` +
      `<div class="tiles${ui.tiles.length > 14 ? ' many' : ''}" style="--cols:${ui.tiles.length / (ui.tiles.length > 14 ? 3 : 2)}">` + ui.tiles.map((c, i) => { const u = ui.slots.includes(i); return `<button class="tile${u ? ' used' : ''}" data-a="tile" data-v="${i}"${u ? ' disabled' : ''}>${c}</button>`; }).join('') + '</div>' +
      `<div class="grow"></div><div class="actions">` +
      `<button class="btn tonal" data-a="letter"${w.length - f.length < 2 ? ' disabled' : ''}>${TXT.letter}</button>` +
      `<button class="btn outline" data-a="clear">${TXT.clear}</button>` +
      `<button class="btn text" data-a="show">${ui.ask ? TXT.sure : TXT.show}</button></div></div>`;
  }
  $app.innerHTML = h; ui.fresh = -1;
  if (ui.shake) { ui.shake = false; const el = document.getElementById('slots'); if (el) el.classList.add('shake'); }
}

$app.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  if (el.dataset.a !== 'show') ui.ask = false;
  act[el.dataset.a](el.dataset.v);
  render();
});
// Typing on a computer keyboard works like tapping tiles.
document.addEventListener('keydown', e => {
  if (!P || finished() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Backspace') {
    const f = locked(); let i = ui.slots.length - 1;
    while (i >= 0 && (ui.slots[i] === null || f.includes(i))) i--;
    if (i >= 0) { act.slot(i); render(); }
    e.preventDefault(); return;
  }
  const c = e.key.toUpperCase();
  const k = e.key.length === 1 ? ui.tiles.findIndex((x, i) => x === c && !ui.slots.includes(i)) : -1;
  if (k >= 0) { act.tile(k); render(); }
});

fetch(LANG === 'uk' ? 'data/seven_words_uk.json' : 'data/seven_words.json').then(r => r.json()).then(d => { everything = d; openSection(startSection()); render(); flushVotes(); Updates.start(() => !finished() && !menu && ui.slots.filter(x => x !== null).length === locked().length); })
  .catch(() => { $app.innerHTML = `<div class="screen center muted">${TXT.noWords}</div>`; });
