"use client";
import { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Scrub, useTicker } from "./Scrub";
import { CHAPTERS } from "@/lib/content";
import { S, story, ui, useUI } from "@/lib/store";
import { pad } from "@/lib/math";

const LEVELS = Array.from({ length: 15 }, (_, i) => 15 - i);
const select = (n: number) => window.dispatchEvent(new CustomEvent("viga:select-floor", { detail: n }));

/** Level label anchored to the hovered floor in world space (projected 3D → 2D each frame). */
function HoverTip() {
  const hover = useUI((s) => s.hover);
  const el = useRef<HTMLDivElement>(null);
  useTicker(() => {
    const e = el.current;
    if (!e) return;
    const on = story.tip.on && ui.get().hover > 0;
    e.style.visibility = on ? "visible" : "hidden";
    if (on) {
      const x = Math.min(story.tip.x + 14, window.innerWidth - 190);
      e.style.transform = `translate3d(${x}px,${story.tip.y - 28}px,0)`;
    }
  });
  return (
    <div ref={el} className="pointer-events-none fixed left-0 top-0 z-[48]" style={{ visibility: "hidden" }}>
      <AnimatePresence mode="wait">
        {hover > 0 && (
          <motion.div
            key={hover}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="border-l-2 border-orange bg-ink/95 px-3.5 py-2.5 text-concrete"
          >
            <p className="font-display text-[1.6rem] leading-none">LEVEL {pad(hover, 2)}</p>
            <p className="label mt-1.5 text-concrete/70">Click to enter</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Scene07() {
  const hover = useUI((s) => s.hover);
  const selected = useUI((s) => s.selected);
  const c = CHAPTERS[3];
  return (
    <div style={{ opacity: selected ? 0 : 1, visibility: selected ? "hidden" : "visible", transition: "opacity .4s" }}>
      <HoverTip />
      <div className="absolute left-5 top-[92px] max-w-[min(70vw,30rem)] md:left-12 md:top-[112px] [text-shadow:0_0_22px_rgba(242,240,233,0.85),0_0_6px_rgba(242,240,233,0.6)]">
        <Scrub scene={S.FLOORS} win={[0.04, 0.12, 0.9, 0.97]} mode="fade">
          <p className="label mb-3 text-ink/70">Chapter {c.n}</p>
        </Scrub>
        <h2 className="font-display text-[clamp(2rem,4vw,4rem)] leading-[0.92] text-ink" aria-label={c.headline.join(" ")}>
          {c.headline.map((l, i) => (
            <Scrub key={i} scene={S.FLOORS} win={[0.05 + i * 0.02, 0.16 + i * 0.02, 0.9, 0.97]} mode="mask" className={i === 1 ? "text-orange" : ""}>
              {l}
            </Scrub>
          ))}
        </h2>
        <Scrub scene={S.FLOORS} win={[0.16, 0.26, 0.9, 0.97]} mode="up" className="mt-3 max-w-xs text-[clamp(0.95rem,1.2vw,1.15rem)] leading-snug text-ink/80">
          <span className="hidden md:inline">Hover a level, then click to step inside.</span>
          <span className="md:hidden">Tap a level to step inside.</span>
        </Scrub>
      </div>

      {/* touch-friendly level rail — mirrors hovering the 3D floors */}
      <Scrub scene={S.FLOORS} win={[0.1, 0.22, 0.9, 0.97]} mode="fade" className="absolute right-4 top-[calc(50%+34px)] -translate-y-1/2 md:right-12">
        <ol className="pointer-events-auto flex flex-col gap-[3px]" aria-label="Building levels">
          {LEVELS.map((n) => {
            const on = hover === n || selected === n;
            return (
              <li key={n}>
                <button
                  className={`label flex h-[3.3vh] min-h-[22px] w-14 items-center justify-between border px-2 text-[11px] transition-colors md:w-[4.75rem] ${on ? "border-orange bg-orange text-ink" : "border-white/20 bg-ink/85 text-concrete hover:border-orange"}`}
                  onPointerEnter={(e) => e.pointerType === "mouse" && !ui.get().selected && ui.set({ hover: n })}
                  onPointerLeave={() => ui.get().hover === n && ui.set({ hover: 0 })}
                  onFocus={() => !ui.get().selected && ui.set({ hover: n })}
                  onBlur={() => ui.get().hover === n && ui.set({ hover: 0 })}
                  onClick={() => select(n)}
                  aria-label={`Level ${n}`}
                >
                  <span>L{pad(n, 2)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </Scrub>
    </div>
  );
}

/** Overlay while inside a floor. */
export function InteriorHud() {
  const interior = useUI((s) => s.interior);
  const selected = useUI((s) => s.selected);
  const last = useRef(7);
  if (selected) last.current = selected;
  const f = last.current;
  return (
    <AnimatePresence>
      {interior && (
        <motion.div key="int" className="pointer-events-none absolute inset-0 z-[30]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8, delay: 0.4 }}>
          <div className="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-ink/80 to-transparent" />
          <div className="absolute bottom-[40px] left-5 text-concrete md:left-12">
            <p className="font-display text-[clamp(2.25rem,4.5vw,4.25rem)] leading-[0.9]">LEVEL {pad(f, 2)}</p>
            <p className="label mt-2 text-orange">Interior view</p>
          </div>
          <div className="absolute right-5 top-[92px] md:right-12 md:top-[108px]">
            <button
              onClick={() => window.dispatchEvent(new Event("viga:exit-interior"))}
              className="btn pointer-events-auto border-white/40 bg-ink/95 text-concrete hover:!border-orange hover:!bg-orange hover:!text-ink"
              aria-label="Return to the building exterior"
            >
              ← Exit to exterior <span className="ml-1 opacity-60">Esc</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
