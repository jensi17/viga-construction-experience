"use client";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { focus, FH, BD, floorBase } from "./shared";
import { ORIGIN } from "./stages";
import { buildProgress } from "./shared";
import { currentStage, story, ui, S } from "@/lib/store";
import { damp, easeInOut, lerp, range, smooth } from "@/lib/math";

export const TRUCK_X0 = -45;
export const TRUCK_DIST = 100;
export const truckX = (p: number) => TRUCK_X0 + p * TRUCK_DIST;

interface Pose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  shift: number; // view offset (fraction of height) to push the subject up
}
const mk = (): Pose => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 35, shift: 0 });
const A = mk();
const B = mk();
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const blend = (out: Pose, a: Pose, b: Pose, t: number) => {
  out.pos.lerpVectors(a.pos, b.pos, t);
  out.look.lerpVectors(a.look, b.look, t);
  out.fov = lerp(a.fov, b.fov, t);
  out.shift = lerp(a.shift, b.shift, t);
  return out;
};
const set = (o: Pose, p: [number, number, number], l: [number, number, number], fov: number, shift = 0) => {
  o.pos.set(...p);
  o.look.set(...l);
  o.fov = fov;
  o.shift = shift;
  return o;
};

/** canonical building camera: fixed azimuth + elevation, only distance/height change */
function buildingPose(out: Pose, dist: number, ty: number, az: number, el: number) {
  const cx = Math.sin(az) * Math.cos(el);
  const cy = Math.sin(el);
  const cz = Math.cos(az) * Math.cos(el);
  out.look.set(0, ty, 0);
  out.pos.set(cx * dist, ty + cy * dist, cz * dist);
  out.fov = 30;
  out.shift = 0;
  return out;
}

