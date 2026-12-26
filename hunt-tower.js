/**
 * Tower: one Hunt area as a tapering tower of eighteen floors, a boss landing
 * jutting out on every third. The floor under the pointer slides out of the
 * tower and the floors above it lift, staggered outwards from it. At rest the
 * top floor, where the area's boss sits, hangs open and is the bright one.
 * Drawn with the Hairline engine (hairline/kernel.js, MIT, Lucas Marques), loaded only when the section is near.
 *
 * Discrete items: tweens, a stagger by distance, and a hit test on the resting
 * front corners, which never move.
 */
function figure() {
const {
  Cam, disposer, facing, fit, mk, pointer, prism, proj, put, register, rings, solid, tdone, tset, tval, tween,
} = window.HL;

const N = 18, STEP = 40, GAP = 1.3, REST_LIFT = 9;
const isBoss = (n) => n % 3 === 0;
/** Floors left ajar where somebody stopped climbing: number to slide. */
const AJAR = { 4: 5, 9: 9, 13: 4 };

/** The eighteen floors, bottom to top: footprint half-width and the heights they stand between. */
function plan() {
  const floors = [];
  let z = 0;
  for (let n = 1; n <= N; n++) {
    const t = isBoss(n) ? 6.4 : 4, half = 45 - n * 1.05 + (isBoss(n) ? 5 : 0);
    floors.push({ n, half, z0: z, z1: z + t });
    z += t + GAP;
  }
  return floors;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let open = value, act = 0;
  const floors = plan(), top = floors[N - 1], base = floors[2].half;

  const C = Cam(45, 0.5, 1.4);
  fit(C, [[-base, -base, 0], [base, base, 0], [base, -base, 0], [-base, base, 0], [-top.half, -top.half, top.z1 + 18], [base + 24, 0, 0]], 200, 166);
  const P = proj(C), front = facing(C), g = mk("g", {}, svg);

  for (const f of floors) {
    const h = f.half;
    [f.ring, f.inner] = rings(-h, -h, h, h, isBoss(f.n) ? 7 : 5, isBoss(f.n) ? 2 : 1.2);
    f.el = solid(g);
    f.out = tween(AJAR[f.n] || 0);
    f.up = tween(f.n === N ? REST_LIFT : 0);
    f.drawn = "";
    f.y = P(h, h, (f.z0 + f.z1) / 2)[1];
  }
  // the boss's seat, two blocks on the top floor: it moves with that floor
  const seat = [rings(-13, -13, 13, 13, 4, 1.4), rings(-13, -13, -5, 13, 3, 1.2)].map(([ring, inner], i) => ({ ring, inner, z: i ? [4, 17] : [0, 4], el: solid(g) }));

  const shift = (ring, dx) => ring.map((q) => ({ ...q, u: q.u + dx }));
  function draw(f, out, up) {
    const key = out.toFixed(2) + "," + up.toFixed(2);
    if (key === f.drawn) return;
    f.drawn = key;
    put(f.el, prism(P, front, shift(f.ring, out), shift(f.inner, out), f.z0 + up, f.z1 + up));
    if (f.n === N) for (const s of seat) put(s.el, prism(P, front, shift(s.ring, out), shift(s.inner, out), f.z1 + up + s.z[0], f.z1 + up + s.z[1]));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const f of floors) {
      draw(f, tval(f.out, now), tval(f.up, now));
      if (!tdone(f.out, now) || !tdone(f.up, now)) moving = true;
    }
    return moving;
  });
  bag.add(B.unregister);

  /** The floor whose resting front the point is on: both faces run up at 1:2 from the front corner. */
  function hit([x, y]) {
    const off = Math.abs(x - P(0, 0, 0)[0]), v = y + off / 2;
    if (off > 104 || v > floors[0].y + 14 || y < P(-top.half, -top.half, top.z1 + REST_LIFT)[1] - 26) return 0;
    return floors.reduce((a, b) => (Math.abs(b.y - v) < Math.abs(a.y - v) ? b : a)).n;
  }

  /** Opens the tower at floor n; 0 closes it back to rest. */
  function pick(n, again) {
    if (n === act && !again) return;
    const now = performance.now(), from = n || act;
    act = n;
    for (const f of floors) {
      const delay = Math.abs(f.n - from) * STEP;
      tset(f.out, n ? (f.n === n ? open * 1.6 : 0) : AJAR[f.n] || 0, now, delay);
      tset(f.up, n ? (f.n > n ? open : 0) : f.n === N ? REST_LIFT : 0, now, delay);
      f.el.sil.classList.toggle("hi", f.n === (n || N));
    }
    read.textContent = n ? `floor ${n}` : "rest";
    B.wake();
  }

  top.el.sil.classList.add("hi");
  bag.add(pointer(stage, { move: (p) => pick(hit(p)), down: (p) => pick(hit(p)), leave: () => pick(0) }));
  bag.add(() => svg.replaceChildren());

  return {
    pick,
    set: (v) => { open = v; if (act) pick(act, true); },
    destroy: bag.dispose,
  };
}
return mount;
}

const stage = document.querySelector('[data-tower]');
const frame = stage?.parentElement;
const items = [...document.querySelectorAll('.floors li')];

function start() {
  window.HL.inject(document);
  const svg = window.HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
  const read = {
    set textContent(text) {
      const n = Number(text.split(' ')[1]) || 0;
      items.forEach((li, i) => li.classList.toggle('is-on', i + 1 === n));
      document.dispatchEvent(new CustomEvent('umbral:floor', { detail: n }));
    },
  };
  const tower = figure()({ stage, svg, read }, 11);
  // the list opens the tower too
  items.forEach((li, i) => {
    li.addEventListener('pointerenter', () => tower.pick(i + 1));
    // a finger leaves as soon as it lifts: after a tap the floor stays open
    li.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') tower.pick(0); });
  });
}

if (stage) {
  const near = new IntersectionObserver((seen) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    near.disconnect();
    const engine = document.createElement('script');
    engine.src = 'hairline/kernel.js';
    engine.onload = start;
    engine.onerror = () => { frame.hidden = true; };
    document.head.append(engine);
  }, { rootMargin: '600px' });
  near.observe(frame);
}
