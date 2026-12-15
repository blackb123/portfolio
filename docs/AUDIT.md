# BRADSTUDIO — Audit & Creative Direction

_Phase 1 deliverable, written before the refactor._

## 1. Existing architecture

| Area | Finding |
|---|---|
| Framework | React 19 + Vite 7, plain JSX (no TypeScript installed) |
| Structure | `frontend/components/*.jsx` sit **outside** `src/`; `src/App.jsx` imports them via `../components` |
| Routing | `react-router-dom` installed but unused — single page, no case-study routes |
| Styling | Three systems at once: Tailwind v4 (`@tailwindcss/vite`), Bootstrap 5 (linked from `./node_modules/...` in `index.html`, which breaks in production builds), plus `App.css`. The build ships **287 KB of CSS** |
| Motion | Framer Motion `whileInView` fades on almost every element; Swiper coverflow for projects; `react-typed` |
| i18n | i18next EN/FR JSON, language detector + localStorage. All content lives in the locale files (good separation) |
| Bundle | 563 KB JS (172 KB gzip), one chunk |
| SEO | Title only. No meta description, OG, canonical, structured data or favicon (it's `vite.svg`) |
| Deploy | Render (static). `gh-pages` script left over. No SPA rewrite config in the repo |
| Package hygiene | `boostrap` (typo package), `bootstrap`, `swiper` and `react-typed` will all be unused after the refactor |

## 2. Current design limitations

- The hero is a single flattened PNG with "BRAD EMERY" **baked into the pixels**: not selectable, not translatable, blurry at large sizes, and it can't be animated.
- Every section uses the same recipe: sticky orange label on the left, content on the right, black background, fade-up. Nothing in the visual rhythm changes over the 12 sections.
- Projects sit in a coverflow carousel: most of the work is hidden, and **five different projects reuse the same `python.png` cover**, so they look interchangeable.
- The narrative is fragmented: Solutions, Services, Plans, Use cases and Mobile all repeat the same "what I offer" story.
- Generic UI idioms (pills, cards, glow buttons) make it read as a template.
- Bug: every WhatsApp link points to `wa.me/671810319`, which is missing the `237` country code, so the links don't reach the right number.
- Bug: project image paths are `/src/assets/...` strings, which only resolve on the dev server.

## 3. Content inventory (authentic: preserve)

- **Identity:** Brad Emery / Brad Studio · Fullstack developer · Douala, Cameroon · 5+ years · emerybrad4@gmail.com · WhatsApp +237 671 810 319
- **Socials:** GitHub `brad-emery`, LinkedIn, X `@BradEmery99`, Instagram `brad.emery99`
- **Positioning:** "builds real products for founders and teams", "clear interfaces, sharp decisions, fast execution", "I don't just build interfaces — I design complete systems that move your operations forward."
- **Projects (10):** TicketFlow, School Management, Online Exam Platform, Voice Control Agent, AI PowerPoint Generator, Google Drive Report Automation, Inventory (C#/WinForms), Support Chatbot, Workflow Automation Tool, Web Radio (MNLV Media). None has a live URL (all are `TODO`).
- **Journey:** 6 education milestones (2020–2025) and 3 roles (Chiala IT 2023, PEFSCOM 2024, MNLV Media 2025).
- **Skills:** six groups (Product & Web, Automation & Backend, Infra, DevOps, AI, Mobile) plus languages evidenced by the projects and journey (PHP, MySQL, C#, SQLite, MongoDB, WebSocket, Unity, Pygame).
- **Process:** 5 steps. **Solutions:** 5 areas. **FAQ:** 5 Q&As. **Plans:** 6 offerings.
- **Excluded on purpose:** PostgreSQL and Redis appear in the brief but **nowhere in the portfolio**, so they are not shown. A "TODO: add mobile frameworks" placeholder skill is removed.

## 4. Reusable assets

- `heroimgmobile.png`: its top half is a clean B&W portrait. **Cropped** to `img/portrait.webp` (22 KB).
- `me.jpeg`: an editorial mirror self-portrait, kept as `img/mirror.webp` (43 KB, colour + B&W).
- Project covers (`ticketflow.png`, `school.png`, `python.png`): generic AI-styled mockups at about 1.6 MB each, duplicated across projects. **Replaced** by original per-project SVG schematics drawn in code.
- `lastest_project.PNG` is labelled "Web Radio", but it shows a marketplace admin dashboard (GMV, vendors, FCFA). **Not used**, to avoid misattributing it. Replace it with a real Web Radio screenshot when available.

## 5. Visual direction: "Signal & Paper"

**Organic editorial × systems schematics.** Brad builds systems for real operations: queues, schools, broadcast, automation. The design treats his work like an engineer's field notebook printed by an independent press:

- **Paper** (warm ivory) for the human, editorial chapters; **Ink** (deep warm black) for the work and the final scene. The page physically changes colour between chapters.
- **One accent, "Signal" vermilion** (`#FF4A1C`), used only for things that are live, active or interactive. It is never decorative.
- **Typography as material:** Bricolage Grotesque (variable weight, width and optical size) for display; Instrument Serif italic as the human voice inside headlines; JetBrains Mono for annotations, coordinates and metadata.
- **Schematic illustration language:** thin 1.25px strokes, numbered nodes, registration marks, figure captions ("Fig. 03"). Each project gets an original diagram of what it actually does.
- **Signature motif — the arch:** the arched mirror in Brad's own photo becomes the portrait mask in the hero and the about section.

## 6. Page structure

`/` — 00 Preloader · 01 Hero · 02 About (statement + mirror portrait) · 03 Capabilities ledger · 04 Selected Work (ink scene, 6 featured + index of 4) · 05 Technical Universe (interactive constellation) · 06 How I Build (pinned horizontal sequence) · 07 Journey (two-track score) · 08 Contact (ink finale + FAQ)
`/work/:slug` — reusable case study (12-field schema; empty fields are omitted, never invented)

## 7. Motion architecture

- **Framer Motion only.** It is already installed; GSAP and Lenis can't be installed (the registry is unreachable from this machine), and Framer's `useScroll`/`useTransform` cover scroll-linking. CSS `position: sticky` handles pinning, so no JS pin-spacers are needed.
- `lib/motion.js` holds the shared easings (`expo`, `quart`), durations and variants. Every component reads `useReducedMotion()` and degrades to instant states.
- **Signature moments:** hero character rise with variable-weight settle; arch portrait unmask; scroll-inked statement; scene colour transitions; the pinned process track; universe node hover; proximity-weighted contact headline.
- **Microinteractions:** contextual cursor (fine pointers only), magnetic CTAs, split-label links, cursor-following project previews, copy-email feedback.

## 8. Technical dependencies

No new dependencies: React, Framer Motion, React Router, i18next and Lucide are already present. Tailwind and Bootstrap are removed from the runtime (hand-written token CSS). Fonts are self-hosted WOFF2 files (Latin subset).

## 9. Performance risks & mitigations

| Risk | Mitigation |
|---|---|
| Scroll-linked transforms | transforms and opacity only; motion values (no React re-renders) |
| Variable-font animation is not GPU-composited | used only on short headlines, and disabled on touch devices and with reduced motion |
| Pinned horizontal track on small screens | replaced with a vertical stack under 900px |
| Case-study routes on a static host | build step emits `dist/work/<slug>/index.html` with route-specific meta |
| Font loading layout shift | `font-display: swap` + preload + metric-matched fallbacks |

## 10. Implementation sequence

Tokens → layout primitives → typography and motion utilities → sections in story order → case-study route → SEO and static route emission → QA screenshots at 390 / 768 / 1440 → fix pass → final report.
