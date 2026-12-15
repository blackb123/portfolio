import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { liveProjects } from "../data/projects";
import { scrollToChapter } from "./useStage";
import { Mark } from "./ui";
import "./nav.css";

const LINKS = [
  ["work", "nav.work", [liveProjects[0].slug, 0.3]],
  ["stack", "story.nav.skills", ["stack", 0.2]],
  ["contact", "nav.contact", ["contact", 0.75]],
];

export default function Nav() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const lang = i18n.resolvedLanguage?.startsWith("fr") ? "fr" : "en";
  const home = pathname === "/";
  const go = (target) => (e) => {
    if (!home) return; // let the router take us back first
    e.preventDefault();
    scrollToChapter(...target);
  };
  return (
    <header className="nav">
      <Link to="/" className="nav__brand" onClick={go(["top", 0])} aria-label={t("story.nav.home")}>
        <Mark />
        <span>Brad Studio</span>
      </Link>
      <nav className="nav__links" aria-label={t("nav.primary")}>
        {LINKS.map(([id, label, target]) => (
          <Link key={id} to={`/#${id}`} onClick={go(target)}>
            {t(label)}
          </Link>
        ))}
        <button type="button" className="nav__lang" onClick={() => i18n.changeLanguage(lang === "en" ? "fr" : "en")} lang={lang === "en" ? "fr" : "en"}>
          {lang === "en" ? "Français" : "English"}
        </button>
      </nav>
    </header>
  );
}
