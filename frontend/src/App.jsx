import { lazy, Suspense, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Route, Routes, useLocation } from "react-router-dom";
import Home from "./pages/Home";
import { StageProvider } from "./story/stage";

const CaseStudy = lazy(() => import("./pages/CaseStudy"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();

  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage?.startsWith("fr") ? "fr" : "en";
  }, [i18n.resolvedLanguage]);

  useEffect(() => {
    if (pathname !== "/") return;
    document.title = t("meta.title");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t("meta.description"));
  }, [pathname, t]);

  return (
    <StageProvider>
      <a href="#main" className="skip-link">
        {t("nav.skip")}
      </a>
      <Suspense fallback={<div style={{ minHeight: "100svh" }} />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/work/:slug" element={<CaseStudy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </StageProvider>
  );
}
