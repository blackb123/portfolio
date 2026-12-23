import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { readView, VIEWS, viewOf } from "../data/view";
import { Mark } from "./ui";
import "./nav.css";

const LINKS = [
  ["work", "nav.work"],
  ["stack", "story.nav.skills"],
  ["contact", "nav.contact"],
];

export default function Nav() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const lang = i18n.resolvedLanguage?.startsWith("fr") ? "fr" : "en";
  const view = viewOf(pathname) ?? readView();
  const other = view === "standard" ? "immersive" : "standard";
  return (
    <header className="nav">
      <Link to="/" className="nav__brand" aria-label={t("story.nav.home")}>
        <Mark />
        <span>Brad Studio</span>
      </Link>
      <nav className="nav__links" aria-label={t("nav.primary")}>
        {LINKS.map(([id, label]) => (
          <Link key={id} to={`${VIEWS[view]}#${id}`} className={`nav__${id}`}>
            {t(label)}
          </Link>
        ))}
        <button type="button" className="nav__lang" onClick={() => i18n.changeLanguage(lang === "en" ? "fr" : "en")} lang={lang === "en" ? "fr" : "en"} aria-label={lang === "en" ? "Français" : "English"}>
          {lang === "en" ? "FR" : "EN"}
        </button>
        <Link to={VIEWS[other]} className="nav__switch" aria-label={t(other === "immersive" ? "flat.switch3d" : "flat.switch2d")}>
          <span className="nav__long">{t(other === "immersive" ? "flat.switch3d" : "flat.switch2d")}</span>
          <span className="nav__short">{t(other === "immersive" ? "flat.switchShort3d" : "flat.switchShort2d")}</span>
        </Link>
      </nav>
    </header>
  );
}
