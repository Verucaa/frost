import { content } from './content.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function createUI(handlers) {
  const root = document.getElementById('ui');

  const projectLabels = content.projects
    .map(
      (p, i) => `
      <button class="project-label" type="button" data-index="${i}" style="--accent:${p.accent}" aria-label="Explore ${p.title}">
        <span class="project-label__index">${p.index}</span>
        <span class="project-label__title">${p.title}</span>
        <span class="project-label__meta"><span>${p.date}</span><em>${content.clickHint} ↗</em></span>
      </button>`,
    )
    .join('');

  const footerLinks = content.social
    .map((s) => `<a href="${s.link}" target="_blank" rel="noopener noreferrer">${s.name}</a>`)
    .join('');

  root.innerHTML = `
    <div class="cursor-glow" id="cursor-glow" aria-hidden="true"></div>
    <div class="hud" id="hud">
      <header class="header">
        <a class="brand" href="#" id="brand-home" aria-label="${content.brand} — back to top">
          <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square" aria-hidden="true">
            <path d="M4 26h24" />
            <path d="M6 26v-4h20v4" />
            <path d="M8 22a8 8 0 0 1 16 0" />
            <path d="M5.5 18h5M21.5 18h5" />
            <path d="M10 13.5l3-2M19 11.5l3 2" />
            <path d="M12.5 26v-5.2a3.5 3.5 0 0 1 7 0V26" />
          </svg>
          <span class="brand__name">${content.brandMark}</span>
        </a>
        <button class="sound" id="sound-toggle" type="button" aria-pressed="false">
          <span class="sound__bars" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="sound__label" id="sound-label">SOUND: OFF</span>
        </button>
      </header>
      <aside class="manifesto" id="manifesto">
        <p class="manifesto__title">${content.manifesto.title}</p>
        <p class="manifesto__text">${content.manifesto.text}</p>
      </aside>
      <div class="scroll-prompt" id="scroll-prompt">
        <span class="scroll-prompt__line" aria-hidden="true"></span>
        <span>${content.scrollPrompt}</span>
      </div>
      <footer class="footer">
        <div class="footer__copy"><span>${content.copyright}</span><span>${content.rights}</span></div>
        <div class="footer__follow">
          <span>${content.follow}</span>
          <span class="footer__links">${footerLinks}</span>
        </div>
      </footer>
    </div>
    ${projectLabels}
    <div class="scrim" id="scrim" aria-hidden="true"></div>
    <aside class="panel" id="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title" aria-hidden="true">
      <div class="panel__head">
        <span class="panel__eyebrow">////// SUMMARY</span>
        <button class="panel__close" id="panel-close" type="button">CLOSE <span aria-hidden="true">✕</span></button>
      </div>
      <div class="panel__body" id="panel-body"></div>
    </aside>
  `;

  const manifesto = root.querySelector('#manifesto');
  const scrollPrompt = root.querySelector('#scroll-prompt');
  const labels = Array.from(root.querySelectorAll('.project-label'));
  const labelOpacity = new Array(labels.length).fill(0);
  const panel = root.querySelector('#panel');
  const panelBody = root.querySelector('#panel-body');
  const scrim = root.querySelector('#scrim');
  const closeBtn = root.querySelector('#panel-close');
  const soundBtn = root.querySelector('#sound-toggle');
  const soundLabel = root.querySelector('#sound-label');
  const brand = root.querySelector('#brand-home');
  const cursorGlow = root.querySelector('#cursor-glow');

  let lastFocus = null;
  let activeIndex = -1;

  const isOpen = () => panel.classList.contains('is-open');

  function fillPanel(index) {
    const p = content.projects[index];
    if (!p) return;
    panel.style.setProperty('--accent', p.accent);

    const socialPills = p.social
      .map(
        (s) =>
          `<a class="pill" href="${s.link}" target="_blank" rel="noopener noreferrer">${s.name} <span class="pill__arrow" aria-hidden="true">↗</span></a>`,
      )
      .join('');
    const linkPills = p.links
      .map(
        (l) =>
          `<a class="pill pill--accent" href="${l.link}" target="_blank" rel="noopener noreferrer">${l.name} <span class="pill__arrow" aria-hidden="true">↗</span></a>`,
      )
      .join('');

    panelBody.innerHTML = `
      <p class="panel__id" style="color:${p.accent}">${p.index}</p>
      <h2 class="panel__title" id="panel-title">${p.title}</h2>
      <p class="panel__date">${p.date}</p>
      <div class="panel__text">${p.summary.map((t) => `<p>${t}</p>`).join('')}</div>
      <div class="panel__section">
        <h4>${p.socialTitle}</h4>
        <div class="pills">${socialPills}</div>
      </div>
      <div class="panel__section">
        <h4>${p.linkTitle}</h4>
        <div class="pills">${linkPills}</div>
      </div>
      <div class="panel__foot">// END OF FILE — ${p.title.toUpperCase()}</div>
    `;
    panelBody.scrollTop = 0;
  }

  function openProject(index) {
    if (isOpen()) return;
    const p = content.projects[index];
    if (!p) return;
    activeIndex = index;
    lastFocus = document.activeElement;
    fillPanel(index);
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    scrim.classList.add('is-open');
    scrim.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('is-locked');
    handlers.onOpen?.(index);
    requestAnimationFrame(() => closeBtn.focus({ preventScroll: true }));
  }

  function closeProject() {
    if (!isOpen()) return;
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    scrim.classList.remove('is-open');
    scrim.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('is-locked');
    activeIndex = -1;
    handlers.onClose?.();
    if (lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus({ preventScroll: true });
    }
    lastFocus = null;
  }

  // Labels -----------------------------------------------------------------
  labels.forEach((el, i) => {
    el.tabIndex = -1;
    el.addEventListener('click', () => {
      if (labelOpacity[i] > 0.5) handlers.onSelect?.(i);
    });
  });

  // Panel controls ---------------------------------------------------------
  closeBtn.addEventListener('click', closeProject);
  scrim.addEventListener('click', closeProject);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) {
      e.preventDefault();
      closeProject();
    }
  });

  // Brand returns to the top of the journey --------------------------------
  brand.addEventListener('click', (e) => {
    e.preventDefault();
    if (isOpen()) closeProject();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Sound toggle -----------------------------------------------------------
  soundBtn.addEventListener('click', async () => {
    const on = await handlers.onSoundToggle?.();
    soundBtn.classList.toggle('is-on', Boolean(on));
    soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    soundLabel.textContent = on ? 'SOUND: ON' : 'SOUND: OFF';
    if (on) handlers.onSoundEnabled?.();
  });

  // Scroll-driven HUD ------------------------------------------------------
  function setScroll(p) {
    const mo = 1 - smooth(0.025, 0.15, p);
    manifesto.style.opacity = mo.toFixed(3);
    manifesto.style.transform = `translate3d(0, ${(-16 * (1 - mo)).toFixed(1)}px, 0)`;
    manifesto.style.visibility = mo < 0.02 ? 'hidden' : 'visible';

    const so = 1 - smooth(0.0, 0.06, p);
    scrollPrompt.style.opacity = so.toFixed(3);
    scrollPrompt.style.visibility = so < 0.02 ? 'hidden' : 'visible';
  }

  function updateLabels(views) {
    for (let i = 0; i < labels.length; i++) {
      const el = labels[i];
      const v = views[i];
      if (!v || v.opacity <= 0.01) {
        if (labelOpacity[i] !== 0) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          el.tabIndex = -1;
          labelOpacity[i] = 0;
        }
        continue;
      }
      labelOpacity[i] = v.opacity;
      el.style.transform = `translate3d(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.opacity = v.opacity.toFixed(3);
      el.style.pointerEvents = v.opacity > 0.6 ? 'auto' : 'none';
      el.tabIndex = v.opacity > 0.6 ? 0 : -1;
    }
  }

  function setHover(index) {
    labels.forEach((el, i) => el.classList.toggle('is-hover', i === index));
  }

  // Soft light that follows the cursor over the ice --------------------------
  if (window.matchMedia('(pointer: fine)').matches) {
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    window.addEventListener(
      'pointermove',
      (e) => {
        tx = e.clientX;
        ty = e.clientY;
      },
      { passive: true },
    );
    const glowFrame = () => {
      x += (tx - x) * 0.1;
      y += (ty - y) * 0.1;
      cursorGlow.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      requestAnimationFrame(glowFrame);
    };
    requestAnimationFrame(glowFrame);
  }

  return {
    setScroll,
    updateLabels,
    setHover,
    openProject,
    closeProject,
    isPanelOpen: isOpen,
  };
}
