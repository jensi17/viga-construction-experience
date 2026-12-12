"use client";
import { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CHAPTERS, NAV } from "@/lib/content";
import { S, controls, story, ui, useUI } from "@/lib/store";
import { range, smooth } from "@/lib/math";
import { useTicker } from "@/components/hud/Scrub";

/* ------------------------------------------------------------------ Logo */
export function Mark({ className = "", orange = true }: { className?: string; orange?: boolean }) {
  return (
    <svg viewBox="0 0 24 32" className={className} aria-hidden>
      <path d="M0 0h24v7H15v18h9v7H0v-7h9V7H0z" fill={orange ? "#FF6A00" : "currentColor"} />
    </svg>
  );
}

/* ------------------------------------------------------------------ Brand intro (replaces the loading screen) */
/**
 * A quick logo reveal. It never shows a percentage and never waits for a fake timer:
 * it leaves as soon as the 3D world has genuinely finished compiling (and the ~1s reveal has played).
 * A hairline progress bar appears only if real loading takes longer than ~2.5s.
 */
export function Loader() {
  const progress = useUI((s) => s.progress);
  const ready = useUI((s) => s.ready);
  const bar = useRef<HTMLDivElement>(null);
  const slow = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const t0 = useRef(0);

  useTicker((t) => {
    if (!t0.current) t0.current = t;
    shown.current += (progress - shown.current) * 0.1;
    if (bar.current) bar.current.style.transform = `scaleX(${shown.current})`;
    if (slow.current) slow.current.style.opacity = t - t0.current > 2.5 && !ready ? "1" : "0";
  });

  return (
    <AnimatePresence>
      {!ready && (
        <motion.div
          key="loader"
          className="fixed inset-0 z-[100] grid place-items-center bg-ink text-concrete"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          role="status"
          aria-live="polite"
          aria-label="Loading VIGA Construction Group"
        >
          <div className="flex items-center gap-4">
            <svg viewBox="0 0 24 32" className="h-14 md:h-20" aria-hidden>
              <motion.path d="M0 0h24v7H0z" fill="#FF6A00" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ originX: 0.5 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} />
              <motion.path d="M9 7h6v18H9z" fill="#FF6A00" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ originY: 0 }} transition={{ delay: 0.25, duration: 0.45, ease: [0.22, 1, 0.36, 1] }} />
              <motion.path d="M0 25h24v7H0z" fill="#FF6A00" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ originX: 0.5 }} transition={{ delay: 0.5, duration: 0.45, ease: [0.22, 1, 0.36, 1] }} />
            </svg>
            <motion.span
              className="font-display text-[clamp(2.5rem,6vw,4.5rem)] leading-none"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.55, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              VIGA
            </motion.span>
          </div>
          <div ref={slow} className="absolute bottom-0 left-0 right-0 h-px bg-white/10 opacity-0 transition-opacity duration-500">
            <div ref={bar} className="h-full origin-left bg-orange" style={{ transform: "scaleX(0)" }} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ Nav */
const chapterOf = (scene: number) => CHAPTERS.findIndex((c) => (c.scenes as readonly number[]).includes(scene));

