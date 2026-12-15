import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { projects } from "../data/projects";
import { StageContext } from "./useStage";

const prefersCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Owns the canvas. It stays mounted across routes, so the port is built only once. */
export function StageProvider({ children }) {
  const { t, i18n } = useTranslation();
  const canvas = useRef(null);
  const world = useRef(null);
  const mode = useRef(["story", null]);
  const [status, setStatus] = useState("loading"); // loading | ready | failed
  const [progress, setProgress] = useState(0);
  const [calm] = useState(prefersCalm);

  const labels = useMemo(
    () => ({
      yours: t("story.yourProject").toUpperCase(),
      projects: Object.fromEntries(projects.map((p) => [p.slug, t(`projects.${p.slug}.title`)])),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [i18n.resolvedLanguage],
  );
  const labelsRef = useRef(labels);
  labelsRef.current = labels;

  useEffect(() => {
    let w;
    let dead = false;
    const fail = (e) => {
      if (dead) return;
      console.warn("3D stage unavailable, showing the plain story.", e?.message ?? e);
      setStatus("failed");
    };
    (async () => {
      try {
        const { World } = await import("../world/World");
        if (dead) return;
        w = new World(canvas.current, { calm, labels: labelsRef.current });
        world.current = w;
        if (import.meta.env.DEV) window.__world = w;
        w.setMode(...mode.current);
        await w.load(setProgress);
        if (!dead) setStatus("ready");
      } catch (e) {
        fail(e);
      }
    })();
    const onResize = () => {
      if (!w?.comp) return;
      w.resize();
      w.measure();
    };
    const onPointer = (e) => e.pointerType !== "touch" && w?.onPointer(e.clientX, e.clientY);
    const onLost = (e) => {
      e.preventDefault();
      fail("context lost");
    };
    const el = canvas.current;
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    el.addEventListener("webglcontextlost", onLost);
    return () => {
      dead = true;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      el.removeEventListener("webglcontextlost", onLost);
      w?.dispose();
      world.current = null;
    };
  }, [calm]);

  useEffect(() => {
    world.current?.setLabels(labels);
  }, [labels]);

  const setMode = useCallback((m, slug = null) => {
    mode.current = [m, slug];
    const w = world.current;
    if (!w) return;
    w.setMode(m, slug);
    if (w.comp) {
      w.resize();
      w.measure();
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.stage = status;
  }, [status]);

  const value = useMemo(() => ({ world, status, progress, calm, setMode }), [status, progress, calm, setMode]);
  return (
    <StageContext.Provider value={value}>
      {/* the canvas remounts if React StrictMode re-runs the effect: key keeps contexts separate */}
      <canvas ref={canvas} className="stage" aria-hidden="true" hidden={status === "failed"} />
      {children}
    </StageContext.Provider>
  );
}
