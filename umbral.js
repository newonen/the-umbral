// The Umbral: roster browser, class pairs, rarity ladder and element wheel.
// Data: roster-data.js (window.UMBRAL_ROSTER). Words: i18n.js (window.UMBRAL_T).

const t = window.UMBRAL_T || ((k) => k);
const ROSTER = window.UMBRAL_ROSTER || { series: [], chars: [] };

// Formation C pairs, from the bot's src/revamp.js (key: the two classes sorted)
const PAIRS = {
  'Support|Tank': 'Bulwark', 'Duelist|Tank': 'Vanguard', 'Assassin|Tank': 'Cover', 'Breaker|Tank': 'Siege Line',
  'Hunter|Tank': 'Lure', 'Duelist|Support': 'Champion', 'Assassin|Support': 'Second Wind', 'Breaker|Support': 'Steady Hands',
  'Hunter|Support': 'Sanctuary', 'Assassin|Duelist': 'Pincer', 'Breaker|Duelist': 'Shatterpoint', 'Duelist|Hunter': 'Hunt the Crown',
  'Assassin|Breaker': 'Exposed Flank', 'Assassin|Hunter': 'Ambush', 'Breaker|Hunter': 'Exposed',
};
const pairOf = (a, b) => (a === b ? null : PAIRS[[a, b].sort().join('|')] ?? null);

function initRoster() {
  const root = document.querySelector('[data-roster]');
  if (!root || !ROSTER.chars.length) return;
  const grid = root.querySelector('[data-roster-grid]');
  const wall = root.querySelector('[data-series-wall]');
  const current = root.querySelector('[data-roster-current]');
  const SLUG = window.UMBRAL_SERIES_SLUG || {};
  const art = root.querySelector('[data-roster-art]');
  const nameEl = root.querySelector('[data-roster-name]');
  const seriesEl = root.querySelector('[data-roster-series]');
  const metaEl = root.querySelector('[data-roster-meta]');
  const skillEl = root.querySelector('[data-roster-skill]');
  const elImg = root.querySelector('[data-roster-el]');

  const show = (c) => {
    if (art.dataset.slug !== c.id) {
      art.dataset.slug = c.id;
      art.classList.remove('is-in');
      art.src = `img/char/${c.id}.webp`;
      art.alt = c.n;
      void art.offsetWidth; // restart the swap animation
      art.classList.add('is-in');
    }
    nameEl.textContent = c.n;
    seriesEl.textContent = c.s;
    elImg.src = `img/el/${c.e}.webp`;
    const bits = [t(`e.${c.e}`), c.c, c.t ? `${t('js.tier')} ${c.t}` : '', c.lr ? 'R → LR' : 'R → UR'].filter(Boolean);
    metaEl.textContent = bits.join(' · ');
    skillEl.textContent = c.k ? `${t('js.skill')}: ${c.k}` : '';
    grid.querySelectorAll('.roster__pick').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.slug === c.id)));
  };

  const fill = (series) => {
    const list = ROSTER.chars.filter((c) => c.s === series);
    grid.replaceChildren(...list.map((c) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'roster__pick';
      b.dataset.slug = c.id;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', c.n);
      const img = document.createElement('img');
      img.alt = '';
      img.width = 120; img.height = 180; img.loading = 'lazy'; // before src, or the browser fetches it at once
      img.src = `img/char/${c.id}_t.webp`;
      b.append(img);
      if (c.lr) { const tag = document.createElement('span'); tag.className = 'lr'; tag.textContent = 'LR'; b.append(tag); }
      b.addEventListener('click', () => show(c));
      li.append(b);
      return li;
    }));
    current.textContent = `${series} · ${list.length}`;
    wall.querySelectorAll('.series-card').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.series === series)));
    show(list.find((c) => c.id === 'satoru_gojo') || list.find((c) => c.lr) || list[0]);
  };

  wall.replaceChildren(...ROSTER.series.map((series) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'series-card';
    b.dataset.series = series;
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', series);
    const img = document.createElement('img');
    img.alt = ''; img.width = 360; img.height = 540; img.loading = 'lazy';
    img.sizes = '(max-width: 1023px) 18vw, 120px';
    img.srcset = `img/series/${SLUG[series] || 'jjk'}_s.webp 160w, img/series/${SLUG[series] || 'jjk'}.webp 360w`;
    img.src = `img/series/${SLUG[series] || 'jjk'}.webp`;
    b.append(img);
    b.addEventListener('click', () => {
      fill(series);
      if (window.matchMedia('(max-width: 1023px)').matches) root.querySelector('.roster').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    li.append(b);
    return li;
  }));
  fill(ROSTER.series[0]);
}

