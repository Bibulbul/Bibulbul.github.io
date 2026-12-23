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

if (document.documentElement.classList.contains('motion')) {
  for (const dot of document.querySelectorAll('.face-dots-skin circle')) {
    dot.style.setProperty('--x', `${(Math.random() - .5) * 520}px`);
    dot.style.setProperty('--y', `${(Math.random() - .5) * 300}px`);
  }

  const videos = document.getElementById('videos');
  const sideways = matchMedia('(min-width: 801px)');
  const scenes = [...document.querySelectorAll('[data-scene]')];
  let queued = false;
  function update() {
    queued = false;
    for (const scene of scenes) {
      const { top, left, height } = scene.getBoundingClientRect();
      if (top > innerHeight || top + height < 0) continue;
      const pinned = height > innerHeight * 1.5;
      let p = pinned ? -top / (height - innerHeight) : (innerHeight - top) / (innerHeight + height);
      if (scene.matches('.lab')) p = sideways.matches ? (innerWidth * .95 - left) / (innerWidth * .6) : (innerHeight - top) / (innerHeight * .75);
      scene.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(4));
    }
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();

  // Tabbing to a lab that is off to the side: scroll the page until that lab is centred
  videos.addEventListener('focusin', e => {
    const target = e.target.closest('.lab, .videos-end');
    if (!sideways.matches || !target || !e.target.matches(':focus-visible')) return;
    const stage = videos.querySelector('.stage'), track = videos.querySelector('.track');
    stage.scrollLeft = 0;
    const x = target.getBoundingClientRect().left - track.getBoundingClientRect().left + target.offsetWidth / 2 - innerWidth / 2;
    const p = Math.min(1, Math.max(0, x / (track.offsetWidth - innerWidth)));
    scrollTo({ top: videos.offsetTop + p * (videos.offsetHeight - innerHeight), behavior: 'instant' });
  });
}
