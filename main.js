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

/* Scroll progress: --p runs from 0 to 1 on each scene */
const scenes = [...document.querySelectorAll('[data-scene]')];
const pictures = new Map();
const sideways = matchMedia('(min-width: 801px)');
const pointer = [0, 0];
let queued = false, clock = 0;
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
    for (const scene of pictures.keys()) {
      const { top, bottom } = scene.getBoundingClientRect();
      if (top < innerHeight && bottom > 0) { queue(); break; }
    }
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
  for (const canvas of document.querySelectorAll('[data-ascii]')) {
    const picture = asciiScene(canvas);
    if (picture) pictures.set(canvas.closest('[data-scene]'), picture);
  }
  if (!pictures.size) { root.classList.remove('ascii'); return; }
  if (!motion) { for (const s of pictures.values()) s.draw(s.still, 3.2); return; }
  pause.hidden = false;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { pointer[0] = e.clientX / innerWidth * 2 - 1; pointer[1] = 1 - e.clientY / innerHeight * 2; queue(); }
  }, { passive: true });
  requestAnimationFrame(tick);
}

addEventListener('resize', () => {
  for (const s of pictures.values()) { s.resize(); if (!motion) s.draw(s.still, 3.2); }
  if (motion) queue();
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