/** Persistent navigation — mounted once, outside every scene, above the canvas and all overlays. */
export function Nav() {
  const menu = useUI((s) => s.menu);
  const demoOn = useUI((s) => s.demoOn);
  const header = useRef<HTMLElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const lastActive = useRef(-2);

  const go = (target: string) => {
    ui.set({ menu: false });
    // let the menu overlay unmount/unlock first, then travel
    setTimeout(() => controls.scrollTo(target === "#top" ? 0 : document.querySelector(target) ? target : "#about"), menu ? 120 : 0);
  };

  useTicker(() => {
    header.current?.setAttribute("data-scrolled", story.y > 40 ? "1" : "0");
    let active = -1;
    if (story.active) {
      const ch = chapterOf(story.cur);
      active = NAV.findIndex((n) => "chapter" in n && n.chapter === ch);
    } else {
      const line = story.vh * 0.45;
      NAV.forEach((n, i) => {
        if (!("section" in n)) return;
        const r = document.getElementById(n.section)?.getBoundingClientRect();
        if (r && r.top <= line && r.bottom > line) active = i;
      });
    }
    if (active !== lastActive.current) {
      lastActive.current = active;
      links.current.forEach((el, i) => el && (i === active ? el.setAttribute("aria-current", "true") : el.removeAttribute("aria-current")));
    }
  });

  return (
    <>
      <header
        ref={header}
        data-scrolled="0"
        className="group/nav fixed inset-x-0 top-0 z-[70] h-[68px] border-b border-transparent bg-gradient-to-b from-ink/80 to-transparent text-concrete transition-[background-color,border-color,backdrop-filter] duration-500 data-[scrolled='1']:border-white/10 data-[scrolled='1']:bg-ink/90 data-[scrolled='1']:from-ink/90 data-[scrolled='1']:to-ink/90 data-[scrolled='1']:backdrop-blur-md md:h-[76px]"
      >
        <div className="mx-auto flex h-full max-w-[1800px] items-center justify-between gap-6 px-5 md:px-10">
          <a
            href="#top"
            onClick={(e) => { e.preventDefault(); go("#top"); }}
            className="flex items-center gap-3"
            aria-label="VIGA Construction Group — back to the beginning"
          >
            <Mark className="h-7 md:h-8" />
            <span className="flex flex-col">
              <span className="font-display text-[1.65rem] leading-[0.85] tracking-wide">VIGA</span>
              <span className="label caps mt-1 hidden whitespace-nowrap text-[10px] tracking-[0.3em] text-concrete/70 sm:block">Construction Group</span>
            </span>
          </a>

          <nav className="ml-auto hidden items-center gap-6 whitespace-nowrap md:flex lg:gap-9" aria-label="Primary">
            {NAV.map((n, i) => (
              <a
                key={n.label}
                ref={(el) => { links.current[i] = el; }}
                href={n.target}
                onClick={(e) => { e.preventDefault(); go(n.target); }}
                className="u-link text-[13px] font-medium tracking-[0.04em] text-concrete/85 transition-colors hover:text-concrete aria-[current=true]:text-orange"
              >
                {n.label}
              </a>
            ))}
          </nav>

          <a
            href="#contact"
            onClick={(e) => { e.preventDefault(); go("#contact"); }}
            className="btn btn-solid ml-auto shrink-0 whitespace-nowrap !px-3 !py-2.5 !text-[11px] md:ml-0 md:!px-4 md:!py-3 lg:!px-5"
          >
            <span className="md:hidden">Enquire</span>
            <span className="hidden md:inline">Discuss a project</span>
          </a>

          <button
            className="label -mr-1 px-2 py-3 md:hidden"
            aria-expanded={menu}
            aria-controls="mobile-menu"
            onClick={() => ui.set({ menu: !menu })}
          >
            {menu ? "Close" : "Menu"}
          </button>
        </div>
      </header>

      <AnimatePresence>
        {menu && (
          <motion.div
            id="mobile-menu"
            key="menu"
            className="fixed inset-0 z-[65] flex flex-col justify-between bg-ink px-6 pb-10 pt-28 text-concrete grain"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <nav className="flex flex-col" aria-label="Mobile">
              {NAV.map((n, i) => (
                <motion.a
                  key={n.label}
                  href={n.target}
                  onClick={(e) => { e.preventDefault(); go(n.target); }}
                  className="font-display flex items-baseline gap-4 border-b border-white/10 py-4 text-[clamp(2rem,10vw,3rem)]"
                  initial={{ y: 24, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.08 + i * 0.05, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="label text-orange">0{i + 1}</span>
                  {n.label}
                </motion.a>
              ))}
            </nav>
            <div className="flex flex-col gap-3">
              <a href="#contact" onClick={(e) => { e.preventDefault(); go("#contact"); }} className="btn btn-solid justify-center">
                Discuss a project
              </a>
              <button
                className="btn justify-center"
                onClick={() => { ui.set({ menu: false, demoOn: !demoOn, demoPaused: false }); }}
              >
                {demoOn ? "Stop auto-play" : "Auto-play tour"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ Scroll progress, chapter label, back to top */
export function Progress() {
  const bar = useRef<HTMLDivElement>(null);
  const segs = useRef<(HTMLDivElement | null)[]>([]);
  const label = useRef<HTMLSpanElement>(null);
  const showTop = useUI((s) => s.showTop);
  const demoOn = useUI((s) => s.demoOn);
  const interior = useUI((s) => s.interior);
  const lastCh = useRef(-2);
  const cluster = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLOListElement>(null);

  useTicker(() => {
    const total = Math.max(1, document.documentElement.scrollHeight - story.vh);
    if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, story.y / total)})`;
    if (cluster.current) cluster.current.style.visibility = story.active ? "visible" : "hidden";
    if (rail.current) rail.current.style.visibility = story.active ? "visible" : "hidden";
    const ch = story.active ? chapterOf(story.cur) : -1;
    // per-chapter fill = scene progress averaged across the chapter's scenes
    CHAPTERS.forEach((c, i) => {
      const el = segs.current[i];
      if (!el) return;
      const ids = c.scenes as readonly number[];
      let fill = 0;
      for (const sc of ids) fill += story.p[sc] / ids.length;
      el.style.setProperty("--f", String(story.active || story.y > 0 ? fill : 0));
      el.dataset.on = ch === i ? "1" : "0";
    });
    if (ch !== lastCh.current) {
      lastCh.current = ch;
      if (label.current) label.current.textContent = ch >= 0 ? `${CHAPTERS[ch].n} — ${CHAPTERS[ch].title}` : "";
    }
  });

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[71] h-[2px]">
        <div ref={bar} className="h-full origin-left bg-orange" style={{ transform: "scaleX(0)" }} />
      </div>
      {/* chapter rail */}
      <ol ref={rail} className="pointer-events-none fixed left-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-2 xl:flex" aria-hidden>
        {CHAPTERS.map((c, i) => (
          <li key={c.id} className="flex items-center gap-3">
            <div ref={(el) => { segs.current[i] = el; }} className="relative h-12 w-[2px] overflow-hidden bg-white/25" style={{ ["--f" as string]: 0 }}>
              <div className="absolute inset-x-0 top-0 bg-orange" style={{ height: "calc(var(--f) * 100%)" }} />
            </div>
          </li>
        ))}
      </ol>
      <div ref={cluster} className={`fixed bottom-5 left-5 z-40 hidden items-center gap-5 text-concrete md:left-12 ${interior ? "md:hidden" : "md:flex"}`}>
        <span ref={label} className="label rounded-sm bg-ink/70 px-3 py-2 backdrop-blur-sm empty:hidden" />
        <button
          className="label rounded-sm bg-ink/70 px-3 py-2 backdrop-blur-sm hover:text-orange"
          onClick={() => ui.set({ demoOn: !demoOn, demoPaused: false })}
          aria-pressed={demoOn}
        >
          {demoOn ? "Stop auto-play" : "Auto-play ▸"}
        </button>
      </div>
      <AnimatePresence>
        {showTop && (
          <motion.button
            key="top"
            aria-label="Back to top"
            onClick={() => controls.scrollTo(0)}
            className="fixed bottom-5 right-5 z-50 grid h-12 w-12 place-items-center border border-white/25 bg-ink/90 text-concrete hover:bg-orange hover:text-ink md:bottom-5 md:right-10"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            whileTap={{ scale: 0.94 }}
          >
            <span aria-hidden>↑</span>
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ Scene dips (quiet, same-colour cross-fades) */
const CUTS = [
  [S.BEAM, S.TRUCK],
  [S.TRUCK, S.LOADER],
  [S.LOADER, S.PORTAL],
] as const;

export function Wipes() {
  const panel = useRef<HTMLDivElement>(null);
  const dip = useRef<HTMLDivElement>(null);

  useTicker(() => {
    let c = 0;
    for (const [a, b] of CUTS) {
      if (story.cur === a) c = Math.max(c, range(story.p[a], 0.93, 1));
      if (story.cur === b) c = Math.max(c, 1 - range(story.p[b], 0, 0.07));
    }
    const e = smooth(c);
    if (panel.current) {
      panel.current.style.opacity = String(e);
      panel.current.style.visibility = e < 0.003 ? "hidden" : "visible";
    }
    if (dip.current) {
      dip.current.style.opacity = String(story.dip);
      dip.current.style.visibility = story.dip < 0.003 ? "hidden" : "visible";
    }
  });

  return (
    <>
      <div ref={panel} className="pointer-events-none fixed inset-0 z-[45] bg-ink" style={{ visibility: "hidden", opacity: 0 }} />
      <div ref={dip} className="pointer-events-none fixed inset-0 z-[47] bg-ink" style={{ visibility: "hidden", opacity: 0 }} />
    </>
  );
}

/* ------------------------------------------------------------------ Demo mode */
export function DemoBar() {
  const on = useUI((s) => s.demoOn);
  const paused = useUI((s) => s.demoPaused);
  const speed = useUI((s) => s.demoSpeed);
  return (
    <AnimatePresence>
      {on && (
        <motion.div
          key="demo"
          className="fixed left-1/2 top-[84px] z-[66] flex -translate-x-1/2 items-center gap-1 border border-white/20 bg-ink/95 px-2 py-1.5 text-concrete md:top-[92px]"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          role="group"
          aria-label="Demo mode controls"
        >
          <span className="label px-2 text-orange">Demo</span>
          <button className="label px-2 py-1 hover:text-orange" onClick={() => ui.set({ demoPaused: !paused })} aria-label={paused ? "Resume demo" : "Pause demo"}>
            {paused ? "▶ Resume" : "❚❚ Pause"}
          </button>
          <button className="label px-2 py-1 hover:text-orange" onClick={() => { window.dispatchEvent(new CustomEvent("viga:demo-restart")); }}>
            ↺ Restart
          </button>
          <label className="label flex items-center gap-1 px-2">
            <span className="sr-only">Speed</span>
            <select
              className="bg-transparent text-concrete outline-none"
              value={speed}
              onChange={(e) => ui.set({ demoSpeed: Number(e.target.value) })}
            >
              {[0.75, 1, 1.5, 2, 3].map((v) => (
                <option key={v} value={v} className="bg-ink">
                  {v}×
                </option>
              ))}
            </select>
          </label>
          <button className="label px-2 py-1 hover:text-orange" onClick={() => ui.set({ demoOn: false, demoPaused: false })} aria-label="Stop demo">
            ✕
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
