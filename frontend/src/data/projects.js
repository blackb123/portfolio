// Structured project data. Copy (title, summary, role, features, case-study fields) is in
// the locale files under `projects.<slug>`, so every language shares this single source.
//
// kind:  "live"  real sites and products, shown with real screenshots (`shots` in public/shots)
//        "box"   older systems, each with its own small animation (src/flat/Loop.jsx)
//        "index" smaller tools, listed by name
// Optional case-study keys in the locales: context, problem, objectives[], approach,
// decisions[], implementation, challenges[], results. Empty fields are not rendered.

export const projects = [
  {
    slug: "vendeo",
    kind: "live",
    year: "2026",
    shots: ["vendeo-1", "vendeo-2"],
    tech: ["React", "TypeScript", "FastAPI", "PostgreSQL", "Redis", "Celery"],
    links: {},
  },
  {
    slug: "essen-ciels",
    kind: "live",
    year: "2026",
    shots: ["essen-web", "essen-ciels"],
    tech: ["React", "Next.js"],
    links: { live: "https://essen-ciels.com/" },
  },
  {
    slug: "delivery-platform",
    kind: "live",
    year: "2026",
    progress: true,
    shots: ["delivery-1", "delivery-2"],
    tech: ["React", "FastAPI", "PostgreSQL", "Redis"],
    links: {},
  },
  {
    slug: "logis-dherguine",
    kind: "live",
    year: "2026",
    shots: ["logis-1", "logis-2"],
    tech: ["React", "TypeScript", "TanStack Start", "FastAPI", "PostgreSQL"],
    links: { live: "https://logis-dherguine.com/" },
  },
  {
    slug: "nems-service",
    kind: "live",
    year: "2026",
    shots: ["nems-2", "nems-1"],
    tech: ["React", "TypeScript", "FastAPI", "PostgreSQL"],
    links: { live: "https://nemsservices.com/" },
  },
  {
    slug: "neanx",
    kind: "live",
    year: "2026",
    shots: ["neanx-1", "neanx-2"],
    tech: ["React", "TypeScript", "TanStack Start", "Tailwind CSS"],
    links: { live: "https://www.neanx.com/" },
  },
  {
    slug: "byn-delivery",
    kind: "live",
    year: "2026",
    shots: ["byn-1", "byn-2"],
    tech: ["HTML", "JavaScript", "GSAP"],
    links: { live: "https://byd-delivery.vercel.app/" },
  },
  {
    slug: "mangwa-service",
    kind: "live",
    year: "2026",
    shots: ["mangwa-1", "mangwa-2"],
    tech: ["HTML", "JavaScript", "Tailwind CSS"],
    links: { live: "https://mangwaservicesarllogistiquefretchin-omega.vercel.app/" },
  },
  {
    slug: "eluvin",
    kind: "live",
    year: "2026",
    shots: ["eluvin-1"],
    tech: ["React"],
    links: { live: "https://www.eluvin.com/" },
  },
  {
    slug: "ticketflow",
    kind: "box",
    tech: ["React", "Node.js", "WebSocket", "MySQL"],
    links: {},
  },
  {
    slug: "web-radio",
    kind: "box",
    year: "2025",
    client: "MNLV Media",
    tech: ["React", "Node.js", "WebSocket"],
    links: {},
  },
  {
    slug: "school-management",
    kind: "box",
    tech: ["React", "PHP", "MySQL"],
    links: {},
  },
  {
    slug: "online-exam",
    kind: "box",
    tech: ["React", "Node.js", "MongoDB"],
    links: {},
  },
  {
    slug: "voice-agent",
    kind: "box",
    tech: ["Python", "SpeechRecognition", "OS"],
    links: {},
  },
  {
    slug: "ai-slides",
    kind: "box",
    tech: ["Python", "AI", "API"],
    links: {},
  },
  { slug: "drive-automation", kind: "index", tech: ["Node.js", "Google API"], links: {} },
  { slug: "inventory", kind: "index", tech: ["C#", "WinForms", "SQLite"], links: {} },
  { slug: "support-chatbot", kind: "index", tech: ["Python", "NLP", "API"], links: {} },
  { slug: "workflow-tool", kind: "index", tech: ["Node.js", "Automation"], links: {} },
];

export const liveProjects = projects.filter((p) => p.kind === "live");
export const boxProjects = projects.filter((p) => p.kind === "box");
export const indexProjects = projects.filter((p) => p.kind === "index");
export const getProject = (slug) => projects.find((p) => p.slug === slug);

// Which architectural layer a listed technology belongs to (for the case-study sketch).
const LAYER_OF = {
  React: "interface",
  TypeScript: "interface",
  "TanStack Start": "interface",
  "Next.js": "interface",
  "Tailwind CSS": "interface",
  HTML: "interface",
  JavaScript: "interface",
  GSAP: "interface",
  FastAPI: "services",
  Celery: "services",
  PostgreSQL: "data",
  Redis: "data",
  WinForms: "interface",
  SpeechRecognition: "interface",
  "Node.js": "services",
  PHP: "services",
  Python: "services",
  "C#": "services",
  WebSocket: "services",
  NLP: "services",
  AI: "services",
  API: "services",
  "Google API": "services",
  Automation: "services",
  OS: "services",
  MySQL: "data",
  MongoDB: "data",
  SQLite: "data",
};

export function layersFor(project) {
  const layers = { interface: [], services: [], data: [] };
  project.tech.forEach((t) => layers[LAYER_OF[t] ?? "services"].push(t));
  return Object.entries(layers).filter(([, list]) => list.length);
}