export default function CameraRig() {
  const { camera, size, pointer } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const smoothBeam = useRef(new THREE.Vector3(-2.55, 2.5, -2.6));
  const pose = useRef(mk()).current;
  const tmp = useRef(mk()).current;
  const lookV = useRef(new THREE.Vector3()).current;
  const lastShift = useRef(-1);
  const lastSize = useRef("");

  useFrame((_, dt) => {
    const stage = currentStage();
    const o = ORIGIN[stage];
    const P = story.p;
    // portrait screens pull the camera back so the subject still fits
    const k = story.aspect < 1.7 ? Math.min(2.4, Math.pow(1.7 / story.aspect, 0.8)) : 1;
    let usePose: Pose = pose;
    let pull = k;

    if (stage === "site") {
      const p0 = P[0];
      const p1 = P[1];
      // end of scene 1: reveal of the crane
      set(A, [3, 2.6, 14], [-1.5, 2.8, 0], 38);
      set(B, [5, 10, 52], [4, 13, -2], 36);
      const reveal = easeInOut(range(p0, 0.05, 1));
      blend(pose, A, B, reveal);
      if (story.cur >= S.BEAM) {
        // follow the beam as the crane lifts it out of the logo
        smoothBeam.current.x = damp(smoothBeam.current.x, focus.beam.x, 5, dt);
        smoothBeam.current.y = damp(smoothBeam.current.y, focus.beam.y, 5, dt);
        smoothBeam.current.z = damp(smoothBeam.current.z, focus.beam.z, 5, dt);
        const bm = smoothBeam.current;
        const t = p1;
        const off = V(
          lerp(9, lerp(-6, 9, range(t, 0.55, 1)), range(t, 0, 0.45)),
          lerp(5, lerp(-1, -4, range(t, 0.55, 1)), range(t, 0, 0.45)),
          lerp(34, lerp(30, 44, range(t, 0.55, 1)), range(t, 0, 0.45)),
        );
        set(tmp, [bm.x + off.x, bm.y + off.y + 2, bm.z + off.z], [bm.x * 0.7 + 3, bm.y + 1.5, bm.z], lerp(38, 40, t), 0);
        blend(pose, B, tmp, easeInOut(range(t, 0, 0.16)));
      } else {
        smoothBeam.current.copy(focus.beam);
      }
    } else if (stage === "truck") {
      if (story.cur === S.TRUCK) {
        const p = P[S.TRUCK];
        const tx = truckX(p);
        const e = easeInOut(p);
        set(pose, [tx + lerp(-2, 12, e), lerp(3.0, 2.0, e), lerp(36, 30, e)], [tx + 1, 2.4, 0], lerp(31, 27, e), 0.04);
      } else {
        // portal: orbit to the rear, open doors, dolly inside
        const p = P[S.PORTAL];
        const tx = truckX(1);
        set(A, [tx - 14, 3.2, 20], [tx - 6, 2.2, 0], 34, 0.0);
        set(B, [tx - 30, 2.2, 1.0], [tx - 10, 2.3, 0], 32, 0);
        blend(pose, A, B, easeInOut(range(p, 0, 0.26)));
        const inside = easeInOut(range(p, 0.36, 0.76));
        const x = lerp(tx - 30, tx + 0.5, inside);
        pose.pos.set(lerp(pose.pos.x, x, inside), lerp(pose.pos.y, 2.25, inside), lerp(pose.pos.z, 0, inside));
        pose.look.set(lerp(pose.look.x, tx + 12, inside), lerp(pose.look.y, 2.3, inside), 0);
        pose.fov = lerp(pose.fov, 62, inside);
        // portal camera should not be pulled back by the aspect factor once inside
        pull = lerp(k, 1, inside);
      }
    } else if (stage === "loader") {
      const p = P[S.LOADER];
      const Lx = lerp(-4, 6.5, p);
      const w = (a: number, b: number) => easeInOut(range(p, a, b));
      set(A, [Lx - 18, 3.4, 23], [Lx + 1, 1.8, 0], 36);
      set(B, [Lx + 11, 3.0, 16], [Lx + 2, 1.9, 0.4], 32);
      const C = set(mk(), [Lx + 14, 2.4, 12], [Lx + 3.2, 1.6, 0], 34);
      const D = set(mk(), [Lx - 2, 3.5, 28], [Lx + 1, 7, -5], 42);
      blend(pose, A, B, w(0, 0.32));
      blend(pose, pose, C, w(0.32, 0.64));
      blend(pose, pose, D, w(0.64, 1));
      // slow tracking drift
      pose.pos.x += Math.sin(story.time * 0.2) * 0.3;
    } else if (stage === "building") {
      const b = buildProgress();
      const fin = story.cur >= S.FINAL ? P[S.FINAL] : 0;
      const az0 = (38 * Math.PI) / 180;
      const dist = lerp(96, 128, b);
      const ty = lerp(13, 27, smooth(b));
      buildingPose(A, dist, ty, az0, 0.2);
      if (story.cur >= S.FINAL) {
        const f = easeInOut(fin);
        buildingPose(B, lerp(110, 215, f), lerp(24, 36, f), az0 + f * 0.6, lerp(0.2, 0.3, f));
        blend(pose, A, B, 1);
      } else if (story.cur === S.PORTAL) {
        // exit of the container: slight push-in on the empty plot
        const e = range(P[S.PORTAL], 0.82, 1);
        buildingPose(pose, 86 - e * 0, 12, az0, 0.2);
        pose.pos.multiplyScalar(1);
        pose.fov = 30;
      } else {
        blend(pose, A, A, 0);
        pose.pos.copy(A.pos);
        pose.look.copy(A.look);
        pose.fov = 30;
      }
      // zoom in on the selected floor
      const sel = ui.get().selected;
      if (sel && story.floorFocus > 0) {
        const y = floorBase(sel) + FH * 0.5;
        const lift = 0;
        set(B, [11, y + 1.2 + lift, BD / 2 + 13], [0.5, y + 0.3, 0], 34);
        const f = easeInOut(story.floorFocus);
        const keepAz = pose.pos.clone();
        blend(tmp, pose, B, f);
        pose.pos.copy(tmp.pos);
        pose.look.copy(tmp.look);
        pose.fov = tmp.fov;
        void keepAz;
      }
      if (sel === 0 && story.floorFocus > 0) {
        // returning from a selected floor: handled by floorFocus easing back to 0
      }
    } else {
      // interior of the selected unit
      const t = story.time;
      const px = pointer.x;
      const py = pointer.y;
      set(pose, [0.6 + Math.sin(t * 0.12) * 0.7 + px * 0.35, 1.55 + py * 0.1, 5.6 - (Math.sin(t * 0.08) * 0.5 + 0.5) * 1.2], [0.4 + px * 0.5, 1.3 + py * 0.15, -4], 46, 0);
      pull = 1;
    }

    usePose = pose;
    lookV.copy(usePose.look).multiplyScalar(1);
    const camPos = cam.position;
    camPos.copy(usePose.pos);
    if (pull !== 1) camPos.sub(usePose.look).multiplyScalar(pull).add(usePose.look);
    camPos.add(V(o[0], o[1], o[2]));
    lookV.add(V(o[0], o[1], o[2]));
    cam.lookAt(lookV);
    if (cam.fov !== usePose.fov) {
      cam.fov = usePose.fov;
      cam.updateProjectionMatrix();
    }
    const key = `${size.width}x${size.height}`;
    if (Math.abs(usePose.shift - lastShift.current) > 1e-4 || key !== lastSize.current) {
      lastShift.current = usePose.shift;
      lastSize.current = key;
      if (usePose.shift > 0.0001) cam.setViewOffset(size.width, size.height, 0, usePose.shift * size.height, size.width, size.height);
      else cam.clearViewOffset();
      cam.updateProjectionMatrix();
    }
  });
  return null;
}
