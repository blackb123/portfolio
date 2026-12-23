import { useEffect, useRef } from "react";
import "./loop.css";

const list = (n) => Array.from({ length: n }, (_, i) => i);

// One small movement per system: what it does, with nothing but bars, dots and the red.
const DRAW = {
  // the next number is called
  ticketflow: () => (
    <div className="l-ticket">
      <b>
        <span>
          {[47, 48, 49, 50, 47].map((n, i) => (
            <i key={i}>A0{n}</i>
          ))}
        </span>
      </b>
      <u />
    </div>
  ),
  // one voice, live
  "web-radio": () => (
    <div className="l-radio">
      {list(13).map((i) => (
        <i key={i} style={{ "--i": i }} />
      ))}
    </div>
  ),
  // the register fills in
  "school-management": () => (
    <div className="l-school">
      {list(28).map((i) => (
        <i key={i} style={{ "--i": i }} className={i === 17 ? "red" : ""} />
      ))}
    </div>
  ),
  // the clock runs while the answers are ticked
  "online-exam": () => (
    <div className="l-exam">
      <svg viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="16" />
        <circle cx="20" cy="20" r="16" pathLength="1" className="run" />
      </svg>
      <div>
        {list(3).map((i) => (
          <p key={i} style={{ "--i": i }}>
            <i />
            <u />
          </p>
        ))}
      </div>
    </div>
  ),
  // you speak, a window opens
  "voice-agent": () => (
    <div className="l-voice">
      <span />
      <span />
      <b />
      <div>
        <u />
      </div>
    </div>
  ),
  // one document in, three slides out
  "ai-slides": () => (
    <div className="l-slides">
      <div className="doc">
        {list(6).map((i) => (
          <u key={i} />
        ))}
      </div>
      {list(3).map((i) => (
        <div key={i} className="slide" style={{ "--i": i }}>
          <u />
        </div>
      ))}
    </div>
  ),
};

/** Plays only while it is on screen. */
export default function Loop({ name }) {
  const box = useRef(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => box.current?.classList.toggle("is-playing", e.isIntersecting), { threshold: 0.35 });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className="loop" aria-hidden="true">
      {DRAW[name]()}
    </div>
  );
}
