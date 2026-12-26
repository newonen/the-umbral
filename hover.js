/**
 * What answers the pointer.
 *
 * 1. The Rift light: one light per group of cards. It follows the pointer on a spring, crosses the
 *    gap from one card to the next and takes the colour of the art it is over. The card under it
 *    rises and its picture drifts a little. Every value is a spring, so a change of mind halfway
 *    turns smoothly and never restarts.
 * 2. Umbra's aside: a line of hers that changes with the card or the floor you point at.
 * 3. The frame that glides from floor to floor on the Hunt page.
 *
 * With reduced motion (Windows: Animation effects off) nothing rises, drifts or slides: the light and
 * the lines still fade. Without a mouse only the lines change.
 */
const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------- the light */

const GROUPS = [
  ['.doors', '.door'],
  ['.up-home', '.up-lead, .up-side'],
  ['.next ul', 'a'],
  ['.week-cards', 'a'],
];
/** The colour each page's art gives the light. */
const ART = {
  hunt: '#ffb938', heroes: '#9b6bff', classes: '#ff5a26', modes: '#ff2f4a', summon: '#8f5bff', guide: '#a24bff',
};
const BRONZE = '#d99a5b';
const LIFT = calm ? 0 : 5;          // px a card rises
const DRIFT = calm ? 0 : 12;        // px its picture moves, edge to edge
const ZOOM = calm ? 0 : 0.045;
const PRESS = calm ? 0 : 0.015;
const STIFF = 150, DAMP = 25;   // just past critical damping: no wobble

const spring = (x = 0) => ({ x, v: 0, to: x });
function step(s, dt) {
  s.v += ((s.to - s.x) * STIFF - s.v * DAMP) * dt;
  s.x += s.v * dt;
  if (Math.abs(s.to - s.x) < 0.0008 && Math.abs(s.v) < 0.008) { s.x = s.to; s.v = 0; return false; }
  return true;
}

