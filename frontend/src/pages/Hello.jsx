import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigationType } from "react-router-dom";
import { getProject } from "../data/projects";
import { identity, socials, whatsappHref } from "../data/site";
import { BEATS, LENGTH, LINES, STOPS } from "../hello/script";
import { clamp, ramp, smooth } from "../hello/conductor";
import { Arrow, Mark, Out } from "../story/ui";
import "./hello.css";

const TRACE = ["at fall (gravity.js:3:11)", "at stand (floor.js:8:5)", "at world.update (world.js:21:3)"];

const SKILLS = [
  ["React", "Next.js", "TypeScript", "Tailwind CSS", "Vite", "Framer Motion", "React Native", "PWA"],
  ["Node.js", "Python", "FastAPI", "PHP", "C#", "PostgreSQL", "Redis", "MySQL", "MongoDB", "SQLite"],
  ["n8n", "Docker", "Nginx", "Linux", "GitHub Actions", "WhatsApp"],
];

const PLACES = { "#work": STOPS[0].at, "#stack": 41, "#contact": LENGTH };
const KEEP = "bradstudio-hello";
const jump = (s) => window.scrollTo({ top: s * innerHeight, behavior: "instant" });

function Project({ slug }) {
  const { t } = useTranslation();
  const p = getProject(slug);
  return (
    <>
      <h2>{t(`projects.${slug}.title`)}</h2>
      <p>{t(`story.work.lines.${slug}`)}</p>
      <p className="say__small">{p.tech.join(", ")}</p>
      <div className="say__links">
        <Link to={`/work/${slug}`}>
          {t("hello.case")}
          <Arrow />
        </Link>
        {p.links.live ? (
          <a href={p.links.live} target="_blank" rel="noreferrer">
            {t("hello.visit")}
            <Out />
          </a>
        ) : null}
      </div>
    </>
  );
}

/** The last scene: what is typed here is drawn in the air by the characters. */
function Idea({ onWrite }) {
  const { t } = useTranslation();
  const [idea, setIdea] = useState("");
  const blank = t("hello.ideaDefault");
  useEffect(() => {
    const id = setTimeout(() => onWrite(idea.trim() || blank), idea ? 140 : 0);
    return () => clearTimeout(id);
  }, [idea, blank, onWrite]);
  const text = idea.trim();
  return (
    <>
      <h2>{t("hello.idea.title")}</h2>
      <p>{t("hello.idea.text")}</p>
      <form
        className="idea"
        onSubmit={(e) => {
          e.preventDefault();
          window.open(whatsappHref(text ? t("hello.message", { idea: text }) : t("hello.plain")), "_blank", "noopener");
        }}
      >
        <label htmlFor="idea">{t("hello.ideaLabel")}</label>
        <input id="idea" onFocus={() => jump(LENGTH)} value={idea} maxLength={90} autoComplete="off" placeholder={t("hello.ideaPlaceholder")} onChange={(e) => setIdea(e.target.value)} />
        <button type="submit">{t("hello.send")}</button>
      </form>
      <div className="say__links say__links--end">
        <a href={`mailto:${identity.email}`}>{t("hello.email")}</a>
        {socials.map((s) => (
          <a key={s.id} href={s.href} target="_blank" rel="noreferrer">
            {s.label}
          </a>
        ))}
        <button type="button" onClick={() => jump(0)}>
          {t("hello.again")}
        </button>
      </div>
    </>
  );
}

