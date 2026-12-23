"use client";

// The favicon potato, keeping itself busy beside the title. It blinks all the time and now and then
// does something else, always inside its own small box.
import { useEffect, useState } from "react";

// How long each thing takes, in milliseconds. The CSS animations use the same times.
const ACTS = { walk: 3200, trip: 2400, flip: 1100, wink: 900, sleep: 5000 } as const;
type Act = keyof typeof ACTS | "idle";

export function PotatoMascot() {
  const [act, setAct] = useState<Act>("idle");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    let last: Act = "idle";
    function rest() {
      setAct("idle");
      timer = setTimeout(perform, 2500 + Math.random() * 3500);
    }
    function perform() {
      const choices = (Object.keys(ACTS) as (keyof typeof ACTS)[]).filter((a) => a !== last);
      const next = choices[Math.floor(Math.random() * choices.length)];
      last = next;
      setAct(next);
      timer = setTimeout(rest, ACTS[next]);
    }
    rest();
    return () => clearTimeout(timer);
  }, []);

  return (
    <span className="mascot" data-act={act} aria-hidden="true">
      <span className="spud">
        <svg viewBox="0 0 64 72" width="46" height="52">
          <g className="legs" stroke="#6b4520" strokeWidth="4" strokeLinecap="round">
            <path className="leg left" d="M23 58v10" />
            <path className="leg right" d="M37 58v10" />
          </g>
          <path fill="#c8934a" stroke="#6b4520" strokeWidth="3" d="M40 6c12 2 20 12 18 24-1 8-6 11-11 17-7 9-14 13-24 11C11 55 4 46 6 35c2-9 9-11 15-17C27 11 31 5 40 6Z" />
          <g fill="#6b4520">
            <ellipse cx="38" cy="17" rx="2.5" ry="1.8" />
            <ellipse cx="17" cy="41" rx="2" ry="2.5" />
            <ellipse cx="34" cy="49" rx="2.5" ry="1.8" />
            <circle className="eye left" cx="25" cy="30" r="3.5" />
            <circle className="eye right" cx="41" cy="30" r="3.5" />
          </g>
          <g fill="none" stroke="#6b4520" strokeWidth="3" strokeLinecap="round">
            <path className="lid left" d="M21 30q4 3 8 0" />
            <path className="lid right" d="M37 30q4 3 8 0" />
            <path className="smile" d="M26 38q7 6 14 0" />
          </g>
          <ellipse className="gasp" cx="33" cy="41" rx="3.5" ry="4" fill="#6b4520" />
        </svg>
      </span>
      <span className="snore">z</span>
      <span className="snore second">z</span>
    </span>
  );
}
