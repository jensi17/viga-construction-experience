import gsap from "gsap";
import { S, controls, story, ui } from "./store";

/** Demo mode: auto-scrolls the whole story at an adjustable speed, scripts the floor/interior beat. */
export function bindDemo(getEnd: () => number) {
  let y = 0;
  let busy = false;
  let floorsDone = false;
  let wasOn = false;
  let token = 0;

  const speed = () => ui.get().demoSpeed;
  const wait = (ms: number, tk: number) =>
    new Promise<boolean>((res) => setTimeout(() => res(tk === token && ui.get().demoOn), ms / speed()));

  async function floorsBeat() {
    const tk = ++token;
    busy = true;
    const ok = async (ms: number) => await wait(ms, tk);
    if (!(await ok(700))) return void (busy = false);
    for (const n of [4, 9, 13, 11, 7]) {
      ui.set({ hover: n });
      if (!(await ok(420))) return void (busy = false);
    }
    window.dispatchEvent(new CustomEvent("viga:select-floor", { detail: 7 }));
    // wait for the interior to open
    for (let i = 0; i < 80 && !ui.get().interior; i++) if (!(await ok(100))) return void (busy = false);
    if (!(await ok(6500))) return void (busy = false);
    window.dispatchEvent(new Event("viga:exit-interior"));
    for (let i = 0; i < 120 && ui.get().selected; i++) if (!(await ok(100))) return void (busy = false);
    floorsDone = true;
    busy = false;
  }

  const tick = (_t: number, dtMs: number) => {
    const on = ui.get().demoOn;
    if (on && !wasOn) {
      y = window.scrollY;
      if (y > getEnd() - story.vh) y = 0;
      floorsDone = story.cur > S.FLOORS;
    }
    if (!on && wasOn) {
      token++;
      busy = false;
    }
    wasOn = on;
    if (!on || ui.get().demoPaused || busy || ui.get().interior || ui.get().selected || !story.active) return;
    y += (story.vh * 0.42 * speed() * dtMs) / 1000;
    controls.scrollTo(y, { immediate: true });
    if (!floorsDone && story.cur === S.FLOORS && story.p[S.FLOORS] > 0.34) void floorsBeat();
    if (y > getEnd() + story.vh * 0.25) ui.set({ demoOn: false });
  };

  const pauseOnUser = () => {
    if (ui.get().demoOn && !ui.get().demoPaused && !busy) ui.set({ demoPaused: true });
  };
  const restart = () => {
    token++;
    busy = false;
    floorsDone = false;
    y = 0;
    ui.set({ demoOn: true, demoPaused: false, hover: 0 });
    controls.scrollTo(0, { immediate: true });
  };
  const key = (e: KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home", "End"].includes(e.key)) pauseOnUser();
  };

  gsap.ticker.add(tick);
  window.addEventListener("wheel", pauseOnUser, { passive: true });
  window.addEventListener("touchmove", pauseOnUser, { passive: true });
  window.addEventListener("keydown", key);
  window.addEventListener("viga:demo-restart", restart);
  return () => {
    gsap.ticker.remove(tick);
    window.removeEventListener("wheel", pauseOnUser);
    window.removeEventListener("touchmove", pauseOnUser);
    window.removeEventListener("keydown", key);
    window.removeEventListener("viga:demo-restart", restart);
  };
}