export default function Hello() {
  const { t, i18n } = useTranslation();
  const canvas = useRef(null);
  const page = useRef(null);
  const line = useRef(null);
  const typed = useRef(null);
  const hint = useRef(null);
  const [status, setStatus] = useState("loading");
  const [progress, setProgress] = useState(0);
  const { hash } = useLocation();
  const back = useNavigationType() === "POP";
  // a link such as #work opens the story there; coming back from a project returns to the same spot
  const [startAt] = useState(() => PLACES[hash] ?? (back ? Number(sessionStorage.getItem(KEEP)) || 0 : 0));
  const engine = useRef(null);
  const words = useRef("");
  const write = useCallback((text) => {
    words.current = text;
    engine.current?.say(text);
  }, []);
  const fr = i18n.resolvedLanguage?.startsWith("fr");

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let world;
    let dead = false;
    const html = document.documentElement;
    const beats = [...page.current.querySelectorAll(".say > *")];
    let shown = null;
    let place = startAt;

    const follow = (s, dark) => {
      if (page.current?.offsetHeight > innerHeight * 2) place = scrollY / innerHeight;
      // the code line: centred and large while the first line is typed, then it moves out of the way
      const i = Math.max(0, LINES.findLastIndex((l) => s >= l.from));
      const { from, to, code } = LINES[i];
      const text = code.slice(0, Math.round(ramp(s, from, to) * code.length));
      if (text !== shown) typed.current.textContent = shown = text;
      const el = line.current;
      const c = calm ? (s < 0.8 ? 1 : 0) : 1 - smooth(ramp(s, 0.68, 1.15));
      const full = (LINES[0].code.length + 1) * 0.6 * parseFloat(getComputedStyle(el).fontSize);
      const k = 1 + c * (Math.min(innerWidth * 0.86, 1080) / full - 1);
      const left = el.offsetLeft;
      const bottom = innerHeight - el.offsetTop - el.offsetHeight;
      el.style.transform = `translate(${c * ((innerWidth - full * k) / 2 - left)}px, ${-c * (innerHeight / 2 - bottom - (el.offsetHeight * k) / 2)}px) scale(${k})`;

      const tone = dark ? "dark" : "light";
      if (html.dataset.tone !== tone) html.dataset.tone = tone;

      hint.current.style.opacity = 1 - ramp(s, 0.04, 0.16);

      // on phones the picture has the top half, so words leave before they reach it
      const tall = innerWidth / innerHeight < 0.85;
      const edge = innerHeight * (tall ? 0.43 : 0.1);
      const floor = el.offsetTop + 6; // words only show once they are clear of the code line
      const boxes = beats.map((b) => b.getBoundingClientRect());
      beats.forEach((b, j) => {
        const r = boxes[j];
        if (r.bottom < -80 || r.top > innerHeight + 80) return;
        const low = clamp((floor - r.bottom) / 40);
        const high = clamp((r.top + Math.min(r.height, 60) * 0.5 - edge) / 60);
        const o = Math.min(low, high).toFixed(2);
        if (b.style.opacity !== o) b.style.opacity = o;
      });
    };

    (async () => {
      try {
        const { HelloWorld } = await import("../hello/HelloWorld");
        if (dead) return;
        world = new HelloWorld(canvas.current, { calm });
        if (import.meta.env.DEV) window.__hello = world;
        engine.current = world;
        world.words = words.current;
        world.startAt = startAt;
        world.onFrame = follow;
        await world.load(setProgress);
        if (!dead) setStatus("ready");
      } catch (e) {
        if (dead) return;
        console.warn("3D unavailable", e);
        setStatus("failed");
      }
    })();
    const onResize = () => world?.ready && world.resize();
    const onPointer = (e) => e.pointerType !== "touch" && world?.ready && world.onPointer(e.clientX, e.clientY);
    addEventListener("resize", onResize);
    addEventListener("pointermove", onPointer, { passive: true });
    const keep = () => sessionStorage.setItem(KEEP, place.toFixed(2));
    addEventListener("pagehide", keep);
    return () => {
      dead = true;
      keep();
      removeEventListener("pagehide", keep);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onPointer);
      delete html.dataset.tone;
      world?.dispose();
    };
  }, [startAt]);

  useLayoutEffect(() => {
    if (status === "ready") jump(startAt);
  }, [status, startAt]);

  return (
    <div className="hw" data-status={status}>
      <canvas ref={canvas} className="hw__stage" aria-hidden="true" />
      <header className="hw__top">
        <Link to="/" aria-label={t("story.nav.home")}>
          <Mark />
          <span>Brad Studio</span>
        </Link>
        <nav>
          <button type="button" onClick={() => jump(STOPS[0].at)}>
            {t("hello.nav.work")}
          </button>
          <button type="button" onClick={() => jump(LENGTH)}>
            {t("hello.nav.contact")}
          </button>
          <button type="button" lang={fr ? "en" : "fr"} aria-label={fr ? "English" : "Français"} onClick={() => i18n.changeLanguage(fr ? "en" : "fr")}>
            {fr ? "EN" : "FR"}
          </button>
        </nav>
      </header>
      <p ref={line} className="hw__line" aria-hidden="true">
        <span ref={typed} />
        <i />
      </p>
      <p ref={hint} className="hw__hint" aria-live="polite">
        {status === "loading" ? t("hello.loading", { n: Math.round(progress * 100) }) : status === "ready" ? t("hello.hint") : t("hello.failed")}
      </p>
      <main id="main" ref={page} className="hw__page" style={{ "--len": LENGTH }}>
        {BEATS.map(({ id, at, kind, n, slug }) => {
          const H = id === "hello" ? "h1" : "h2";
          return (
            <section key={id} className={`say say--${id}${kind ? ` say--${kind}` : ""}`} style={{ "--at": at }}>
              {kind === "project" ? (
                <Project slug={slug} />
              ) : kind === "idea" ? (
                <Idea onWrite={write} />
              ) : (
                <>
                  {kind === "fix" && <p className="say__small">{t("hello.step", { n: n + 1 })}</p>}
                  <H>{t(`hello.${id}.title`)}</H>
                  {id === "error" && <pre>{["Uncaught RangeError: floor is out of reach", ...TRACE].join("\n    ")}</pre>}
                  <p>{t(`hello.${id}.text`)}</p>
                  {kind === "skills" && <p className="say__small">{SKILLS[n].join(", ")}</p>}
                </>
              )}
            </section>
          );
        })}
      </main>
    </div>
  );
}
