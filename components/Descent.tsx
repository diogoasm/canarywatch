"use client";

import { useEffect, useRef } from "react";
import { descentColors } from "@/lib/descent";

// Wraps the homepage. Sets the descent's colour variables (lib/descent.ts)
// from the scroll position; globals.css points the page's colours at them.
// The defaults in CSS are the top of the page, so nothing changes before
// this runs.
//
// The hero and the start of the story stay on the paper. The step down is
// the story itself ("Why this exists", #why): once its heading reaches the
// top of the screen, the page sinks through sand to a deep brown over the
// next stretch of it, then darkens slowly the rest of the way, reaching the
// closing section's colour a little before the bottom.

const NAV_HEIGHT = 64;
const STEP_DEPTH = 0.75; // the deep brown

/** How far into the descent a scroll position is. */
function depthAt(scrollY: number, maxScroll: number): number {
  const story = document.getElementById("why");
  if (!story) return maxScroll > 0 ? scrollY / maxScroll : 0;

  const viewport = window.innerHeight - NAV_HEIGHT;
  const top = story.getBoundingClientRect().top + scrollY - NAV_HEIGHT;
  // On a large screen the story holds still while it plays (it's taller than
  // the screen); the step takes the first 40% of that. Elsewhere it's a
  // fixed stretch of scrolling.
  const held = story.offsetHeight - viewport;
  const step = Math.max(480, held * 0.4);

  if (scrollY <= top) return 0;
  if (scrollY <= top + step) return ((scrollY - top) / step) * STEP_DEPTH;
  const rest = Math.max(1, (maxScroll - (top + step)) * 0.9);
  return STEP_DEPTH + Math.min(1, (scrollY - top - step) / rest) * (1 - STEP_DEPTH);
}

export default function Descent({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const before = root.style.backgroundColor;
    let frame = 0;

    function apply() {
      frame = 0;
      const max = root.scrollHeight - window.innerHeight;
      const vars = descentColors(depthAt(window.scrollY, max));
      for (const [name, value] of Object.entries(vars)) el!.style.setProperty(name, value);
      // What shows past the edges when the page bounces.
      root.style.backgroundColor = vars["--bg"];
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      root.style.backgroundColor = before;
    };
  }, []);

  return (
    <div ref={ref} className="descent min-h-screen">
      {children}
    </div>
  );
}
