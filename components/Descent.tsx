"use client";

import { useEffect, useRef } from "react";
import { descentColors } from "@/lib/descent";

// Wraps the homepage. Sets the descent's colour variables (lib/descent.ts)
// from the scroll position; globals.css points the page's colours at them.
// The defaults in CSS are the top of the page, so nothing changes before
// this runs.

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
      const vars = descentColors(max > 0 ? window.scrollY / max : 0);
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
