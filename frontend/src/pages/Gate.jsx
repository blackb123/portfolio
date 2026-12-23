import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { VIEWS } from "../data/view";
import { Arrow, Mark } from "../story/ui";
import "./gate.css";

const warm = { standard: () => import("./Standard"), immersive: () => (import("./Hello"), import("../hello/HelloWorld")) };

/** One portrait, two ways in: the photo on the left, the same face made of code on the right. */
export default function Gate() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const root = useRef(null);
  const [lean, setLean] = useState(null); // the side under the pointer or focus
  const [going, setGoing] = useState(null);
  const fr = i18n.resolvedLanguage?.startsWith("fr");

  const choose = (view) => (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; // let new tabs be new tabs
    e.preventDefault();
    if (going) return;
    setGoing(view);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => {
      window.scrollTo(0, 0);
      navigate(VIEWS[view]);
    }, calm ? 0 : 620);
  };
  // only the immersive side has depth, so only that side answers the pointer
  const move = (e) => {
    if (e.pointerType === "touch") return;
    root.current.style.setProperty("--px", (e.clientX / innerWidth - 0.5).toFixed(3));
    root.current.style.setProperty("--py", (e.clientY / innerHeight - 0.5).toFixed(3));
  };

  const side = (view) => (
    <Link
      to={VIEWS[view]}
      className={`door door--${view}`}
      onClick={choose(view)}
      onPointerEnter={() => (setLean(view), warm[view]())}
      onPointerLeave={() => setLean(null)}
      onFocus={() => (setLean(view), warm[view]())}
      onBlur={() => setLean(null)}
    >
      <span className="door__name">{t(`gate.${view}.name`)}</span>
      <span className="door__who">{t(`gate.${view}.who`)}</span>
      <span className="door__text">{t(`gate.${view}.text`)}</span>
      <span className="door__cta">
        <span>{t(`gate.${view}.cta`)}</span>
        <Arrow />
      </span>
      {view === "immersive" && <span className="door__note">{t("gate.immersive.note")}</span>}
    </Link>
  );
  const vs = (
    <span className="gate__vs" aria-hidden="true">
      {t("gate.or")}
    </span>
  );

  return (
    <main id="main" ref={root} className="gate" data-lean={going ?? lean ?? undefined} data-going={going ?? undefined} onPointerMove={move}>
      <h1 className="sr-only">
        {t("gate.title")}. {t("gate.ask")}
      </h1>
      <div className="gate__layer gate__layer--flat" aria-hidden="true">
        <i className="gate__block" />
        {vs}
        <img className="gate__face" src="/world/portrait.webp" alt="" width="2100" height="1470" fetchPriority="high" />
      </div>
      <div className="gate__layer gate__layer--deep" aria-hidden="true">
        {vs}
        <img className="gate__face gate__face--code" src="/hello/face.webp" alt="" width="1400" height="980" />
      </div>
      <div className="gate__brand">
        <Mark />
        <span>Brad Studio</span>
      </div>
      <button type="button" className="gate__lang" lang={fr ? "en" : "fr"} onClick={() => i18n.changeLanguage(fr ? "en" : "fr")}>
        {fr ? "English" : "Français"}
      </button>
      <nav className="gate__doors" aria-label={t("gate.ask")}>
        {side("standard")}
        {side("immersive")}
      </nav>
    </main>
  );
}
