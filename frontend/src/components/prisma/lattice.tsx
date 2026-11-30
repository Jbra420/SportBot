"use client";
import { useEffect, useRef } from "react";

/**
 * "Retícula sagrada": a fixed geometric lattice revealed only around the
 * pointer through a CSS mask. One listener, one rAF write of two CSS
 * variables; on touch devices it stays a faint static texture.
 */
export function Lattice() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = layer.current;
    if (!element || !window.matchMedia("(hover: hover)").matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    function move(event: PointerEvent) {
      x = event.clientX;
      y = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        element!.style.setProperty("--mx", `${x}px`);
        element!.style.setProperty("--my", `${y}px`);
        element!.dataset.active = "true";
      });
    }
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div ref={layer} className="lattice" aria-hidden="true">
      <svg width="100%" height="100%">
        <defs>
          <pattern
            id="sportbot-lattice"
            width="104"
            height="90"
            patternUnits="userSpaceOnUse"
          >
            <g fill="none" stroke="#8b6cff" strokeWidth="0.6">
              <circle cx="52" cy="45" r="30" />
              <circle cx="22" cy="45" r="30" />
              <circle cx="82" cy="45" r="30" />
              <circle cx="37" cy="19" r="30" />
              <circle cx="67" cy="19" r="30" />
              <circle cx="37" cy="71" r="30" />
              <circle cx="67" cy="71" r="30" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#sportbot-lattice)" />
      </svg>
    </div>
  );
}
