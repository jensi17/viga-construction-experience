import { useSyncExternalStore } from "react";

/** Scroll story definition. `len` = scroll distance in viewport heights. */
export const SCENES = [
  { key: "reveal", len: 1.5, label: "01 / Engineering" },
  { key: "beam", len: 3.4, label: "01 / Engineering" },
  { key: "truck", len: 3.2, label: "02 / Logistics" },
  { key: "loader", len: 2.4, label: "02 / Logistics" },
  { key: "portal", len: 2.2, label: "02 / Logistics" },
  { key: "build", len: 5.6, label: "03 / Landmark" },
  { key: "floors", len: 2.2, label: "04 / Explore" },
  { key: "final", len: 1.4, label: "04 / Explore" },
] as const;

export const S = {
  REVEAL: 0,
  BEAM: 1,
  TRUCK: 2,
  LOADER: 3,
  PORTAL: 4,
  BUILD: 5,
  FLOORS: 6,
  FINAL: 7,
} as const;

export type StageId = "site" | "truck" | "loader" | "building" | "interior";

/** Mutable, non-reactive story state. Read inside rAF / useFrame — never in render. */
export const story = {
  p: new Array(SCENES.length).fill(0) as number[],
  y: 0,
  total: 1,
  cur: 0,
  active: true,
  vh: 800,
  aspect: 1.6,
  mobile: false,
  reduced: false,
  /** 0..1 intro timeline (time based, plays after load) */
  intro: 0,
  /** interior blend 0..1 (1 = inside the unit) */
  interior: 0,
  /** camera push towards the selected floor 0..1 */
  floorFocus: 0,
  /** floor separation 0..1 */
  explode: 0,
  /** black dip used when cutting between facade and interior */
  dip: 0,
  /** screen-space anchor of the hovered floor (written by the 3D scene) */
  tip: { x: 0, y: 0, on: false },
  /** free-running clock for idle motion (frozen with reduced motion) */
  time: 0,
};

type Listener = () => void;
export function createStore<T extends object>(init: T) {
  let state = init;
  const subs = new Set<Listener>();
  return {
    get: () => state,
    set: (patch: Partial<T>) => {
      state = { ...state, ...patch };
      subs.forEach((f) => f());
    },
    subscribe: (f: Listener) => {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
  };
}

export const ui = createStore({
  /** 0..1 real loading progress */
  progress: 0,
  ready: false,
  webgl: true,
  menu: false,
  /** hovered floor 1..15 or 0 */
  hover: 0,
  /** selected floor 1..15 or 0 */
  selected: 0,
  interior: false,
  demoOn: false,
  demoPaused: false,
  demoSpeed: 1.5,
  scene: 0,
  showTop: false,
});

export function useUI<R>(sel: (s: ReturnType<typeof ui.get>) => R): R {
  return useSyncExternalStore(
    ui.subscribe,
    () => sel(ui.get()),
    () => sel(ui.get()),
  );
}

/** Active 3D stage derived from the scroll position. */
export function currentStage(): StageId {
  if (story.interior > 0.001) return "interior";
  const { cur, p } = story;
  if (cur <= S.BEAM) return "site";
  if (cur === S.TRUCK) return "truck";
  if (cur === S.LOADER) return "loader";
  if (cur === S.PORTAL) return p[S.PORTAL] < 0.8 ? "truck" : "building";
  return "building";
}

/** Imperative controller handles set by the Experience component. */
export const controls: {
  scrollTo: (target: number | string, opts?: { immediate?: boolean }) => void;
  stop: () => void;
  start: () => void;
} = {
  scrollTo: () => {},
  stop: () => {},
  start: () => {},
};
