import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { toolIcons } from "../data/media";
import { boxProjects, indexProjects, liveProjects, projects } from "../data/projects";
import { identity, socials, whatsappHref } from "../data/site";
import { clusters } from "../data/stack";
import Loop from "../flat/Loop";
import { useFlatStory } from "../flat/useFlatStory";
import Foot from "../story/Foot";
import Nav from "../story/Nav";
import { Arrow, Out } from "../story/ui";
import "./standard.css";

/* One red block tells the story. It stands behind the portrait, is one message among others,
   becomes the first page, carries the projects, climbs the years, and ends as the space where
   the visitor writes. The text scrolls normally; the picture beside it plays. */

/** The red block's seat at the end of a heading: it lands there as the full stop. */
const Stop = () => <i className="stop" data-slot="0" aria-hidden="true" />;

/** Keeps the last word and the full stop on the same line. */
function Title({ text }) {
  const cut = text.lastIndexOf(" ") + 1;
  return (
    <h2 className="big">
      {text.slice(0, cut)}
      <span className="nowrap">
        {text.slice(cut)}
        <Stop />
      </span>
    </h2>
  );
}

export default function Standard() {
  const root = useRef(null);
  const runner = useRef(null);
  const { i18n } = useTranslation();
  const { hash, key } = useLocation();
  useFlatStory(root, runner, i18n.resolvedLanguage);

  useEffect(() => {
    const id = hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [hash, key]);

  return (
    <>
      <div ref={runner} className="runner" aria-hidden="true" />
      <Nav />
      <main id="main" ref={root} className="flat">
        <Hero />
        <Mess />
        <Build />
        <Work />
        <Earlier />
        <Skills />
        <Path />
        <Now />
        <End />
      </main>
      <Foot faq />
    </>
  );
}

function Hero() {
  const { t } = useTranslation();
  return (
    <section id="top" className="hero" data-host aria-labelledby="name">
      <div className="hero__copy">
        <h1 id="name">
          <span>Brad</span> <span>Emery</span>
        </h1>
        <p className="hero__role">
          {t("hero.role")}, {t("hero.location")}
        </p>
        <p className="hero__lead">{t("flat.hero.lead")}</p>
        <div className="actions">
          <a className="btn btn--ink" href="#work">
            {t("flat.hero.work")}
          </a>
          <a className="btn btn--line" href="#contact">
            {t("flat.hero.talk")}
          </a>
        </div>
      </div>
      <div className="hero__figure">
        <i className="hero__block" data-slot="0" aria-hidden="true" />
        <img src="/world/portrait.webp" srcSet="/world/portrait-s.webp 1200w, /world/portrait.webp 2100w" sizes="(max-width: 900px) 120vw, 70vw" alt={t("hero.portraitAlt")} width="2100" height="1470" fetchPriority="high" />
      </div>
      <dl className="hero__facts">
        {t("flat.hero.facts", { returnObjects: true }).map(([v, k]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// Where each message floats before it is sorted: % of the board, degrees
const LOOSE = [
  [4, 2, -5],
  [38, 17, 4],
  [10, 40, 0],
  [30, 62, -4],
  [2, 84, 5],
];
const RED = 2;

const YEARS = [2020, 2021, 2022, 2023, 2024, 2025, 2026];

function Mess() {
  const { t } = useTranslation();
  const items = t("flat.mess.items", { returnObjects: true });
  return (
    <section id="about" className="band duo talk" data-host>
      <div className="duo__steps">
        {["", "2"].map((n) => (
          <div key={n} className="duo__step">
            <h2 className="big">{t(`flat.mess.title${n}`)}</h2>
            <p>{t(`flat.mess.text${n}`)}</p>
          </div>
        ))}
      </div>
      <div className="duo__stage">
        <ul className="mess">
          {items.map((m, i) => (
            <li key={m.msg} className={i === RED ? "is-red" : ""} style={{ "--x": LOOSE[i][0], "--y": LOOSE[i][1], "--r": LOOSE[i][2], "--n": i }}>
              <i className="mess__skin" data-slot={i === RED ? "12" : undefined} aria-hidden="true" />
              <p className="mess__msg">{m.msg}</p>
              <p className="mess__row">
                <b>{m.code}</b>
                <span>{m.who}</span>
                <em>{m.state}</em>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const Tick = () => (
  <svg className="tick" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="12" />
    <path d="m7 12.5 3.4 3.4L17.2 8.8" />
  </svg>
);

function Build() {
  const { t } = useTranslation();
  return (
    <section id="process" className="band build" data-host aria-labelledby="t-build">
      <h2 id="t-build" className="big">
        {t("flat.build.title")}
      </h2>
      <div className="duo duo--flip">
        <ol className="duo__steps">
          {t("process.steps", { returnObjects: true }).map((s) => (
            <li key={s.title} className="duo__step">
              <h3>{s.title}</h3>
              <p>{s.description}</p>
            </li>
          ))}
        </ol>
        <div className="duo__stage" aria-hidden="true">
          <div className="site" data-step="1">
            <i className="site__block" data-slot="6" />
            <div className="site__part site__hero">
              <u />
              <u />
              <Tick />
            </div>
            {[0, 1, 2].map((n) => (
              <div key={n} className="site__part site__card">
                <u />
                <u />
                <Tick />
              </div>
            ))}
            <p className="site__ask">{t("flat.build.yours")}</p>
            <img className="site__live" src={`/shots/${liveProjects[0].shots[0]}-s.webp`} width="1200" height="750" alt="" loading="lazy" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Work() {
  const { t } = useTranslation();
  return (
    <section id="work" className="band work" data-host>
      <h2 className="big">{t("flat.work.title")}</h2>
      <div className="duo">
        <div className="duo__steps">
          {liveProjects.map((p) => (
            <Project key={p.slug} p={p} />
          ))}
        </div>
        <div className="duo__stage" aria-hidden="true">
          <div className="reel">
            <i className="reel__back" data-slot="6" />
            {liveProjects.map((p, i) => (
              <Link key={p.slug} to={`/work/${p.slug}`} tabIndex={-1} className="reel__shot">
                <img src={`/shots/${p.shots[0]}.webp`} srcSet={`/shots/${p.shots[0]}-s.webp 1200w, /shots/${p.shots[0]}.webp 1600w`} sizes="(max-width: 900px) 94vw, 62vw" width="1600" height="1000" loading={i < 2 ? "eager" : "lazy"} alt="" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Project({ p }) {
  const { t } = useTranslation();
  const title = t(`projects.${p.slug}.title`);
  return (
    <article id={`p-${p.slug}`} className="duo__step project">
      <h3>{title}</h3>
      <p>{t(`story.work.lines.${p.slug}`)}</p>
      <p className="project__tech">{p.tech.join(", ")}</p>
      <p className="project__links">
        <Link className="go" to={`/work/${p.slug}`}>
          {t("story.work.open")}
          <span className="sr-only">: {title}</span> <Arrow />
        </Link>
        {p.links.live && (
          <a className="go" href={p.links.live} target="_blank" rel="noreferrer">
            {t("story.work.visit")}
            <span className="sr-only">: {title}</span> <Out />
          </a>
        )}
      </p>
    </article>
  );
}

function Earlier() {
  const { t } = useTranslation();
  return (
    <section className="band" data-host>
      <div className="head">
        <Title text={t("flat.earlier.title")} className="big" />
        <p>{t("flat.earlier.text")}</p>
      </div>
      <ul className="scenes">
        {boxProjects.map((p) => (
          <li key={p.slug}>
            <Link to={`/work/${p.slug}`}>
              <Loop name={p.slug} />
              <h3>{t(`projects.${p.slug}.title`)}</h3>
              <p>{t(`story.work.lines.${p.slug}`)}</p>
            </Link>
          </li>
        ))}
      </ul>
      <h3 className="more-title">{t("flat.earlier.more")}</h3>
      <ul className="rows">
        {indexProjects.map((p) => (
          <li key={p.slug}>
            <Link to={`/work/${p.slug}`}>
              <b>{t(`projects.${p.slug}.title`)}</b>
              <span>{t(`projects.${p.slug}.summary`)}</span>
              <span className="rows__tech">{p.tech.join(", ")}</span>
              <Arrow />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Skills() {
  const { t } = useTranslation();
  return (
    <section id="stack" className="band" data-host>
      <Title text={t("flat.skills.title")} className="big" />
      <dl className="skills">
        {clusters.map((c) => {
          const proof = projects.filter((p) => c.techs.some((x) => x.match?.some((m) => p.tech.includes(m)))).slice(0, 3);
          return (
            <div key={c.id}>
              <dt>{t(`universe.clusters.${c.id}.name`)}</dt>
              <dd>
                <ul className="tools">
                  {c.techs.map((x) => (
                    <li key={x.name}>
                      {toolIcons[x.name]?.map((f) => (
                        <img key={f} src={`/tools/${f}`} width="28" height="28" alt="" loading="lazy" />
                      ))}
                      {x.name}
                    </li>
                  ))}
                </ul>
                {proof.length > 0 && (
                  <p className="skills__proof">
                    {t("flat.skills.used")}{" "}
                    {proof.map((p, i) => (
                      <span key={p.slug}>
                        {i > 0 && ", "}
                        <Link to={`/work/${p.slug}`}>{t(`projects.${p.slug}.title`)}</Link>
                      </span>
                    ))}
                  </p>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function Path() {
  const { t } = useTranslation();
  return (
    <section id="journey" className="path" data-host>
      <div className="path__view">
        <h2 className="big">{t("flat.path.title")}</h2>
        <div className="path__track">
          <i className="path__hop" data-slot="0" aria-hidden="true" />
          {YEARS.map((y, i) => (
            <article key={y} className="path__year" style={{ "--i": i }}>
              <p className="path__n">{y}</p>
              <h3>{t(`hello.y${y}.title`)}</h3>
              <p>{t(`hello.y${y}.text`)}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The job of today, after the last step of the staircase. */
function Now() {
  const { t } = useTranslation();
  return (
    <section id="now" className="band now" data-host>
      <div className="now__text">
        <h2 className="big">{t("flat.now.title")}</h2>
        <p>{t("flat.now.text")}</p>
        <a className="go" href="https://essen-ciels.com/" target="_blank" rel="noreferrer">
          {t("flat.now.link")} <Out />
        </a>
      </div>
      <div className="reel">
        <i className="reel__back" data-slot="6" />
        <div className="reel__shot">
          <img src="/shots/essen-ciels.webp" srcSet="/shots/essen-ciels-s.webp 1200w, /shots/essen-ciels.webp 1600w" sizes="(max-width: 900px) 94vw, 62vw" width="1600" height="1000" loading="lazy" alt="" />
        </div>
      </div>
    </section>
  );
}

function End() {
  const { t, i18n } = useTranslation();
  const [text, setText] = useState(null);
  const value = text ?? t("flat.end.start");
  const box = useRef(null);
  return (
    <section id="contact" className="end" data-host data-slot="0">
      <div className="end__copy">
        <h2>{t("flat.end.title")}</h2>
        <p>{t("flat.end.text")}</p>
      </div>
      <form
        key={i18n.resolvedLanguage}
        className="end__form"
        onSubmit={(e) => {
          e.preventDefault();
          window.open(whatsappHref(value.trim()), "_blank", "noopener");
        }}
      >
        <label htmlFor="msg">{t("flat.end.label")}</label>
        <textarea
          id="msg"
          ref={box}
          rows="5"
          value={value}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => text === null && requestAnimationFrame(() => box.current?.setSelectionRange(value.length, value.length))}
        />
        <div className="actions">
          <button type="submit" className="btn btn--ink">
            {t("flat.end.send")}
          </button>
          <a className="btn btn--line" href={`mailto:${identity.email}?body=${encodeURIComponent(value.trim())}`}>
            {t("flat.end.mail")}
          </a>
        </div>
        <p className="end__else">
          {t("flat.end.or")}{" "}
          {socials.slice(0, 2).map((s) => (
            <a key={s.id} href={s.href} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          ))}
        </p>
      </form>
    </section>
  );
}
