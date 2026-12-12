import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useEffect, useMemo } from "react";

const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);

/** Box strut between two points (cross-section w x h). */
export function strutGeo(a: THREE.Vector3, b: THREE.Vector3, w: number, h = w) {
  const len = a.distanceTo(b);
  const g = new THREE.BoxGeometry(w, h, len);
  const dir = b.clone().sub(a).normalize();
  const m = new THREE.Matrix4();
  m.lookAt(a, b, Math.abs(dir.y) > 0.99 ? X : UP);
  m.setPosition(a.clone().add(b).multiplyScalar(0.5));
  g.applyMatrix4(m);
  return g;
}

export function merge(list: THREE.BufferGeometry[]) {
  const nonIndexed = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = mergeGeometries(nonIndexed, false);
  list.forEach((g) => g.dispose());
  if (!out) throw new Error("merge failed");
  return out;
}

export function boxAt(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** Place a unit-height (y) cylinder/box mesh between two points. */
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();
export function placeBetween(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  _d.copy(b).sub(a);
  const len = _d.length();
  m.position.copy(a).add(b).multiplyScalar(0.5);
  if (len > 1e-6) {
    _q.setFromUnitVectors(UP, _d.divideScalar(len));
    m.quaternion.copy(_q);
  }
  m.scale.set(1, len, 1);
}

/** Memoised geometry that is disposed when the component unmounts. */
export function useGeo<T extends THREE.BufferGeometry>(factory: () => T, deps: unknown[] = []) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = useMemo(factory, deps);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

/** Lattice (truss) mast: 4 corner chords, rings and alternating face diagonals. */
export function latticeMast(size: number, height: number, sections: number, t: number) {
  const s = size / 2;
  const list: THREE.BufferGeometry[] = [];
  const corners = [
    [-s, -s],
    [s, -s],
    [s, s],
    [-s, s],
  ];
  corners.forEach(([x, z]) =>
    list.push(strutGeo(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, height, z), t * 1.5)),
  );
  const h = height / sections;
  for (let k = 0; k <= sections; k++) {
    const y = k * h;
    for (let c = 0; c < 4; c++) {
      const a = corners[c];
      const b = corners[(c + 1) % 4];
      list.push(strutGeo(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3(b[0], y, b[1]), t));
    }
    if (k < sections) {
      for (let c = 0; c < 4; c++) {
        const a = corners[c];
        const b = corners[(c + 1) % 4];
        const flip = (k + c) % 2 === 0;
        list.push(
          strutGeo(
            new THREE.Vector3(flip ? a[0] : b[0], y, flip ? a[1] : b[1]),
            new THREE.Vector3(flip ? b[0] : a[0], y + h, flip ? b[1] : a[1]),
            t * 0.8,
          ),
        );
      }
    }
  }
  return merge(list);
}

/** Triangular truss along -X from x=x0 (counter) to x=x1 (tip). Cross-section height hh, half width ww. */
export function jibTruss(x0: number, x1: number, hh: number, ww: number, bay: number, t: number) {
  const list: THREE.BufferGeometry[] = [];
  const dir = Math.sign(x1 - x0);
  const n = Math.max(1, Math.round(Math.abs(x1 - x0) / bay));
  const step = (x1 - x0) / n;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < n; i++) {
    const xa = x0 + i * step;
    const xb = xa + step;
    const xm = (xa + xb) / 2;
    list.push(strutGeo(V(xa, hh, 0), V(xb, hh, 0), t * 1.2));
    list.push(strutGeo(V(xa, 0, ww), V(xb, 0, ww), t * 1.2));
    list.push(strutGeo(V(xa, 0, -ww), V(xb, 0, -ww), t * 1.2));
    list.push(strutGeo(V(xa, 0, -ww), V(xa, 0, ww), t));
    list.push(strutGeo(V(xa, 0, ww), V(xm, hh, 0), t * 0.8));
    list.push(strutGeo(V(xm, hh, 0), V(xb, 0, ww), t * 0.8));
    list.push(strutGeo(V(xa, 0, -ww), V(xm, hh, 0), t * 0.8));
    list.push(strutGeo(V(xm, hh, 0), V(xb, 0, -ww), t * 0.8));
  }
  void dir;
  return merge(list);
}
