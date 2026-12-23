import { useEffect, useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { getProject, layersFor, projects } from "../data/projects";
import { identity, SITE_URL, whatsappHref } from "../data/site";
import Foot from "../story/Foot";
import Nav from "../story/Nav";
import { Arrow, Out } from "../story/ui";
import { VIEWS } from "../data/view";
import NotFound from "./NotFound";
import "./case.css";

// Each optional field is rendered only when the locale provides it: nothing is invented.
const TEXT = ["context", "problem", "approach", "implementation", "results"];
const LISTS = ["objectives", "decisions", "challenges"];

export default function CaseStudy({ view = "standard" }) {
  const { slug } = useParams();
  const { t, i18n } = useTranslation();
  const project = getProject(slug);
  const k = `projects.${slug}`;
  const title = project ? t(`${k}.title`) : "";

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [slug]);

  useEffect(() => {
    if (!project) return undefined;
    document.title = `${title}: ${t(`${k}.subtitle`)} · Brad Studio`;
    document.querySelector('meta[name="description"]')?.setAttribute("content", t(`${k}.summary`));
    const canon = document.querySelector('link[rel="canonical"]');
    canon?.setAttribute("href", `${SITE_URL}/work/${slug}`);
    return () => canon?.setAttribute("href", `${SITE_URL}/`);
  }, [project, slug, title, k, t, i18n.resolvedLanguage]);

  if (!project) return <NotFound message={t("case.notFound")} cta={t("case.notFoundCta")} to="/#work" />;

  const has = (f) => i18n.exists(`${k}.${f}`);
  const list = (f) => [].concat(t(`${k}.${f}`, { returnObjects: true }));
  const next = projects[(projects.indexOf(project) + 1) % projects.length];
  const links = Object.entries(project.links ?? {}).filter(([, v]) => v);
  const picture = project.shots ? `/shots/${project.shots[0]}.webp` : null;
  const full = has("problem") && has("approach");

  return (
    <>
      <Nav />
      <main id="main" className="case">
        <header className="case__scene">
          {picture && <img className="case__shot" src={picture} alt={t("story.case.shot", { title, n: 1 })} width="1600" height="1000" fetchPriority="high" />}
          <div className="case__intro">
            <Link className="case__back" to={`${VIEWS[view]}#work`}>
              {t("case.back")}
            </Link>
            <h1>{title}</h1>
            {project.progress && <p className="case__tag">{t("story.work.progress")}</p>}
            <p className="case__line">{t(`${k}.summary`)}</p>
            <dl className="facts">
              <Fact label={t("work.category")} value={t(`${k}.category`)} />
              <Fact label={t("work.role")} value={t(`${k}.role`)} />
              {project.client && <Fact label={t("work.client")} value={`${project.client}, ${project.year}`} />}
              <Fact label={t("work.stack")} value={project.tech.join(", ")} />
            </dl>
            {links.map(([id, href]) => (
              <a key={id} className="case__visit" href={href} target="_blank" rel="noreferrer">
                {t(id === "live" ? "story.work.visit" : `case.${id}`)} <Out />
              </a>
            ))}
          </div>
        </header>

        <div className="case__sheet">
          {project.shots && (
            <div className="case__shots">
              {project.shots.map((s, i) => (
                <img
                  key={s}
                  src={`/shots/${s}.webp`}
                  srcSet={`/shots/${s}-s.webp 1200w, /shots/${s}.webp 1600w`}
                  sizes="(max-width: 800px) 94vw, 95vw"
                  width="1600"
                  height="1000"
                  loading={i ? "lazy" : "eager"}
                  alt={t("story.case.shot", { title, n: i + 1 })}
                />
              ))}
            </div>
          )}
          <section>
            <h2>{t("case.features")}</h2>
            <ul className="case__features">
              {list("features").map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>

          {TEXT.filter(has).map((f) => (
            <section key={f}>
              <h2>{t(`case.${f}`)}</h2>
              <p>{t(`${k}.${f}`)}</p>
            </section>
          ))}
          {LISTS.filter(has).map((f) => (
            <section key={f}>
              <h2>{t(`case.${f}`)}</h2>
              <ul className="case__bullets">
                {list(f).map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </section>
          ))}

          <section>
            <h2>{t("case.architecture")}</h2>
            <dl className="case__layers">
              {layersFor(project).map(([layer, tech]) => (
                <div key={layer}>
                  <dt>{t(`case.layers.${layer}`)}</dt>
                  <dd>{tech.join(", ")}</dd>
                </div>
              ))}
            </dl>
          </section>

          {!full && (
            <section>
              <h2>{t("story.case.askTitle")}</h2>
              <div className="case__ask">
                <p>{t("story.case.askBody")}</p>
                <div className="actions">
                  <a className="btn btn--signal" href={whatsappHref(t("case.askMessage", { title }))} target="_blank" rel="noreferrer">
                    {t("case.ask")}
                  </a>
                  <a className="btn btn--ink" href={`mailto:${identity.email}?subject=${encodeURIComponent(title)}`}>
                    {t("contact.emailCta")}
                  </a>
                </div>
              </div>
            </section>
          )}
        </div>

        <Link to={`/work/${next.slug}`} className="case__next">
          <span>{t("case.next")}</span>
          <b>{t(`projects.${next.slug}.title`)}</b>
          <Arrow />
        </Link>
      </main>
      <Foot />
    </>
  );
}

const Fact = ({ label, value }) => (
  <div>
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);
