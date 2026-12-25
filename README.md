# Frostworks Inc. — interactive 3D site

A single-page WebGL experience built as a design/behavior study of
[igloo.inc](https://www.igloo.inc/): a snowfall clearing with a lit igloo, a
scroll-driven camera path, two hoverable glass portfolio cubes with detail
panels, a procedural ambient soundtrack, and an ASCII preloader.

All copy, brand names, projects, colours and links live in
[`src/content.js`](src/content.js) and can be swapped without touching the
scene code. Everything visual/audio is generated at runtime — no external
models, textures or audio files are shipped.

## Stack

- [Vite](https://vite.dev/) 8 + vanilla ES modules
- [three.js](https://threejs.org/) r188 (WebGL2): custom GLSL sky, instanced
  igloo blocks, physical transmission glass cubes, `EffectComposer` with
  UnrealBloom + ACES tone mapping + a small vignette/grain finish pass
- `@fontsource/ibm-plex-mono` (self-hosted webfont)
- Web Audio API for the synthesized wind/drone bed and UI blips

## Run

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # outputs dist/
npm run preview    # serves dist at http://127.0.0.1:4173
```

`vite.config.js` sets `preview.allowedHosts: true` so the preview also answers
requests arriving through a tunnel/proxy Host header.

## Controls

- **Scroll** (mouse wheel, touch, keyboard) moves the camera along a
  Catmull-Rom path: igloo → portfolio 01 → portfolio 02 → overview.
- **Hover / click** a glass cube (or its floating label) to open the project
  panel. `Esc`, the close button, or the dimmed backdrop close it; scroll
  position is preserved.
- **SOUND: OFF/ON** (top right) starts/stops the procedural ambient audio.
- **Brand logo** returns to the top of the page.

## Project layout

```
index.html                 meta, static loader, #gl canvas
src/main.js                boot, loader timeline, scroll wiring, render loop
src/content.js             ALL copy/projects/links (single source of truth)
src/ui.js                  HUD, labels, project panel, cursor glow
src/audio.js               Web Audio ambient bed + blips
src/styles.css             layout + responsive rules
src/scene/
  experience.js            renderer, lights, camera path, post-processing
  sky.js                   GLSL sky dome, moon, IBL environment
  terrain.js               procedural snowy terrain mesh
  igloo.js                 instanced ice-block dome, tunnel, crystals, lights
  cubes.js                 glass portfolio cubes + wireframe cage + crystal
  snow.js                  GPU snowfall points + drifting mist sprites
  noise.js                 value noise / fbm / terrain height function
```

## Fallbacks & accessibility

- If WebGL creation fails, the page switches to a CSS gradient backdrop with
  all HUD content still visible.
- `prefers-reduced-motion`: shorter loader, faster camera damping, no camera /
  cube bobbing, lighter snow and no mist drift.
- Respects device pixel ratio caps (2 desktop, 1.5 narrow) and lowers snow
  count / shadow map size on small viewports.
- Canvas is `aria-hidden`; cubes are reachable via their real `<button>`
  labels, the panel is a labelled dialog, and `Esc` closes it.

## Deploying

The build is a static `dist/` folder (relative asset paths, `base: './'`), so
any static host works:

- **Cloudflare Pages**: build command `npm run build`, output `dist`.
- **Vercel**: framework preset Vite / `npm run build` → `dist`.
- **Netlify**: `netlify.toml` is included (`npm run build` → `dist`).
- **GitHub Pages**: publish `dist` (relative paths already work under a
  project sub-path).
- **Quick preview without an account** (ephemeral, only while the process
  lives):

  ```bash
  cloudflared tunnel --url http://127.0.0.1:4173
  ```

  requires `npm run preview` to be running.

Before a public launch with the real brand, replace the placeholder content in
`src/content.js` (currently Frostworks / Polar Labs / Nimbus IP with generic
platform links) and regenerate `public/og.png` if the hero changes.
