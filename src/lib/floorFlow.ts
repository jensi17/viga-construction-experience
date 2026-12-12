import gsap from "gsap";
import { controls, story, ui } from "./store";

let tl: gsap.core.Timeline | null = null;

function lock() {
  controls.stop();
  document.documentElement.style.overflow = "hidden";
}
function unlock() {
  document.documentElement.style.overflow = "";
  controls.start();
}

/** facade -> selected floor, then cut through the glass into the unit */
export function selectFloor(n: number) {
  if (ui.get().selected || n < 1 || n > 15) return;
  ui.set({ selected: n, hover: 0 });
  lock();
  tl?.kill();
  tl = gsap.timeline();
  tl.to(story, { floorFocus: 1, duration: story.reduced ? 0.01 : 1.8, ease: "power3.inOut" })
    .to(story, { dip: 1, duration: 0.45, ease: "power2.in" })
    .call(() => {
      story.interior = 1;
      ui.set({ interior: true });
    })
    .to(story, { dip: 0, duration: 1.0, ease: "power2.out" }, "+=0.12");
}

/** back out through the facade and pull the camera away from the building */
export function exitInterior() {
  if (!ui.get().interior) return;
  tl?.kill();
  tl = gsap.timeline();
  tl.to(story, { dip: 1, duration: 0.45, ease: "power2.in" })
    .call(() => {
      story.interior = 0;
      ui.set({ interior: false });
    })
    .to(story, { dip: 0, duration: 0.7, ease: "power2.out" })
    .to(story, { floorFocus: 0, duration: story.reduced ? 0.01 : 1.7, ease: "power3.inOut" }, "<0.1")
    .call(() => {
      ui.set({ selected: 0 });
      unlock();
    });
}

/** abort a selection before the interior is entered */
export function cancelSelection() {
  if (!ui.get().selected || ui.get().interior) return;
  tl?.kill();
  tl = gsap.timeline();
  tl.to(story, { dip: 0, duration: 0.2 })
    .to(story, { floorFocus: 0, duration: 1.0, ease: "power3.inOut" })
    .call(() => {
      ui.set({ selected: 0 });
      unlock();
    });
}

export function bindFloorEvents() {
  const sel = (e: Event) => selectFloor((e as CustomEvent<number>).detail);
  const ext = () => exitInterior();
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    if (ui.get().interior) exitInterior();
    else cancelSelection();
  };
  window.addEventListener("viga:select-floor", sel);
  window.addEventListener("viga:exit-interior", ext);
  window.addEventListener("keydown", key);
  return () => {
    window.removeEventListener("viga:select-floor", sel);
    window.removeEventListener("viga:exit-interior", ext);
    window.removeEventListener("keydown", key);
    tl?.kill();
  };
}
