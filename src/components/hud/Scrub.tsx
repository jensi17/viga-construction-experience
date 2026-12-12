"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import gsap from "gsap";
import { story } from "@/lib/store";
import { range } from "@/lib/math";

/** Run a callback on every GSAP tick (single shared rAF). */
export function useTicker(cb: (t: number) => void) {
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  });
  useEffect(() => {
    const f = (t: number) => ref.current(t);
    gsap.ticker.add(f);
    return () => gsap.ticker.remove(f);
  }, []);
}

/** visibility 0..1 of window [a,b] (in) and [c,d] (out) against scene-local progress */
export const vis = (p: number, w: [number, number, number?, number?]) => {
  const vin = range(p, w[0], w[1]);
  const vout = w[2] !== undefined && w[3] !== undefined ? range(p, w[2], w[3]) : 0;
  return { vin, vout, v: vin * (1 - vout) };
};

interface ScrubProps {
  scene: number;
  /** [inStart, inEnd, outStart?, outEnd?] in scene-local progress */
  win: [number, number, number?, number?];
  mode?: "fade" | "up" | "mask" | "scale";
  y?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  as?: "div" | "span" | "h1" | "h2" | "h3" | "p";
  delay?: number;
}

/**
 * Scroll-scrubbed reveal. Writes opacity/transform imperatively from the story store
 * (no React re-renders). 'mask' mode slides the text up out of an overflow-hidden line.
 */
export function Scrub({ scene, win, mode = "up", y = 28, className, style, children, as = "div", delay = 0 }: ScrubProps) {
  const el = useRef<HTMLElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  useTicker(() => {
    const e = el.current;
    if (!e) return;
    const w: [number, number, number?, number?] = [win[0] + delay, win[1] + delay, win[2], win[3]];
    const { vin, vout, v } = vis(story.p[scene], w);
    const hidden = v < 0.003;
    e.style.visibility = hidden ? "hidden" : "visible";
    if (hidden) return;
    if (mode === "mask" && inner.current) {
      const t = (1 - vin) * 110 - vout * 110;
      inner.current.style.transform = `translate3d(0,${t}%,0)`;
    } else {
      e.style.opacity = String(v);
      if (mode === "up") e.style.transform = `translate3d(0,${(1 - vin) * y - vout * y * 0.6}px,0)`;
      else if (mode === "scale") e.style.transform = `scale(${0.94 + 0.06 * vin + vout * 0.06})`;
    }
  });
  const Tag = as as "div";
  if (mode === "mask")
    return (
      <Tag ref={el as never} className={className} style={{ overflow: "hidden", visibility: "hidden", ...style }}>
        <span ref={inner} style={{ display: "block", transform: "translate3d(0,110%,0)", willChange: "transform" }}>
          {children}
        </span>
      </Tag>
    );
  return (
    <Tag ref={el as never} className={className} style={{ visibility: "hidden", willChange: "transform, opacity", ...style }}>
      {children}
    </Tag>
  );
}
