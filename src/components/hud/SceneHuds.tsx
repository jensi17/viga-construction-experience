"use client";
import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { Scrub, useTicker } from "./Scrub";
import { BRAND, CAPABILITIES, CHAPTERS, MILESTONES, STAGES } from "@/lib/content";
import { S, story, useUI } from "@/lib/store";
import { damp, easeOut, pad, range, smooth } from "@/lib/math";

/* Type scale (spec): hero clamp(2.5rem,5.5vw,5.5rem) · section clamp(2rem,4vw,4rem) · support clamp(.95rem,1.2vw,1.15rem) */
const SECTION_H = "font-display text-[clamp(2rem,4vw,4rem)] leading-[0.92]";
const SUPPORT = "text-[clamp(0.95rem,1.2vw,1.15rem)] leading-snug";
/** Safe area: clears the 68/76px navbar plus breathing room; 20px mobile / 48px desktop side margins. */
const TOP = "top-[92px] md:top-[112px]";
const SIDE_L = "left-5 md:left-12";

function Headline({ scene, lines, win, tone = "ink", className = "" }: { scene: number; lines: readonly string[]; win: [number, number, number, number]; tone?: "ink" | "concrete"; className?: string }) {
  return (
    <h2 className={`${SECTION_H} ${tone === "ink" ? "text-ink" : "text-concrete"} ${className}`} aria-label={lines.join(" ")}>
      {lines.map((l, i) => (
        <Scrub key={i} scene={scene} win={[win[0] + i * 0.02, win[1] + i * 0.02, win[2], win[3]]} mode="mask" className={i === lines.length - 1 ? "text-orange" : ""}>
          {l}
        </Scrub>
      ))}
    </h2>
  );
}

/* ================================================================= CHAPTER 01 — intro */
export function Scene01() {
  const root = useRef<HTMLDivElement>(null);
  const dark = useRef<HTMLDivElement>(null);
  const grp = useRef<HTMLDivElement>(null);
  const ready = useUI((s) => s.ready);

  useEffect(() => {
    if (!ready) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
      tl.fromTo(".hero-l", { yPercent: 118 }, { yPercent: 0, duration: 1.05, stagger: 0.08 }, 0.1)
        .fromTo(".hero-sub", { yPercent: 120 }, { yPercent: 0, duration: 0.8 }, 0.6)
        .fromTo(".hero-sweep", { backgroundPositionX: "130%" }, { backgroundPositionX: "-30%", duration: 1.6, ease: "power2.inOut" }, 0.8)
        .fromTo(".hero-hint", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.8, ease: "power2.out" }, 1.4);
      if (story.reduced) tl.progress(1);
    }, root);
    return () => ctx.revert();
  }, [ready]);

  useTicker(() => {
    const p = story.p[S.REVEAL];
    if (dark.current) {
      const a = 1 - range(p, 0.1, 0.62);
      dark.current.style.opacity = String(a);
      dark.current.style.visibility = a < 0.003 ? "hidden" : "visible";
    }
    if (grp.current) {
      const t = range(p, 0.02, 0.45);
      grp.current.style.opacity = String(1 - range(p, 0.08, 0.42));
      grp.current.style.transform = `scale(${1 + easeOut(t) * 0.25}) translateY(${-t * 3}vh)`;
    }
  });

  return (
    <div ref={root}>
      <div ref={dark} className="fixed inset-0 z-[5] bg-ink">
        <div className="grain absolute inset-0 opacity-70" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_48%,rgba(255,255,255,0.06),transparent_62%)]" />
        <div ref={grp} className="absolute inset-0 flex flex-col items-center justify-center will-change-transform">
          <h1
            className="font-display hero-sweep flex text-[clamp(6rem,24vw,22rem)] leading-[0.8]"
            style={{ backgroundImage: "linear-gradient(105deg,#f2f0e9 0 38%,#ffffff 46%,#FF6A00 50%,#ffffff 54%,#f2f0e9 62% 100%)", backgroundSize: "300% 100%", backgroundPositionX: "130%", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}
            aria-label="VIGA"
          >
            {"VIGA".split("").map((l, i) => (
              <span key={i} className="overflow-hidden px-[0.015em] pb-[0.04em]" aria-hidden>
                <span className="hero-l block">{l}</span>
              </span>
            ))}
          </h1>
          <div className="overflow-hidden">
            <p className="hero-sub label mt-5 text-[clamp(0.75rem,1.4vw,1.05rem)] tracking-[0.5em] text-concrete">{BRAND.sub}</p>
          </div>
        </div>
        <div className="hero-hint label absolute bottom-10 left-1/2 -translate-x-1/2 text-center text-concrete/70 md:bottom-12">
          Scroll <span className="ml-2 inline-block animate-bounce text-orange">↓</span>
        </div>
      </div>
    </div>
  );
}

