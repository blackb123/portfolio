# Brad Studio

One continuous scroll film. You enter through the lens of Brad's glasses, arrive in the port of Douala at dawn, and leave at dusk with your own container on the ship.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # dist/, with one index.html per case study
npm run preview
```

## The story

| Chapter (`data-chapter`) | What happens | What it says |
|---|---|---|
| `top` | Black and white portrait. The port glows in the glasses; scroll flies through the left lens | Who Brad is |
| `about` | Dawn, round the bow of the ship | Where he works and how |
| `journey` | Up the hull, where the draft marks read 2020 to 2025 | Studies and jobs |
| `vendeo` … `eluvin` | Real sites as murals across three stacked containers, along the river. The thirds slide into line, then a second screen wipes in | Live products |
| `ticketflow` … `ai-slides` | Six containers open, each holding a working miniature of the project | Featured work |
| `index` | Four painted containers on the quay | The other projects |
| `stack` | The yard from straight above, one colour per discipline | Skills |
| `process` | Your container: chalk outline, frame, panels, inspection, crane | The five steps |
| `contact` | Dusk. The ship sails with the one red box on its stern | Contact |

Vermilion (`#ff3d12`) is reserved. In the port only the visitor's container has that colour.

## Where to change things

- **Words, English and French:** `src/i18n/locales/*.json`. New copy is under `story`; projects are under `projects.<slug>`.
- **A richer case study:** add `problem`, `approach`, `objectives`, `decisions`, `implementation`, `challenges` or `results` to `projects.<slug>` in both files. Sections appear only when the text exists.
- **Real screenshots:** put `name.webp` (1600×1000) and `name-s.webp` (1200×750) in `public/shots`, then list them under `shots` in `src/data/projects.js` with `kind: "live"`. The mural, the case page and the route are created for you.
- **Live links:** `links: { live: "https://…", source: "https://…" }` in `src/data/projects.js`.
- **Contact details:** `src/data/site.js`.
- **Camera, light and time of day:** `src/world/timeline.js`. Every shot is a key with a position, a target and a time of day. `m: {}` overrides it for phones.
- **Chapter length:** heights in `src/pages/home.css`.
- **Sky colours:** `STOPS` in `src/world/sky.js`.

## How it works

`document` scroll is the only source of truth. `conductor.js` turns it into a camera key, so the same scroll position always gives the same frame, forwards or backwards.

```text
src/world/            the place (three.js, loaded after the page shell)
  World.js            renderer, loading, frame loop, hover and click
  timeline.js         camera script
  composite.js        portrait, lens and final grade in one shader
  port.js             quay, cranes, ship, yard, horizon
  container.js        container geometry
  dioramas.js         the six working miniatures
  murals.js           real sites on container stacks
  assembly.js         the visitor's container
src/story/, src/pages/  the words (React, real HTML, readable without the canvas)
```

All geometry is generated in code. The only image files are the portrait, its depth map and the project screenshots.

- **Slow machines:** resolution adapts to the frame rate. Integrated GPUs start lower.
- **Reduced motion:** the camera cuts between composed frames and ambient movement stops.
- **No WebGL:** the same page as ordinary sections.

## Deploying on Render

Static site, build command `npm install && npm run build`, publish directory `dist`.
