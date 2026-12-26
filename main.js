const root = document.documentElement;
const motion = root.classList.contains('motion');
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/* Menu */
const nav = document.getElementById('nav');
const menu = document.querySelector('.menu-btn');
function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? 'Close' : 'Menu';
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', () => setMenu(false));
addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
});

/* Videos: the player loads only when asked for */
for (const button of document.querySelectorAll('[data-video]')) {
  button.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${button.dataset.video}?autoplay=1`;
    frame.title = button.dataset.title;
    frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    button.replaceWith(frame);
    frame.focus();
  });
}

/* Certificates */
const viewer = document.querySelector('.viewer');
for (const button of document.querySelectorAll('[data-cert]')) {
  button.addEventListener('click', () => {
    const img = button.querySelector('img');
    const big = viewer.querySelector('img');
    big.src = img.src;
    big.alt = img.alt.replace('Enlarge the', 'The');
    viewer.showModal();
  });
}
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

/* WajahKu: a face as the grid of pixel values a model receives. Low numbers are dark, so they draw the features. */
const skin = document.querySelector('.face-skin');
for (let y = -110; y <= 110; y += 10) for (let x = -88; x <= 88; x += 8) {
  if ((x / 90) ** 2 + (y / 112) ** 2 > 1) continue;
  const side = Math.abs(x);
  const feature = ((side - 36) / 15) ** 2 + ((y + 20) / 11) ** 2 < 1        // eyes
    || (side > 18 && side < 56 && Math.abs(y + 45 - (side - 37) ** 2 / 60) < 5) // brows
    || (side < 10 && y === 20)                                                // nose
    || (side < 42 && Math.abs(y - 62 + (x / 42) ** 2 * 18) < 7);              // mouth
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  t.textContent = feature ? '01'[(side + y & 2) / 2] : '6789'[(x * 3 + y * 7 & 12) / 4];
  if (feature) t.classList.add('dark');
  t.setAttribute('x', 120 + x);
  t.setAttribute('y', 123 + y);
  t.style.setProperty('--x', `${(Math.random() - .5) * 620}px`);
  t.style.setProperty('--y', `${(Math.random() - .5) * 340}px`);
  skin.append(t);
}

/* Backdrop: the journey passes one place per section, in the order of kinds[] in ascii.js */
const STOPS = ['.about', ...[1, 2, 3, 4].map(n => `.skill-group:nth-of-type(${n})`), '.index', '.green', '.detail-wajah', '.videos', '.papers', '.certs', '.contact'].map(s => document.querySelector(s));
const covers = document.querySelectorAll('.hero, .city');
const texts = [...document.querySelectorAll('main :is(h2, h3, h4, p, dt, dd, li, figcaption, li > a), .index a > *, .face, footer p')]
  .filter(e => !e.closest('.hero, .city') && !(e.matches('li') && e.querySelector('h3, p, a, button')))
  .map(e => { const r = document.createRange(); r.selectNodeContents(e); return r; });
const VEIL = [150, 76, 24];
function drawBackdrop() {
  for (const c of covers) { const r = c.getBoundingClientRect(); if (r.top <= 0 && r.bottom >= innerHeight) return; }
  /* halfway down the screen decides where the camera is between two stops */
  const at = STOPS.map(s => { const r = s.getBoundingClientRect(); return r.top + r.height / 2 - innerHeight / 2; });
  const next = at.findIndex(y => y > 0);
  const p = !motion ? 0 : next < 0 ? at.length - 1.001 : next ? next - 1 + at[next - 1] / (at[next - 1] - at[next]) : 0;
  /* the characters step back behind text: strongly under it, softly around it. Out of 255. */
  if (veiled !== scrollY + innerWidth * 1e6) {
    veiled = scrollY + innerWidth * 1e6;
    const { cols, rows, cw, ch } = backdrop.size(), cells = new Uint8Array(cols * rows).fill(VEIL[0]);
    const boxes = texts.map(t => t.getBoundingClientRect()).filter(r => r.width && r.bottom > -40 && r.top < innerHeight + 40 && r.right > 0 && r.left < innerWidth);
    for (const [pad, level] of [[30, VEIL[1]], [12, VEIL[2]]]) for (const r of boxes) {
      const x0 = clamp(Math.floor((r.left - pad) / cw), 0, cols), x1 = clamp(Math.ceil((r.right + pad) / cw), 0, cols);
      const y0 = clamp(Math.floor((r.top - pad) / ch), 0, rows), y1 = clamp(Math.ceil((r.bottom + pad) / ch), 0, rows);
      for (let y = y0; y < y1; y++) cells.fill(level, (rows - 1 - y) * cols + x0, (rows - 1 - y) * cols + x1);
    }
    backdrop.veil(cells);
  }
  backdrop.draw(p, motion ? clock : 3.2, pointer);
}

/* Scroll progress: --p runs from 0 to 1 on each scene */
const scenes = [...document.querySelectorAll('[data-scene]')];
const pictures = new Map();
const sideways = matchMedia('(min-width: 801px)');
const pointer = [0, 0];
let queued = false, clock = 0, backdrop, veiled;
function update() {
  queued = false;
  for (const scene of scenes) {
    const { top, left, height } = scene.getBoundingClientRect();
    if (top > innerHeight || top + height < 0) continue;
    const pinned = height > innerHeight * 1.4;
    let p = pinned ? -top / (height - innerHeight) : (innerHeight - top) / (innerHeight + height);
    if (scene.matches('.lab')) p = sideways.matches ? (innerWidth * .95 - left) / (innerWidth * .6) : (innerHeight - top) / (innerHeight * .75);
    p = clamp(p);
    scene.style.setProperty('--p', p.toFixed(4));
    pictures.get(scene)?.draw(p, clock, pointer);
  }
  if (backdrop) drawBackdrop();
}
function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }

/* ASCII scenes: machines and traffic tick at 12 frames a second, only while on screen, until paused */
const pause = document.querySelector('.pause');
let paused = false, last = 0;
function tick(now) {
  if (paused) return;
  if (now - last >= 80) {
    clock += Math.min(now - last, 100) / 1000;
    last = now;
    queue();
  }
  requestAnimationFrame(tick);
}
pause.addEventListener('click', () => {
  paused = !paused;
  pause.textContent = paused ? 'Play motion' : 'Pause motion';
  if (!paused) requestAnimationFrame(tick);
});

async function startAscii() {
  await document.fonts.load('700 40px "Martian Mono"').catch(() => {});
  root.classList.add('ascii');
  const back = document.querySelector('.backdrop');
  if (motion) {
    addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') { pointer[0] = e.clientX / innerWidth * 2 - 1; pointer[1] = 1 - e.clientY / innerHeight * 2; queue(); }
    }, { passive: true });
    requestAnimationFrame(tick);
  } else addEventListener('scroll', () => backdrop && drawBackdrop(), { passive: true });
  /* each scene appears as soon as it is ready; until then its still picture shows */
  await Promise.all([...document.querySelectorAll('canvas')].map(async canvas => {
    const picture = await asciiScene(canvas);
    if (!picture) return;
    if (canvas === back) backdrop = picture;
    else pictures.set(canvas.closest('[data-scene]'), picture);
    if (motion) { pause.hidden = false; queue(); }
    else if (canvas === back) drawBackdrop();
    else picture.draw(picture.still, 3.2);
  }));
  if (!pictures.size) root.classList.remove('ascii');
}

addEventListener('resize', () => {
  for (const s of pictures.values()) { s.resize(); if (!motion) s.draw(s.still, 3.2); }
  backdrop?.resize();
  veiled = null;
  if (motion) queue(); else if (backdrop) drawBackdrop();
});

if (motion) {
  addEventListener('scroll', queue, { passive: true });
  update();

  /* Tabbing to a lab that is off to the side: scroll the page until that lab is centred */
  const videos = document.getElementById('videos');
  videos.addEventListener('focusin', e => {
    const target = e.target.closest('.lab, .videos-end');
    if (!sideways.matches || !target || !e.target.matches(':focus-visible')) return;
    const stage = videos.querySelector('.stage'), track = videos.querySelector('.track');
    stage.scrollLeft = 0;
    const x = target.getBoundingClientRect().left - track.getBoundingClientRect().left + target.offsetWidth / 2 - innerWidth / 2;
    const p = clamp(x / (track.offsetWidth - innerWidth));
    scrollTo({ top: videos.offsetTop + p * (videos.offsetHeight - innerHeight), behavior: 'instant' });
  });
}
startAscii();