function initClasses() {
  const root = document.querySelector('[data-classes]');
  const read = document.querySelector('[data-pair-read]');
  if (!root || !read) return;
  const fx = document.querySelector('[data-pair-fx]');
  const label = document.querySelector('[data-pair-label]');
  const note = document.querySelector('[data-pair-note]');
  if (label) label.textContent = t('pairfx.lbl');
  if (note) note.textContent = t('pairfx.note');
  const clearFx = () => { if (fx) fx.textContent = ''; };
  const cards = [...root.querySelectorAll('[data-class]')];
  let picked = ['Tank', 'Support'];

  const render = () => {
    cards.forEach((c) => c.setAttribute('aria-pressed', String(picked.includes(c.dataset.class))));
    if (picked.length < 2) { read.textContent = t('js.pick2'); clearFx(); return; }
    const [a, b] = picked;
    const p = pairOf(a, b);
    if (!p) { read.textContent = t('js.same'); clearFx(); return; }
    const [before, after] = t('js.pair', { a, b, p: '\u0000' }).split('\u0000');
    const strong = document.createElement('strong');
    strong.textContent = p;
    read.replaceChildren(before, strong, after || '');
    if (fx) fx.textContent = t(`pairfx.${p}`);
  };

  cards.forEach((card) => card.addEventListener('click', () => {
    const k = card.dataset.class;
    if (picked.includes(k)) picked = picked.filter((x) => x !== k);
    else picked = picked.length >= 2 ? [picked[1], k] : [...picked, k];
    render();
  }));
  render();
}

function initLadder() {
  const root = document.querySelector('[data-ladder]');
  if (!root) return;
  const note = root.querySelector('[data-ladder-note]');
  const cards = [...root.querySelectorAll('[data-step]')];
  cards.forEach((card) => card.addEventListener('click', () => {
    cards.forEach((c) => c.setAttribute('aria-pressed', String(c === card)));
    note.textContent = t(`ladder.${card.dataset.step}`);
  }));
}

