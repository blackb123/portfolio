import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import Contact from "../story/Contact";
import Foot from "../story/Foot";
import Nav from "../story/Nav";
import { Arrow, Out } from "../story/ui";
import { scrollToChapter, useBeats, useStage } from "../story/useStage";
import { boxProjects, indexProjects, liveProjects, projects } from "../data/projects";
import { clusters } from "../data/stack";
import { PAINTS } from "../world/paints";
import "./home.css";

const FIRST = [liveProjects[0].slug, 0.3];
const BLOCK_COLOR = { frontend: "ochre", backend: "navy", automation: "teal", ai: "cream", infra: "oxblood", mobile: "sage" };

export default function Home() {
  const root = useRef(null);
  const { world, status, setMode } = useStage();
  const { i18n } = useTranslation();
  const { hash, key } = useLocation();

  useEffect(() => {
    setMode("story");
  }, [setMode]);

  // Text length changes with the language and with web fonts, so measure again
  useEffect(() => {
    const again = () => world.current?.comp && world.current.measure();
    again();
    document.fonts?.ready.then(again);
    const ro = new ResizeObserver(again);
    ro.observe(root.current);
    return () => ro.disconnect();
  }, [world, status, i18n.resolvedLanguage]);

  useEffect(() => {
    const id = hash.slice(1);
    if (!id) return;
    const at = { work: FIRST, stack: ["stack", 0.2], process: ["process", 0.04], journey: ["journey", 0.06], about: ["about", 0.3], contact: ["contact", 0.75], top: ["top", 0] }[id];
    if (at) requestAnimationFrame(() => scrollToChapter(...at));
  }, [hash, key]);

  useBeats(root);

  return (
    <>
      <Nav />
      <main id="main" ref={root} className="film">
        <Hero />
        <About />
        <Journey />
        <Work />
        <Index />
        <Stack />
        <Process />
        <Contact />
      </main>
      <Foot faq />
    </>
  );
}

