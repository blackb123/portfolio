import { useEffect } from "react";

// The standard version's whole motion system. One red block travels down the page: each
// chapter leaves a `data-slot` for it, and between two chapters it moves from one slot to
// the next. Everything is a function of the scroll position, there is no library, and the
// loop sleeps as soon as nothing changes.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a, b, t) => a + (b - a) * t;

export function useFlatStory(root, runner, key) {
  useEffect(() => {
    const el = root.current;
    const block = runner.current;
    const $ = (s) => [...el.querySelectorAll(s)];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slots = $("[data-slot]").map((s) => ({ s, host: s.closest("[data-host]") }));
    const duo = (name) => {
      const d = el.querySelector(name);
      return { stage: d.querySelector(".duo__stage"), steps: [...d.querySelectorAll(".duo__step")] };
    };
    const [talk, build, work] = [duo(".talk"), duo(".build"), duo(".work")];
    const mess = el.querySelector(".mess");
    const site = el.querySelector(".site");
    const reel = el.querySelector(".work .reel");
    const shots = $(".work .reel__shot");
    const path = el.querySelector(".path");
    const track = el.querySelector(".path__track");
    const years = $(".path__year");
    const hop = el.querySelector(".path__hop");
    const now = { step: -1, shot: -1 };

    let raf = 0;
    let awakeUntil = 0;
    let at = null; // which slot the block is in; 2.4 is 40% of the way from slot 2 to slot 3
    let last = 0;

    /** How far the reader is through a list of steps: 1.5 is halfway between the second and the third. */
    const along = ({ steps }, line) => {
      const mids = steps.map((s) => {
        const r = s.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      if (mids[0] >= line) return 0;
      for (let i = 1; i < mids.length; i++) if (mids[i] >= line) return i - 1 + (line - mids[i - 1]) / (mids[i] - mids[i - 1]);
      return mids.length - 1;
    };

    const frame = (time) => {
      raf = 0;
      const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
      last = time;
      const vh = innerHeight;
      const phone = innerWidth < 900;

      // read
      const line = phone ? vh * 0.74 : vh * 0.5;
      const tidy = ramp(along(talk, phone ? line : vh * 0.44), 0.08, 0.72);
      const step = Math.round(along(build, line));
      const reading = along(work, line);
      const box = path.getBoundingClientRect();
      const climb = clamp(-box.top / (box.height - vh)) * (years.length - 0.4) + 0.05; // rests on each step on the way
      const cuts = phone
        ? [talk, build, work].flatMap(({ stage, steps }) => {
            const floor = stage.getBoundingClientRect().bottom;
            return steps.map((s) => [s, Math.max(0, floor - s.getBoundingClientRect().top)]);
          })
        : [];
      const wide = years[0].offsetWidth;
      const room = track.parentElement.clientWidth;

      // write
      mess.style.setProperty("--p", calm ? Math.round(tidy) : ease(tidy).toFixed(4));
      for (const [s, cut] of cuts) s.style.clipPath = cut ? `inset(${cut}px 0 0 0)` : "";
      if (step !== now.step) {
        now.step = step;
        site.dataset.step = step + 1;
        build.steps.forEach((s, i) => s.classList.toggle("is-on", i === step));
        awakeUntil = time + 900;
      }
      // each project is pulled up over the one before it
      shots.forEach((s, i) => {
        const up = i ? ramp(reading, i - 0.72, i - 0.22) : 1;
        const over = i < shots.length - 1 ? ramp(reading, i + 0.28, i + 0.78) : 0;
        const t = calm ? Math.round(up) : ease(up);
        s.style.clipPath = t < 1 ? `inset(${((1 - t) * 100).toFixed(2)}% 0 0 0)` : "";
        s.style.visibility = t === 0 || over === 1 ? "hidden" : "visible";
        s.firstChild.style.transform = calm ? "" : `translateY(${((1 - t) * 14 - ease(over) * 8).toFixed(2)}%)`;
      });
      const shot = Math.round(reading);
      if (shot !== now.shot) {
        now.shot = shot;
        reel.dataset.side = shot % 4;
        work.steps.forEach((s, i) => s.classList.toggle("is-on", i === shot));
        awakeUntil = Math.max(awakeUntil, time + 900);
      }

      // the staircase: a step rises, then the block jumps on it
      const stand = Math.min(years.length - 1, Math.floor(climb));
      const f = stand < years.length - 1 ? ramp(climb - stand, 0.5, 1) : 0;
      years.forEach((y, i) => {
        const g = i ? ramp(climb, i - 0.85, i - 0.35) : 1;
        y.style.setProperty("--g", calm ? Math.round(g) : (1 - Math.pow(1 - g, 3)).toFixed(4));
      });
      const slide = Math.max(0, wide * years.length + track.offsetLeft - room); // the last step ends at the edge of the screen
      const seen = slide ? clamp((Math.min(climb, years.length - 1) * wide - (room - wide) / 2) / slide) * slide : 0;
      track.style.transform = slide ? `translateX(${-seen.toFixed(1)}px)` : "";
      const spot = (i) => [years[i].offsetLeft, years[i].offsetTop];
      const [x0, y0] = spot(stand);
      const [x1, y1] = spot(Math.min(years.length - 1, stand + 1));
      const t = calm ? Math.round(f) : f;
      const stretch = 1 + Math.sin(t * Math.PI) * 0.18;
      hop.style.transform = `translate(${mix(x0, x1, t).toFixed(1)}px,${(mix(y0, y1, t) - Math.sin(t * Math.PI) * vh * 0.09).toFixed(1)}px) scale(${(1 / stretch).toFixed(3)},${stretch.toFixed(3)})`;

      // the block
      const live = slots.filter(({ s }) => s.offsetWidth);
      let goal = 0;
      for (let i = 0; i < live.length - 1; i++) {
        const left = vh * 0.85 - live[i].host.getBoundingClientRect().bottom;
        const right = live[i + 1].host.getBoundingClientRect().top - vh * 0.3;
        goal += clamp(left / (left + right));
      }
      if (calm) goal = Math.round(goal);
      at = at === null || calm || Math.abs(goal - at) > 1.5 ? goal : mix(at, goal, 1 - Math.exp(-9 * dt));
      if (Math.abs(at - goal) < 0.0008) at = goal;
      const i = Math.min(live.length - 2, Math.floor(at));
      const k = ease(at - i);
      const A = live[i].s.getBoundingClientRect();
      const B = live[i + 1].s.getBoundingClientRect();
      block.style.width = `${mix(A.width, B.width, k).toFixed(1)}px`;
      block.style.height = `${mix(A.height, B.height, k).toFixed(1)}px`;
      block.style.borderRadius = `${mix(+live[i].s.dataset.slot || 0, +live[i + 1].s.dataset.slot || 0, k).toFixed(1)}px`;
      block.style.transform = `translate3d(${mix(A.left, B.left, k).toFixed(1)}px,${mix(A.top, B.top, k).toFixed(1)}px,0)`;

      if (at !== goal || time < awakeUntil) wake();
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(wake); // fonts, pictures and language changes move the slots
    ro.observe(el);
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    el.addEventListener("transitionend", wake); // a slow computer can end a transition late
    document.fonts?.ready.then(wake);
    awakeUntil = performance.now() + 1600; // the opening: the block grows behind the portrait
    wake();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
      el.removeEventListener("transitionend", wake);
    };
  }, [root, runner, key]);
}
