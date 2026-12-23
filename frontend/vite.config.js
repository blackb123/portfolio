import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { projects } from "./src/data/projects.js";

const SITE = "https://bradstudio.onrender.com";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * A static host has no router, so every case study gets its own index.html with its own
 * title, description and share tags. 404.html covers everything else.
 */
function staticRoutes() {
  let out;
  return {
    name: "static-routes",
    apply: "build",
    configResolved: (c) => (out = path.resolve(c.root, c.build.outDir)),
    closeBundle() {
      const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
      const copy = JSON.parse(fs.readFileSync("src/i18n/locales/en.json", "utf8")).projects;
      for (const { slug } of projects) {
        const p = copy[slug];
        const title = esc(`${p.title}: ${p.subtitle} · Brad Studio`);
        const desc = esc(p.summary);
        const url = `${SITE}/work/${slug}`;
        const page = html
          .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
          .replace(/(<meta\s+name="description"\s+content=")[^"]*/, `$1${desc}`)
          .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
          .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
          .replace(/(<meta\s+property="og:description"\s+content=")[^"]*/, `$1${desc}`)
          .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`);
        const dir = path.join(out, "work", slug);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "index.html"), page);
      }
      fs.writeFileSync(path.join(out, "404.html"), html);
      for (const view of ["standard", "immersive"]) {
        fs.mkdirSync(path.join(out, view), { recursive: true });
        fs.writeFileSync(path.join(out, view, "index.html"), html.replace(/(<link rel="canonical" href=")[^"]*/, `$1${SITE}/${view}`));
      }
      const urls = ["/", "/standard", "/immersive", ...projects.map((p) => `/work/${p.slug}`)];
      fs.writeFileSync(
        path.join(out, "sitemap.xml"),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`,
      );
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), staticRoutes()],
  base: "/",
  build: { chunkSizeWarningLimit: 700 }, // three.js lives in its own lazy chunk
});