function Hero() {
  const { t } = useTranslation();
  const { world, status, progress } = useStage();
  const name = useRef(null);

  // The name is real text behind the canvas; it parts as we move towards the lens
  useEffect(() => {
    let raf;
    let last = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const z = world.current?.zoom ?? 0;
      if (z === last || !name.current) return;
      last = z;
      const k = Math.min(1, z / 0.5);
      name.current.style.setProperty("--k", (k * k).toFixed(4));
      name.current.style.visibility = z > 0.55 ? "hidden" : "";
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [world]);

  return (
    <section data-chapter="top" id="top" className="chapter chapter--hero" aria-labelledby="name">
      {/* outside the sticky stage, so it can stand behind the canvas */}
      <h1 id="name" ref={name} className="name">
        <span className="name__a">Brad</span> <span className="name__b">Emery</span>
      </h1>
      <div className="pin">
        {status === "failed" && <img className="hero-still" src="/world/portrait.webp" alt={t("hero.portraitAlt")} width="2100" height="1470" />}
        <div className="hero-copy" data-range="-1,0.16">
          <p className="hero-copy__lead">{t("story.hero.lead")}</p>
          <div className="actions hero-copy__actions">
            <a className="btn btn--signal" href="#contact" onClick={(e) => (e.preventDefault(), scrollToChapter("contact", 0.75))}>
              {t("story.start")}
            </a>
            <a className="btn" href="#work" onClick={(e) => (e.preventDefault(), scrollToChapter(...FIRST))}>
              {t("story.hero.work")}
            </a>
          </div>
        </div>
        <p className="hero-hint" data-range="-1,0.12" data-rise="0" aria-live="polite">
          {status === "loading" ? t("story.hero.loading", { n: Math.round(progress * 100) }) : status === "ready" ? t("story.hero.hint") : ""}
        </p>
      </div>
    </section>
  );
}

function About() {
  const { t } = useTranslation();
  return (
    <section data-chapter="about" id="about" className="chapter chapter--about">
      <div className="pin">
        <h2 className="statement" data-range="0.02,0.45">
          {t("story.about.line1")}
        </h2>
        <p className="statement" data-range="0.47,0.86">
          {t("story.about.line2")}
        </p>
      </div>
    </section>
  );
}

function Journey() {
  const { t } = useTranslation();
  const marks = t("journey.milestones", { returnObjects: true });
  const jobs = t("journey.experiences", { returnObjects: true });
  return (
    <section data-chapter="journey" id="journey" className="chapter chapter--journey">
      <div className="pin">
        <h2 className="sr-only">{t("story.journey.title")}</h2>
        {marks.map((m, i) => {
          const c = 0.06 + (i / 5) * 0.86;
          const job = jobs.find((j) => j.year === m.year);
          return (
            <article key={m.year} className="docket" data-range={`${(c - 0.085).toFixed(3)},${(c + 0.085).toFixed(3)}`}>
              <h3 className="docket__title">
                <span className="docket__year">{m.year}</span> {m.title}
              </h3>
              <p>{m.description}</p>
              {job && (
                <p className="docket__job">
                  <b>
                    {job.title}, {job.org}.
                  </b>{" "}
                  {job.description}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Work() {
  const { t } = useTranslation();
  const { world, status } = useStage();
  const [hover, setHover] = useState(null);
  useEffect(() => {
    const w = world.current;
    if (!w) return undefined;
    w.onHover = setHover;
    return () => (w.onHover = null);
  }, [world, status]);
  useEffect(() => {
    document.documentElement.style.cursor = hover ? "pointer" : "";
    return () => (document.documentElement.style.cursor = "");
  }, [hover]);

  return (
    <div id="work">
      <h2 className="sr-only">{t("story.work.title")}</h2>
      {[...liveProjects, ...boxProjects].map((p) => {
        const k = `projects.${p.slug}`;
        const site = p.links.live;
        return (
          <section key={p.slug} data-chapter={p.slug} className={`chapter chapter--${p.kind}`} aria-labelledby={`t-${p.slug}`}>
            <div className="pin">
              <Link to={`/work/${p.slug}`} className={`reach ${hover === p.slug ? "is-hot" : ""}`} tabIndex={-1} aria-hidden="true" data-range="0.1,1.02" data-rise="0" />
              <article className="docket" data-range="0.1,1.02">
                <h3 id={`t-${p.slug}`} className="docket__title">
                  {t(`${k}.title`)}
                </h3>
                {p.progress && <p className="docket__tag">{t("story.work.progress")}</p>}
                <p className="docket__line">{t(`story.work.lines.${p.slug}`)}</p>
                <p>{t(`${k}.summary`)}</p>
                <dl className="facts">
                  <div>
                    <dt>{t("work.role")}</dt>
                    <dd>{t(`${k}.role`)}</dd>
                  </div>
                  {p.client && (
                    <div>
                      <dt>{t("work.client")}</dt>
                      <dd>
                        {[p.client, p.year].join(", ")}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>{t("work.stack")}</dt>
                    <dd>{p.tech.join(", ")}</dd>
                  </div>
                </dl>
                {site && (
                  <a className="more more--site" href={site} target="_blank" rel="noreferrer">
                    <span>
                      {t("story.work.visit")}
                      <span className="sr-only">: {t(`${k}.title`)}</span>
                    </span>
                    <Out />
                  </a>
                )}
                <Link className={site ? "more more--quiet" : "more"} to={`/work/${p.slug}`}>
                  <span>
                    {t("story.work.open")}
                    <span className="sr-only">: {t(`${k}.title`)}</span>
                  </span>
                  <Arrow />
                </Link>
              </article>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Index() {
  const { t } = useTranslation();
  const { world } = useStage();
  const point = (slug) => () => world.current && (world.current.hover = slug);
  return (
    <section data-chapter="index" className="chapter chapter--index" aria-labelledby="t-index">
      <div className="pin">
        <div className="docket docket--wide" data-range="0.06,1.02">
          <h2 id="t-index" className="docket__title">
            {t("story.index.title")}
          </h2>
          <ul className="list">
            {indexProjects.map((p) => (
              <li key={p.slug}>
                <Link to={`/work/${p.slug}`} onPointerEnter={point(p.slug)} onPointerLeave={point(null)} onFocus={point(p.slug)} onBlur={point(null)}>
                  <b>{t(`projects.${p.slug}.title`)}</b>
                  <span>{t(`projects.${p.slug}.summary`)}</span>
                  <Arrow />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Stack() {
  const { t } = useTranslation();
  const { world } = useStage();
  const [open, setOpen] = useState("frontend");
  const choose = (id) => setOpen(id);
  useEffect(() => {
    const w = world.current;
    if (!w) return undefined;
    w.block = open;
    w.onBlock = (id) => id && setOpen(id);
    return () => (w.onBlock = null);
  });
  const active = clusters.find((c) => c.id === open);
  const proof = projects.filter((p) => active.techs.some((x) => x.match?.some((m) => p.tech.includes(m))));

  return (
    <section data-chapter="stack" id="stack" className="chapter chapter--stack" aria-labelledby="t-stack">
      <div className="pin">
        <div className="docket docket--wide" data-range="0.04,0.98">
          <h2 id="t-stack" className="docket__title">
            {t("story.stack.title")}
          </h2>
          <div className="picks" role="tablist" aria-label={t("story.stack.title")}>
            {clusters.map((c) => (
              <button
                key={c.id}
                id={`tab-${c.id}`}
                type="button"
                role="tab"
                aria-selected={open === c.id}
                aria-controls="stack-panel"
                tabIndex={open === c.id ? 0 : -1}
                className="pick"
                style={{ "--paint": PAINTS[BLOCK_COLOR[c.id]] }}
                onClick={() => choose(c.id)}
                onPointerEnter={(e) => e.pointerType === "mouse" && choose(c.id)}
                onKeyDown={(e) => {
                  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                  if (!d) return;
                  e.preventDefault();
                  const next = clusters[(clusters.indexOf(c) + d + clusters.length) % clusters.length];
                  choose(next.id);
                  document.getElementById(`tab-${next.id}`)?.focus();
                }}
              >
                <i aria-hidden="true" />
                {t(`universe.clusters.${c.id}.name`)}
              </button>
            ))}
          </div>
          <div id="stack-panel" role="tabpanel" aria-labelledby={`tab-${open}`} className="pick-panel">
            <p>{t(`universe.clusters.${open}.desc`)}</p>
            <p className="pick-panel__tools">{active.techs.map((x) => x.name).join(", ")}</p>
            {proof.length > 0 && (
              <p className="pick-panel__proof">
                {t("story.stack.used")}{" "}
                {proof.slice(0, 4).map((p, i) => (
                  <span key={p.slug}>
                    {i > 0 && ", "}
                    <Link to={`/work/${p.slug}`}>{t(`projects.${p.slug}.title`)}</Link>
                  </span>
                ))}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Process() {
  const { t } = useTranslation();
  const steps = t("process.steps", { returnObjects: true });
  // World.animate maps 0.02..0.8 of this chapter to steps 1 to 4, and 0.8..1 to the crane
  const edges = [0.0, 0.215, 0.41, 0.605, 0.79, 1.06];
  return (
    <section data-chapter="process" id="process" className="chapter chapter--process" aria-labelledby="t-process">
      <div className="pin">
        <h2 id="t-process" className="sr-only">
          {t("story.process.title")}
        </h2>
        {steps.map((s, i) => (
          <article key={s.title} className="docket" data-range={`${edges[i]},${edges[i + 1]}`}>
            <p className="docket__count">{t("story.process.step", { n: i + 1, total: steps.length })}</p>
            <h3 className="docket__title">{s.title}</h3>
            <p>{s.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