function light(group, selector) {
  const cards = [...group.querySelectorAll(selector)].map((el) => {
    const page = (el.getAttribute('href') || '').replace(/\.html.*/, '');
    el.style.setProperty('--light', ART[page] || BRONZE);
    const make = (cls) => {
      const box = document.createElement('span');
      box.className = cls;
      box.setAttribute('aria-hidden', 'true');
      const dot = document.createElement('i');
      box.append(dot);
      el.append(box);
      return dot;
    };
    return { el, img: el.querySelector(':scope > img:not(.note__umbra)'), wash: make('lit'), rim: make('lit lit--rim'), on: spring(), press: spring(), nx: spring(), ny: spring(), box: null };
  });
  const glow = spring(), px = spring(), py = spring();
  let running = false, last = 0;

  // page coordinates, taken while the cards are at rest: scrolling does not move them
  const measure = () => cards.forEach((c) => {
    const r = c.el.getBoundingClientRect();
    c.box = { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
  });

  function paint() {
    for (const c of cards) {
      if (!c.box) continue;
      const at = `translate3d(${(px.x - c.box.x).toFixed(1)}px, ${(py.x - c.box.y).toFixed(1)}px, 0)`;
      c.wash.style.transform = at;
      c.rim.style.transform = at;
      c.wash.parentNode.style.opacity = c.rim.parentNode.style.opacity = glow.x.toFixed(3);
      const a = c.on.x, p = c.press.x;
      c.el.style.transform = a || p ? `translate3d(0, ${(-LIFT * a).toFixed(2)}px, 0) scale(${(1 - PRESS * p).toFixed(4)})` : '';
      if (c.img) {
        c.img.style.transform = a
          ? `scale(${(1 + ZOOM * a).toFixed(4)}) translate3d(${(-c.nx.x * DRIFT * a).toFixed(2)}px, ${(-c.ny.x * DRIFT * a).toFixed(2)}px, 0)` : '';
      }
    }
  }
  function tick(now) {
    // a frame can carry a time from before the pointer moved: the first one always takes a step
    let rest = last ? Math.min(Math.max((now - last) / 1000, 0.001), 0.05) : 1 / 120, busy = false;
    last = now;
    // small fixed steps keep the spring the same on a 60 Hz and a 144 Hz screen
    while (rest > 0) {
      const dt = Math.min(rest, 1 / 120);
      rest -= dt;
      busy = false;
      for (const s of [glow, px, py, ...cards.flatMap((c) => [c.on, c.press, c.nx, c.ny])]) if (step(s, dt)) busy = true;
    }
    paint();
    running = busy;
    if (busy) requestAnimationFrame(tick);
  }
  const wake = () => { if (!running) { running = true; last = 0; requestAnimationFrame(tick); } };

  let mouseAt = null;   // where the pointer is on the screen, while it is over the group
  const aim = (target) => {
    const x = mouseAt.x + scrollX, y = mouseAt.y + scrollY;
    if (!cards[0].box || (!glow.to && !cards.some((c) => c.on.x))) measure();
    // a light that was out comes on where the pointer is
    if (glow.x < 0.02) { px.x = x; py.x = y; px.v = py.v = 0; }
    glow.to = 1; px.to = x; py.to = y;
    for (const c of cards) {
      const over = c.el.contains(target);
      c.on.to = over ? 1 : 0;
      if (!over) { c.press.to = 0; continue; }
      c.nx.to = (x - c.box.x) / c.box.w - 0.5;
      c.ny.to = (y - c.box.y) / c.box.h - 0.5;
    }
    wake();
  };
  const leave = () => {
    mouseAt = null;
    if (!cards[0].box) return;
    glow.to = 0;
    cards.forEach((c) => { c.on.to = 0; c.press.to = 0; });
    wake();
  };
  group.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    mouseAt = { x: e.clientX, y: e.clientY };
    aim(e.target);
  });
  group.addEventListener('pointerleave', leave);
  group.addEventListener('pointerdown', (e) => { const c = cards.find((k) => k.el.contains(e.target)); if (c && c.box && e.pointerType !== 'touch') { c.press.to = 1; wake(); } });
  addEventListener('pointerup', () => { if (cards.some((c) => c.press.to)) { cards.forEach((c) => { c.press.to = 0; }); wake(); } });
  // the wheel moves the cards under a pointer that stays still
  addEventListener('scroll', () => {
    if (!mouseAt) return;
    const under = document.elementFromPoint(mouseAt.x, mouseAt.y);
    if (under && group.contains(under)) aim(under); else leave();
  }, { passive: true });
  // a new size or a new language moves the cards: drop everything and measure again on the next move
  new ResizeObserver(() => {
    mouseAt = null;
    for (const s of [glow, ...cards.flatMap((c) => [c.on, c.press, c.nx, c.ny])]) { s.x = s.v = s.to = 0; }
    paint();
    cards.forEach((c) => { c.box = null; });
  }).observe(group);
}

/* ---------------------------------------------------------------- Umbra's aside (game text: English) */

const SAYS = {
  'hunt.html': ['tea', '324 floors and no lift. Bring snacks.'],
  'heroes.html': ['judge', "You're here for Luffy. Everyone is here for Luffy."],
  'classes.html': ['think', 'The page people read right after they lose.'],
  'modes.html': ['popcorn', "Bring three friends. You'll want someone to blame."],
  'summon.html': ['gold', "I print the odds so you can't say I lied."],
  'guide.html': ['wave', "Read it. I'm tired of explaining /start."],
  'Rift Crawler': ['sus', 'Three of them. They go for the ankles.'],
  'Hollow Husk': ['ko', 'Nobody home. It still hits you.'],
  'Void Whisperer': ['nope', "Whatever it asks, don't answer."],
  'Hex Weaver': ['think', "It knits. You won't like the sweater."],
  'Shade Priest': ['pray', "He's praying for you. Bad sign."],
  'Gloom Hound': ['peek', 'Good boy. Terrible breath.'],
  'Abyss Maw': ['shock', "It's mostly teeth. I looked for the rest."],
  'Rift Reaver': ['battle', 'The last floor before the boss, and he knows it.'],
  duo: ['clap', 'Two heroes. They rehearsed. Did you?'],
  mid: ['smirk', 'Halfway up. This one skipped lunch.'],
  boss: ['rage', 'The one from the poster. Wipe your feet.'],
};