function initWheel() {
  const root = document.querySelector('[data-wheel]');
  const read = document.querySelector('[data-wheel-read]');
  if (!root || !read) return;
  // advantages from config/elements.json: winner -> loser
  const beats = { water: 'fire', electric: 'water', stone: 'electric', grass: 'stone', fire: 'grass' };
  const order = ['water', 'fire', 'grass', 'stone', 'electric'];
  const arrows = root.querySelector('[data-wheel-arrows]');
  const pos = (i) => { const a = (-90 + i * 72) * Math.PI / 180; return [200 + 164 * Math.cos(a), 200 + 164 * Math.sin(a)]; };
  const ns = 'http://www.w3.org/2000/svg';
  order.forEach((el, i) => {
    const [x1, y1] = pos(i); const [x2, y2] = pos((i + 1) % 5);
    const cx = 200 + ((x1 + x2) / 2 - 200) * 1.25, cy = 200 + ((y1 + y2) / 2 - 200) * 1.25;
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`);
    p.setAttribute('class', 'arr');
    p.dataset.from = el;
    arrows.append(p);
  });
  const name = (el) => t(`e.${el}`);
  const say = (el) => (el === 'neutral' ? t('js.neutral', { a: name(el) }) : beats[el]
    ? t('js.beats', { a: name(el), b: name(beats[el]) })
    : t('js.outsider', { a: name(el), b: name(el === 'rift' ? 'aether' : 'rift') }));
  read.textContent = say('water');
  const btns = [...root.querySelectorAll('[data-el]')];
  const focus = (el) => {
    root.classList.add('is-focus');
    const other = el === 'neutral' ? null : el === 'rift' ? 'aether' : el === 'aether' ? 'rift' : beats[el];
    btns.forEach((b) => { b.classList.toggle('is-on', b.dataset.el === el); b.classList.toggle('is-target', b.dataset.el === other); });
    arrows.querySelectorAll('.arr').forEach((p) => p.classList.toggle('is-on', p.dataset.from === el));
    read.textContent = say(el);
  };
  const clear = () => {
    root.classList.remove('is-focus');
    btns.forEach((b) => b.classList.remove('is-on', 'is-target'));
    arrows.querySelectorAll('.arr').forEach((p) => p.classList.remove('is-on'));
  };
  btns.forEach((b) => {
    b.addEventListener('pointerenter', () => focus(b.dataset.el));
    b.addEventListener('focus', () => focus(b.dataset.el));
    b.addEventListener('click', () => focus(b.dataset.el));
    b.addEventListener('pointerleave', clear);
    b.addEventListener('blur', clear);
  });
}

function initPlay() {
  const tabs = [...document.querySelectorAll('[data-play]')];
  const panel = document.getElementById('play-panel');
  if (!tabs.length || !panel) return;
  // what the bot says with each board (game text: English, in Umbra's voice)
  const SCENES = {
    hunt: { cmd: '/hunt', text: 'Floor 7, Cursed Shibuya. Try not to embarrass me.', alt: 'A Hunt battle board in Discord: your three cards against three enemies, with damage numbers' },
    raid: { cmd: '/raid spawn', text: 'Raid boss, Impossible. Four of you. I brought popcorn.', alt: 'A Raid battle in Discord: three cards against one boss with millions of HP' },
    arena: { cmd: '/arena fight', text: 'Ranked match. Each side lost its strongest card to a ban.', alt: 'A Ranked Arena battle in Discord: two teams of three cards facing each other' },
  };
  const cmd = panel.querySelector('[data-play-cmd]');
  const text = panel.querySelector('[data-play-text]');
  const shot = panel.querySelector('[data-play-shot]');
  const select = (tab) => {
    const sc = SCENES[tab.dataset.play];
    tabs.forEach((t2) => t2.setAttribute('aria-pressed', String(t2 === tab)));
    cmd.textContent = sc.cmd; text.textContent = sc.text;
    shot.classList.remove('is-in');
    shot.src = `img/shots/${tab.dataset.play}.webp`; shot.alt = sc.alt;
    void shot.offsetWidth;
    shot.classList.add('is-in');
  };
  tabs.forEach((tab) => tab.addEventListener('click', () => select(tab)));
}

initPlay();
initRoster();
initClasses();
initLadder();
initWheel();

/* v4: replay the hero pull on hover; fill the bento bars once they are on screen */
(() => {
  const pull = document.querySelector('[data-pull]');
  if (pull) pull.addEventListener('mouseenter', () => {
    pull.classList.add('is-replay');
    void pull.offsetWidth;
    pull.classList.remove('is-replay');
  });
  const tiles = document.querySelectorAll('.tile');
  if (!tiles.length) return;
  if (!('IntersectionObserver' in window)) { tiles.forEach((t) => t.classList.add('is-seen')); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-seen'); io.unobserve(e.target); }
  }), { threshold: 0.25 });
  tiles.forEach((t) => io.observe(t));
})();

/* v4: command palette filter, by command name or by the words of its description */
(() => {
  const input = document.querySelector('[data-cmd-filter]');
  const list = document.querySelector('[data-cmd-list]');
  const empty = document.querySelector('[data-cmd-empty]');
  if (!input || !list) return;
  const rows = [...list.querySelectorAll('.cmd')];
  const apply = () => {
    const q = input.value.trim().toLowerCase().replace(/^\//, '');
    let shown = 0;
    rows.forEach((r) => {
      const hit = !q || r.dataset.cmd.includes(q) || r.textContent.toLowerCase().includes(q);
      r.hidden = !hit;
      r.classList.toggle('is-first', hit && q && shown === 0);
      if (hit) shown += 1;
    });
    if (empty) empty.hidden = shown > 0;
  };
  input.addEventListener('input', apply);
})();

/* hunt.html: a link from the map (or from outside) opens its area */
(() => {
  if (!document.querySelector('.areas')) return;
  // the portraits of an area load when it opens (toggle does not bubble, so it is caught on the way down)
  document.querySelector('.areas').addEventListener('toggle', (e) => {
    e.target.querySelectorAll('img[data-src]').forEach((img) => { img.src = img.dataset.src; img.removeAttribute('data-src'); });
  }, true);
  const open = () => {
    const area = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (!area || !area.matches('.area')) return;
    area.open = true;
    area.scrollIntoView({ block: 'start' });
  };
  window.addEventListener('hashchange', open);
  // the same link twice does not change the hash
  document.querySelectorAll('.path a').forEach((a) => a.addEventListener('click', () => { if (a.hash === location.hash) open(); }));
  open();
})();