/* ================================================================= CHAPTER 01 — crane & beam */
export function Scene02() {
  const c = CHAPTERS[0];
  return (
    <div className={`absolute ${SIDE_L} bottom-[96px] max-w-[min(86vw,34rem)] md:bottom-[104px]`}>
      <Scrub scene={S.BEAM} win={[0.06, 0.14, 0.94, 1]} mode="fade" className="pointer-events-none absolute -inset-x-6 -inset-y-5 -z-10 bg-gradient-to-r from-concrete/85 via-concrete/60 to-transparent [mask-image:linear-gradient(to_right,black_70%,transparent)]">
        <span className="block h-full w-full" />
      </Scrub>
      <div>
        <Scrub scene={S.BEAM} win={[0.08, 0.16, 0.94, 1]} mode="fade">
          <p className="label mb-3 text-ink/70">Chapter {c.n}</p>
        </Scrub>
        <Headline scene={S.BEAM} lines={c.headline} win={[0.1, 0.22, 0.92, 1]} />
        <Scrub scene={S.BEAM} win={[0.2, 0.3, 0.92, 1]} mode="up" className={`mt-3 text-ink/80 ${SUPPORT}`}>
          {c.support}
        </Scrub>
      </div>
    </div>
  );
}

/* ================================================================= CHAPTER 02 — truck + loader */
export function Scene04() {
  const c = CHAPTERS[1];
  return (
    <>
      <div className={`absolute ${SIDE_L} bottom-[84px] max-w-[min(86vw,32rem)] md:bottom-[92px]`}>
        <Scrub scene={S.TRUCK} win={[0.04, 0.1, 0.9, 0.97]} mode="fade">
          <p className="label mb-3 text-ink/70">Chapter {c.n}</p>
        </Scrub>
        <Headline scene={S.TRUCK} lines={c.headline} win={[0.05, 0.16, 0.9, 0.97]} />
        <Scrub scene={S.TRUCK} win={[0.14, 0.24, 0.9, 0.97]} mode="up" className={`mt-3 max-w-md text-ink/80 ${SUPPORT}`}>
          {c.support}
        </Scrub>
      </div>

      {/* four labels — shown once, in a restrained dark information plate */}
      <Scrub scene={S.LOADER} win={[0.1, 0.22, 0.86, 0.95]} mode="up" className="absolute bottom-[96px] left-5 w-[min(calc(100vw-2.5rem),20rem)] md:bottom-[104px] md:left-auto md:right-12">
        <div className="border border-white/10 bg-ink/90 p-5 text-concrete backdrop-blur-sm">
          <p className="label mb-3 text-concrete/60">Capabilities</p>
          <ul>
            {CAPABILITIES.map((t, i) => (
              <li key={t} className="flex items-baseline gap-4 border-t border-white/10 py-2.5 text-[clamp(0.95rem,1.2vw,1.1rem)]">
                <span className="label text-orange">0{i + 1}</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </Scrub>
    </>
  );
}

/* ================================================================= CHAPTER 02 → 03 — container portal */
export function Scene05() {
  const black = useRef<HTMLDivElement>(null);
  const txt = useRef<HTMLDivElement>(null);
  const c = CHAPTERS[2];
  useTicker(() => {
    const p = story.p[S.PORTAL];
    const el = black.current;
    if (!el) return;
    if (story.cur !== S.PORTAL) {
      el.style.visibility = "hidden";
      return;
    }
    let alpha = 0;
    let hole = 0;
    if (p < 0.8) alpha = smooth(range(p, 0.58, 0.78));
    else {
      alpha = 1;
      hole = easeOut(range(p, 0.82, 1));
    }
    if (p >= 0.995) alpha = 0;
    el.style.visibility = alpha < 0.003 ? "hidden" : "visible";
    el.style.opacity = String(alpha);
    const w = hole * 62 + (hole > 0 ? 0.5 : 0);
    const h = hole * 62 + (hole > 0 ? 0.5 : 0);
    const x1 = 50 - w,
      x2 = 50 + w,
      y1 = 50 - h * 1.1,
      y2 = 50 + h * 1.1;
    el.style.clipPath =
      hole <= 0
        ? "none"
        : `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x1}% ${y1}%, ${x2}% ${y1}%, ${x2}% ${y2}%, ${x1}% ${y2}%, ${x1}% ${y1}%)`;
    if (txt.current) {
      const t = smooth(range(p, 0.68, 0.78)) * (1 - range(p, 0.82, 0.9));
      txt.current.style.opacity = String(t);
    }
  });
  return (
    <>
      <div ref={black} className="absolute inset-0 bg-ink" style={{ visibility: "hidden" }} />
      <div ref={txt} className="absolute inset-0 grid place-items-center px-6 text-center text-concrete opacity-0">
        <div>
          <p className="label mb-3 text-orange">Chapter {c.n}</p>
          <p className={`${SECTION_H} mx-auto max-w-[14ch]`}>{c.headline.join(" ")}</p>
        </div>
      </div>
    </>
  );
}

/* ================================================================= CHAPTER 03 — day counter */
function Roller({ get, digits = 3, className }: { get: () => number; digits?: number; className?: string }) {
  const strips = useRef<(HTMLSpanElement | null)[]>([]);
  const shown = useRef(1);
  useTicker(() => {
    shown.current = damp(shown.current, get(), 14, Math.min(0.05, gsap.ticker.deltaRatio(60) / 60));
    const d = shown.current;
    for (let k = 0; k < digits; k++) {
      const x = d / Math.pow(10, k);
      const base = Math.floor(x);
      const frac = x - base;
      const roll = k === 0 ? frac : smooth(range(frac, 0.86, 1));
      const pos = (base % 10) + roll;
      const el = strips.current[digits - 1 - k];
      if (el) el.style.transform = `translate3d(0,${-pos}em,0)`;
    }
  });
  return (
    <span className={`inline-flex ${className ?? ""}`} style={{ lineHeight: 1 }} aria-hidden>
      {Array.from({ length: digits }).map((_, i) => (
        <span key={i} className="inline-block overflow-hidden" style={{ height: "1em", width: "0.62em" }}>
          <span ref={(el) => { strips.current[i] = el; }} className="block will-change-transform">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, j) => (
              <span key={j} className="block text-center" style={{ height: "1em", lineHeight: 1 }}>
                {n}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

/** day = round(1 + progress * 639) */
export const dayOf = (p: number) => Math.round(1 + p * 639);
const STAGE_AT = [0, 0.12, 0.3, 0.64, 0.88];

export function Scene06() {
  const c = CHAPTERS[2];
  const stageEl = useRef<HTMLSpanElement>(null);
  const stageNo = useRef<HTMLSpanElement>(null);
  const fills = useRef<(HTMLDivElement | null)[]>([]);
  const names = useRef<(HTMLSpanElement | null)[]>([]);
  const dayLabel = useRef<HTMLDivElement>(null);
  const last = useRef(-1);
  const lastMs = useRef(-1);

  useTicker(() => {
    const b = story.p[S.BUILD];
    dayLabel.current?.setAttribute("aria-label", `Day ${dayOf(b)}`);
    let st = 0;
    STAGE_AT.forEach((a, i) => b >= a && (st = i));
    if (st !== last.current) {
      last.current = st;
      if (stageEl.current) stageEl.current.textContent = STAGES[st];
      if (stageNo.current) stageNo.current.textContent = `${st + 1}/5`;
    }
    let ms = 0;
    MILESTONES.forEach((m, i) => b >= m.at && (ms = i));
    MILESTONES.forEach((m, i) => {
      const end = MILESTONES[i + 1]?.at ?? 1;
      const f = range(b, m.at, end);
      const bar = fills.current[i];
      if (bar) bar.style.transform = `scaleX(${f})`;
    });
    if (ms !== lastMs.current) {
      lastMs.current = ms;
      names.current.forEach((el, i) => el && (el.dataset.on = i === ms ? "1" : "0"));
    }
  });

  return (
    <>
      <div className={`absolute ${SIDE_L} ${TOP} max-w-[min(86vw,32rem)] [text-shadow:0_0_22px_rgba(242,240,233,0.85),0_0_6px_rgba(242,240,233,0.6)]`}>
        <Scrub scene={S.BUILD} win={[0.01, 0.05, 0.97, 1]} mode="fade">
          <p className="label mb-3 text-ink/70">
            Chapter {c.n} · Stage <span ref={stageNo}>1/5</span> · <span ref={stageEl} className="text-ink">Empty plot</span>
          </p>
        </Scrub>
        <Headline scene={S.BUILD} lines={c.headline} win={[0.01, 0.06, 0.97, 1]} />
      </div>

      <Scrub scene={S.BUILD} win={[0.01, 0.06, 0.97, 1]} mode="up" className={`absolute ${SIDE_L} bottom-[88px] w-[min(calc(100vw-2.5rem),36rem)] md:bottom-[96px] md:w-[min(54vw,40rem)]`}>
        <div className="border border-white/10 bg-ink/90 px-5 pb-4 pt-3 text-concrete backdrop-blur-sm md:px-6">
          <div className="flex items-end justify-between gap-4">
            <div ref={dayLabel} className="font-display flex items-end gap-3 text-[clamp(2.6rem,5.2vw,4.8rem)] leading-[0.85]">
              <span className="label pb-[0.5em] text-orange">DAY</span>
              <Roller get={() => dayOf(story.p[S.BUILD])} />
            </div>
            <p className="label pb-1 text-right leading-snug text-concrete/60">Day 001 — Day 640<br />Demonstration timeline</p>
          </div>
          <ol className="mt-3 grid grid-cols-4 gap-1.5">
            {MILESTONES.map((m, i) => (
              <li key={m.label}>
                <div className="h-[3px] bg-white/15">
                  <div ref={(el) => { fills.current[i] = el; }} className="h-full origin-left bg-orange" style={{ transform: "scaleX(0)" }} />
                </div>
                <span
                  ref={(el) => { names.current[i] = el; }}
                  data-on={i === 0 ? "1" : "0"}
                  className="label mt-2 block leading-tight text-concrete/55 transition-colors data-[on='1']:text-concrete max-sm:data-[on='0']:invisible"
                >
                  <span className="text-orange">0{i + 1}</span> {m.label}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </Scrub>
    </>
  );
}

/* ================================================================= CHAPTER 04 → close — fade to the contact section */
export function Scene09() {
  const fade = useRef<HTMLDivElement>(null);
  useTicker(() => {
    // note: an explicit visibility:visible here would override the hidden HUD parent and cover the content sections
    const a = story.active ? range(story.p[S.FINAL], 0.78, 1) : 0;
    if (fade.current) {
      fade.current.style.opacity = String(a);
      fade.current.style.visibility = a < 0.003 ? "hidden" : "visible";
    }
  });
  return <div ref={fade} className="absolute inset-0 bg-ink" style={{ visibility: "hidden", opacity: 0 }} />;
}

export type { ReactNode };
void pad;