function aside(box) {
  const text = box.querySelector('[data-says]'), face = box.querySelector('img');
  const first = [face.getAttribute('src'), text.textContent];
  let now = first[1], turn = 0;
  return async (key) => {
    const line = Array.isArray(key) ? key : SAYS[key];
    const [src, words] = line ? [`img/umbra/umbra_${line[0]}.webp`, line[1]] : first;
    if (words === now) return;
    now = words;
    const mine = ++turn;
    const parts = [text, face];
    const out = calm ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-4px)', filter: 'blur(3px)' };
    await Promise.all(parts.map((p) => p.animate(out, { duration: 130, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' }).finished)).catch(() => {});
    if (mine !== turn) return;   // she is already on to the next one
    text.textContent = words;
    face.src = src;
    const enter = calm ? { opacity: [0, 1] } : { opacity: [0, 1], transform: ['translateY(6px)', 'none'], filter: ['blur(3px)', 'none'] };
    parts.forEach((p, i) => {
      p.getAnimations().forEach((a) => a.cancel());
      p.animate(enter, { duration: 420, delay: i ? 0 : 40, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
    });
  };
}

/* ---------------------------------------------------------------- set it up */

if (mouse) {
  document.documentElement.classList.add('has-light');
  GROUPS.forEach(([box, cards]) => document.querySelectorAll(box).forEach((el) => light(el, cards)));
}

const doors = document.querySelector('.doors'), doorSays = document.querySelector('[data-umbra="doors"]');
if (doors && doorSays) {
  const say = aside(doorSays);
  let back = 0;
  const tell = (e) => { const d = e.target.closest('.door'); if (d) { clearTimeout(back); say(d.getAttribute('href')); } };
  doors.addEventListener('pointerover', tell);
  doors.addEventListener('focusin', tell);
  doors.addEventListener('pointerleave', () => { back = setTimeout(say, 600); });
}

// summon.js sends her a line of its own for every pack
const packSays = document.querySelector('[data-umbra="summon"]');
if (packSays) {
  const say = aside(packSays);
  document.addEventListener('umbral:says', ({ detail: line }) => say(line));
}

// hunt-tower.js says which floor is open, from the tower or from the list
const floors = document.querySelector('.floors'), floorSays = document.querySelector('[data-umbra="floors"]');
if (floors && floorSays) {
  const say = aside(floorSays), items = [...floors.children], host = floors.parentElement;
  const frame = document.createElement('span');
  frame.className = 'glide';
  frame.setAttribute('aria-hidden', 'true');
  host.append(frame);
  let shown = 0, back = 0, hide = 0;
  const place = (glide) => {
    const a = items[shown - 1].getBoundingClientRect(), b = host.getBoundingClientRect();
    if (!glide) frame.style.transition = 'none';
    frame.style.width = `${a.width}px`;
    frame.style.height = `${a.height}px`;
    frame.style.transform = `translate3d(${a.left - b.left}px, ${a.top - b.top}px, 0)`;
    if (!glide) { void frame.offsetWidth; frame.style.transition = ''; }
  };
  new ResizeObserver(() => { if (shown) place(false); }).observe(floors);
  document.addEventListener('umbral:floor', ({ detail: n }) => {
    clearTimeout(back);
    clearTimeout(hide);
    const li = items[n - 1];
    if (!li) {
      // between two floors the pointer is on none for a moment: wait before letting go
      hide = setTimeout(() => { shown = 0; frame.style.opacity = 0; }, 90);
      back = setTimeout(say, 600);
      return;
    }
    // the first floor does not slide in from the corner
    const glide = shown > 0;
    shown = n;
    place(glide);
    frame.style.opacity = 1;
    say(li.dataset.floor);
  });
}
