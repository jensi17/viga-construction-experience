import * as THREE from "three";

/** Cross-component mutable values (world positions the camera rig follows). */
export const focus = {
  beam: new THREE.Vector3(0, 3, -2.6),
  lift: 0,
  loader: new THREE.Vector3(),
  truckX: 0,
  truckDist: 0,
};

/** Scale the UVs of a box so textures keep a constant world size (tile metres per repeat). */
export function tileBoxUV(g: THREE.BoxGeometry, w: number, h: number, d: number, tile = 4) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const faces: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * faces[f][0]) / tile, (uv.getY(idx) * faces[f][1]) / tile);
    }
  }
  uv.needsUpdate = true;
  return g;
}

export function tilePlaneUV(g: THREE.PlaneGeometry, w: number, h: number, tile = 4) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  uv.needsUpdate = true;
  return g;
}

import { story, S } from "@/lib/store";
import { range } from "@/lib/math";

/** 0..1 construction progress of the time-lapse building. */
export function buildProgress() {
  if (story.cur < S.BUILD) return 0;
  if (story.cur === S.BUILD) return story.p[S.BUILD];
  return 1;
}
/** 0 = day, 1 = night (only the final scene moves the clock). */
export function nightAmount() {
  if (story.cur < S.FINAL) return 0;
  return range(story.p[S.FINAL], 0.04, 0.5);
}
export const FLOORS = 15;
export const FH = 3.4;
export const BW = 16;
export const BD = 12;
export const floorBase = (i: number) => (i - 1) * FH;
