"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { SCENES, S, controls, story, ui, useUI } from "@/lib/store";
import { bindDemo } from "@/lib/demo";
import { bindFloorEvents } from "@/lib/floorFlow";
import { load, updateProgress } from "@/three/load";
import { DemoBar, Loader, Nav, Progress, Wipes } from "./Chrome";
import { About, Contact, CreatorFooter } from "./Content";
import { Scene01, Scene02, Scene04, Scene05, Scene06, Scene09 } from "./hud/SceneHuds";
import { InteriorHud, Scene07 } from "./hud/FloorUI";
import { useTicker } from "./hud/Scrub";
import { BRAND } from "@/lib/content";

const World = dynamic(() => import("@/three/World"), { ssr: false });

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function Experience() {
  const webgl = useUI((s) => s.webgl);
  const progress = useUI((s) => s.progress);
  const ready = useUI((s) => s.ready);
  const mounted = useRef(false);
  const hud = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const endRef = useRef(0);
  const lenisRef = useRef<Lenis | null>(null);

  /* environment detection (client only) */
  useEffect(() => {
    story.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    story.mobile = window.matchMedia("(max-width: 820px)").matches || window.matchMedia("(pointer: coarse)").matches;
    const ok = hasWebGL();
    if (!ok) {
      ui.set({ webgl: false, ready: true, progress: 1 });
      return;
    }
    document.fonts?.ready.then(() => {
      load.fonts = true;
      updateProgress();
    });
    mounted.current = true;
  }, []);

  /* loading gate: wait until the world has really compiled, then open */
  useEffect(() => {
    if (!webgl || ready) return;
    if (progress >= 1) {
      // let the ~1s logo reveal finish, but never wait longer than that
      const t = setTimeout(() => ui.set({ ready: true }), 900);
      return () => clearTimeout(t);
    }
  }, [progress, webgl, ready]);

  /* smooth scroll + ScrollTrigger scene progress */
  useEffect(() => {
    if (!webgl) return;
    gsap.registerPlugin(ScrollTrigger);
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    let lenis: Lenis | null = null;
    if (!story.reduced) {
      lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.4 });
      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis!.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }
    controls.scrollTo = (target, opts) => {
      const dest = typeof target === "string" ? (document.querySelector(target) as HTMLElement | null) : target;
      if (dest === null) return;
      if (lenis) {
        const clearNav = typeof target === "string" && !target.startsWith("#scene") ? -72 : 0;
        lenis.scrollTo(dest as number | HTMLElement, { offset: clearNav, immediate: opts?.immediate, force: true, duration: 1.8, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
      } else if (typeof dest === "number") window.scrollTo(0, dest);
      else {
        const y = dest.getBoundingClientRect().top + window.scrollY - (typeof target === "string" && !target.startsWith("#scene") ? 72 : 0);
        window.scrollTo(0, y);
      }
    };
    controls.stop = () => lenis?.stop();
    controls.start = () => lenis?.start();

    const measure = () => {
      story.vh = window.innerHeight;
      story.aspect = window.innerWidth / window.innerHeight;
      endRef.current = document.getElementById("story-end")?.offsetTop ?? 0;
    };
    measure();
    if (process.env.NODE_ENV !== "production") (window as unknown as { __story: typeof story }).__story = story;

    const triggers: ScrollTrigger[] = [];
    SCENES.forEach((_, i) => {
      const el = document.getElementById(`scene-${i}`);
      if (!el) return;
      triggers.push(
        ScrollTrigger.create({
          trigger: el,
          start: "top top",
          end: i === SCENES.length - 1 ? "bottom bottom" : "bottom top",
          onUpdate: (self) => (story.p[i] = self.progress),
          onRefresh: (self) => (story.p[i] = self.progress),
        }),
      );
    });
    const sync = () => {
      const y = window.scrollY;
      story.y = y;
      let cur = 0;
      for (let i = 0; i < SCENES.length; i++) if (story.p[i] > 0) cur = i;
      story.cur = cur;
      story.active = y < endRef.current - 2;
      const top = y > story.vh * 1.2;
      if (top !== ui.get().showTop) ui.set({ showTop: top });
      if (hud.current) hud.current.style.visibility = story.active ? "visible" : "hidden";
      if (stage.current) stage.current.style.visibility = story.active ? "visible" : "hidden";
    };
    triggers.push(ScrollTrigger.create({ start: 0, end: "max", onUpdate: sync, onRefresh: () => { measure(); sync(); } }));
    sync();
    // re-derive the current scene every frame: a fast jump back can leave `cur` stale otherwise
    gsap.ticker.add(sync);
    const onResize = () => {
      measure();
      ScrollTrigger.refresh();
    };
    window.addEventListener("resize", onResize);
    const unbindFloor = bindFloorEvents();
    const unbindDemo = bindDemo(() => endRef.current);
    const raf = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      gsap.ticker.remove(sync);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      unbindFloor();
      unbindDemo();
      triggers.forEach((t) => t.kill());
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, [webgl]);

  /* hold scroll until the intro has opened */
  useEffect(() => {
    if (!webgl) return;
    if (!ready) controls.stop();
    else controls.start();
  }, [ready, webgl]);

  useTicker(() => {
    if (ui.get().scene !== story.cur) ui.set({ scene: story.cur });
  });

  return (
    <div id="top" className="relative">
      <Loader />
      <Nav />
      {webgl && (
        <>
          <Progress />
          <Wipes />
          <DemoBar />
          <div ref={stage} className="fixed inset-0 z-0 bg-ink" aria-hidden>
            <World />
          </div>
          <div ref={hud} className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-live="off">
            <Scene01 />
            <Scene02 />
            <Scene04 />
            <Scene05 />
            <Scene06 />
            <Scene07 />
            <Scene09 />
            <InteriorHud />
          </div>
          <main className="pointer-events-none relative z-10" aria-label="VIGA cinematic story">
            <h1 className="sr-only">{BRAND.name} {BRAND.sub} — Engineering built to last.</h1>
            {SCENES.map((s, i) => (
              <section
                key={s.key}
                id={`scene-${i}`}
                aria-label={s.label}
                style={{ height: `${(s.len + (i === SCENES.length - 1 ? 1 : 0)) * 100}svh` }}
              />
            ))}
            <div id="story-end" />
          </main>
        </>
      )}
      {!webgl && (
        <section className="grain relative flex min-h-[100svh] flex-col justify-end bg-ink px-5 pb-16 pt-32 md:px-10">
          <p className="label mb-4 text-orange">WebGL unavailable — showing the static edition</p>
          <h1 className="font-display text-[clamp(2.5rem,5.5vw,5.5rem)]">ENGINEERING BUILT TO LAST.</h1>
        </section>
      )}
      <div className="pointer-events-auto relative z-20">
        <About />
        <Contact />
        <CreatorFooter />
      </div>
    </div>
  );
}
void S;
