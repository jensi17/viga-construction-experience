import { ui } from "@/lib/store";

/** Real loading milestones — progress is the weighted sum of what has actually completed. */
export const load = { fonts: false, created: false, stages: 0, frames: 0, total: 5 };
export function updateProgress() {
  const p =
    (load.fonts ? 0.15 : 0) +
    (load.created ? 0.15 : 0) +
    0.4 * (load.stages / load.total) +
    0.3 * Math.min(1, load.frames / 6);
  ui.set({ progress: Math.min(1, p) });
}
