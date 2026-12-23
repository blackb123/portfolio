import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { readView, saveView, VIEWS, viewOf } from "./data/view";
import Gate from "./pages/Gate";

const Standard = lazy(() => import("./pages/Standard"));
const Hello = lazy(() => import("./pages/Hello"));
const CaseStudy = lazy(() => import("./pages/CaseStudy"));
const NotFound = lazy(() => import("./pages/NotFound"));

/** The door. Old links such as /#work skip it and land in the standard version. */
function Entry() {
  const { hash } = useLocation();
  return hash.length > 1 ? <Navigate to={`${VIEWS.standard}${hash}`} replace /> : <Gate />;
}

export default function App() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const view = viewOf(pathname) ?? (pathname.startsWith("/work/") ? readView() : "standard");

  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage?.startsWith("fr") ? "fr" : "en";
  }, [i18n.resolvedLanguage]);

  useLayoutEffect(() => {
    const v = viewOf(pathname);
    if (v) saveView(v);
    document.documentElement.dataset.view = pathname === "/" ? "gate" : view;
  }, [pathname, view]);

  useEffect(() => {
    if (pathname.startsWith("/work/")) return;
    document.title = t("meta.title");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t("meta.description"));
  }, [pathname, t]);

  return (
    <>
      <a href="#main" className="skip-link">
        {t("nav.skip")}
      </a>
      <Suspense fallback={<div style={{ minHeight: "100svh" }} />}>
        <Routes>
          <Route path="/" element={<Entry />} />
          <Route path={VIEWS.standard} element={<Standard />} />
          <Route path={VIEWS.immersive} element={<Hello />} />
          <Route path="/hello" element={<Navigate to={VIEWS.immersive} replace />} />
          <Route path="/work/:slug" element={<CaseStudy view={view} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}
