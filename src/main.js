import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles.css';
import { content } from './content.js';
import { Experience } from './scene/experience.js';
import { createUI } from './ui.js';
import { AmbientAudio } from './audio.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const loaderEl = document.getElementById('loader');
const asciiEl = document.getElementById('loader-ascii');
const pctEl = document.getElementById('loader-pct');
const barEl = document.getElementById('loader-bar');

const PATTERN = '=-=++==--==++=-';
function asciiBar(p) {
  const n = 16;
  const shift = Math.floor(p * PATTERN.length * 2);
  let s = '';
  for (let i = 0; i < n; i++) s += PATTERN[(i + shift) % PATTERN.length];
  return s;
}

history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
document.documentElement.classList.add('is-loading');

const audio = new AmbientAudio();
let experience = null;
let ui = null;

const handlers = {
  onHover(index) {
    ui?.setHover(index);
    if (index >= 0) audio.blip(1174.66, 0.07, 0.016);
  },
  onSelect(index) {
    audio.blip(523.25, 0.14, 0.045);
    ui?.openProject(index);
  },
  onOpen() {
    experience?.setFrozen(true);
  },
  onClose() {
    experience?.setFrozen(false);
    syncScroll();
  },
  onSoundToggle: () => audio.toggle(),
  onSoundEnabled() {
    audio.blip(659.25, 0.18, 0.04);
  },
};

const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

function syncScroll() {
  if (!experience || experience.frozen) return;
  experience.setScroll(window.scrollY / maxScroll());
}

function boot() {
  const canvas = document.getElementById('gl');

  try {
    experience = new Experience(canvas, content, { reducedMotion });
    experience.onHover = handlers.onHover;
    experience.onSelect = handlers.onSelect;
  } catch (err) {
    console.error('[frostworks] WebGL init failed:', err);
    document.body.classList.add('no-webgl');
    experience = null;
  }

  ui = createUI(handlers);

  window.addEventListener('scroll', syncScroll, { passive: true });
  window.addEventListener('resize', syncScroll);
  syncScroll();

  // Loader ---------------------------------------------------------------
  const duration = reducedMotion ? 500 : 1500;
  let t0 = 0;
  let displayed = 0;
  let done = false;

  const finish = () => {
    if (done) return;
    done = true;
    const reveal = () => {
      document.documentElement.classList.remove('is-loading');
      loaderEl.classList.add('is-hidden');
      document.body.classList.add('is-ready');
      syncScroll();
      experience?.setScroll(window.scrollY / maxScroll());
      experience?.reveal();
      setTimeout(() => loaderEl.remove(), 1000);
    };
    if (document.fonts?.ready) {
      document.fonts.ready.then(reveal, reveal);
    } else {
      reveal();
    }
  };

  const tickLoader = (now) => {
    if (done) return;
    if (!t0) t0 = now;
    const raw = Math.min(1, (now - t0) / duration);
    const eased = raw * raw * (3 - 2 * raw);
    displayed = Math.max(displayed, eased);
    asciiEl.textContent = asciiBar(displayed);
    pctEl.textContent = `${String(Math.round(displayed * 100)).padStart(2, '0')}%`;
    barEl.style.width = `${(displayed * 100).toFixed(1)}%`;
    if (displayed >= 0.999) {
      finish();
      return;
    }
    requestAnimationFrame(tickLoader);
  };
  requestAnimationFrame(tickLoader);

  // Render loop ----------------------------------------------------------
  const frame = () => {
    if (experience) {
      experience.update();
      ui.updateLabels(experience.getProjectViews());
      ui.setScroll(experience.getScrollProgress());
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot();
