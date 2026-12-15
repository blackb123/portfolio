import { createContext, useContext, useEffect } from "react";
import { clamp, smooth } from "../world/conductor";

export const StageContext = createContext(null);
export const useStage = () => useContext(StageContext);

/**
 * Keeps words in step with the camera. Any element with data-range="from,to" inside a
 * [data-chapter] is shown for that part of the chapter. Nothing is removed from the
 * tab order: focusing a link scrolls the story to it.
 */
export function useBeats(root) {
  const { world, status, calm, progress } = useStage();
  const live = progress > 0 && status !== "failed";
  useEffect(() => {
    if (status === "failed" || !root.current) return undefined;
    const beats = [...root.current.querySelectorAll("[data-range]")].map((el) => {
      const [a, b] = el.dataset.range.split(",").map(Number);
      return { el, a, b, id: el.closest("[data-chapter]").dataset.chapter, rise: el.dataset.rise === undefined ? 28 : +el.dataset.rise, last: -1 };
    });
    let raf;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const w = world.current;
      if (!w?.sections) return;
      const y = w.ready ? w.y : 0; // while loading, everyone waits at the opening
      for (const b of beats) {
        const s = w.sections[b.id];
        if (!s) continue;
        const p = (y - s.top) / s.span;
        const f = Math.min(0.05, (b.b - b.a) * 0.22);
        const inn = b.a <= -1 ? 1 : smooth(clamp((p - b.a) / f));
        const out = b.b >= 2 ? 1 : 1 - smooth(clamp((p - b.b + f) / f));
        const o = calm ? (inn * out > 0.5 ? 1 : 0) : Math.min(inn, out);
        if (o === b.last) continue;
        b.last = o;
        b.el.style.opacity = o;
        b.el.style.transform = calm ? "" : `translate3d(0,${(1 - inn) * b.rise - (1 - out) * b.rise}px,0)`;
        b.el.style.pointerEvents = o > 0.6 ? "" : "none";
        b.el.classList.toggle("is-on", o > 0.6);
      }
    };
    raf = requestAnimationFrame(tick);
    const el = root.current;
    const onFocus = (e) => {
      const b = beats.find((k) => k.el.contains(e.target));
      const s = b && world.current?.sections[b.id];
      if (!s || b.last > 0.9) return;
      const mid = clamp((Math.max(0, b.a) + Math.min(1, b.b)) / 2);
      window.scrollTo({ top: s.top + s.span * mid, behavior: "instant" });
    };
    el.addEventListener("focusin", onFocus);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("focusin", onFocus);
    };
  }, [root, world, status, calm, live]);
}

export function scrollToChapter(id, at = 0) {
  const el = document.querySelector(`[data-chapter="${id}"]`);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: top + Math.max(0, el.offsetHeight - window.innerHeight) * at, behavior: "instant" });
}
