"use client";
import * as THREE from "three";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import TowerCrane, { Slings, newRig } from "./Crane";
import { boxAt, merge, placeBetween, useGeo } from "./helpers";
import { mats } from "./materials";
import { focus, tilePlaneUV, tileBoxUV } from "./shared";
import { story } from "@/lib/store";
import { easeInOut, lerp, range } from "@/lib/math";

const WR = 0.95; // wheel radius

/** Wheel-loader tyre with chevron lugs. Axis = Z */
let tyre: { tire: THREE.BufferGeometry; lugs: THREE.BufferGeometry; rim: THREE.BufferGeometry } | null = null;
function getTyre() {
  if (tyre) return tyre;
  const R = WR;
  const prof = [[0.52, -0.42], [0.7, -0.44], [R - 0.1, -0.38], [R - 0.02, -0.25], [R, -0.14], [R, 0.14], [R - 0.02, 0.25], [R - 0.1, 0.38], [0.7, 0.44], [0.52, 0.42]].map(([x, y]) => new THREE.Vector2(x, y));
  const tire = new THREE.LatheGeometry(prof, 48);
  tire.rotateX(Math.PI / 2);
  const lugs: THREE.BufferGeometry[] = [];
  const N = 22;
  for (let i = 0; i < N; i++) {
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.34, 0.09, 0.2);
      g.rotateX(0.7 * s);
      g.translate(0, R + 0.01, s * 0.16);
      g.rotateZ((i / N) * Math.PI * 2 + (s > 0 ? 0 : Math.PI / N));
      lugs.push(g);
    }
  }
  const rimParts: THREE.BufferGeometry[] = [];
  const disc = new THREE.CylinderGeometry(0.56, 0.56, 0.7, 32);
  disc.rotateX(Math.PI / 2);
  rimParts.push(disc);
  const hub = new THREE.CylinderGeometry(0.26, 0.26, 0.86, 18);
  hub.rotateX(Math.PI / 2);
  rimParts.push(hub);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const n = new THREE.CylinderGeometry(0.045, 0.045, 0.9, 6);
    n.rotateX(Math.PI / 2);
    n.translate(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0);
    rimParts.push(n);
  }
  tyre = { tire, lugs: merge(lugs), rim: merge(rimParts) };
  return tyre;
}

const rot2 = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

const BOOM_PIVOT = new THREE.Vector2(1.15, 2.15); // in front-frame space
const BOOM_VEC = new THREE.Vector2(2.9, -1.6); // pivot -> bucket hinge

function bucketGeo() {
  const pts = [[-0.3, -0.4], [1.3, -0.55], [1.38, -0.47], [0.55, 0.1], [0.5, 0.88], [0.1, 0.98], [-0.3, 0.45]];
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.9, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
  g.translate(0, 0, -1.45);
  const teeth: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const t = new THREE.BoxGeometry(0.3, 0.12, 0.2);
    t.translate(1.45, -0.52, -1.2 + i * 0.4);
    teeth.push(t);
  }
  return { bucket: g, teeth: merge(teeth) };
}

export default function LoaderStage() {
  const m = mats();
  const root = useRef<THREE.Group>(null);
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  const front = useRef<THREE.Group>(null);
  const boom = useRef<THREE.Group>(null);
  const bucket = useRef<THREE.Group>(null);
  const hyd = useRef<(THREE.Mesh | null)[]>([]);
  const craneRig = useRef(newRig({ trolleyX: 15, cable: 10, swing: 1 })).current;
  const hook = useRef<THREE.Group>(null);

  const t = getTyre();
  const bk = useGeo(() => bucketGeo().bucket);
  const teeth = useGeo(() => bucketGeo().teeth);
  const ground = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(400, 400), 400, 400, 8));
  const box = useGeo(() => tileBoxUV(new THREE.BoxGeometry(1, 1, 1), 1, 1, 1, 1));
  const bundle = useGeo(() => {
    const L: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Shape(
        [[0, 0], [0.5, 0], [0.5, 0.12], [0.31, 0.12], [0.31, 0.58], [0.5, 0.58], [0.5, 0.7], [0, 0.7], [0, 0.58], [0.19, 0.58], [0.19, 0.12], [0, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)),
      );
      const g = new THREE.ExtrudeGeometry(s, { depth: 5.5, bevelEnabled: false });
      g.translate(-0.25 + (i - 1) * 0.62, 0, -2.75);
      L.push(g);
    }
    return merge(L);
  });

  const containers = useMemo(
    () =>
      Array.from({ length: 16 }).map((_, i) => {
        const col = i % 8;
        const lvl = Math.floor(i / 8) + (col % 3 === 0 ? 1 : 0);
        return { x: -40 + col * 7.4, y: 1.3 + lvl * 2.6, z: -26 - (col % 2) * 6, c: ["#1c1c1c", "#2a2a2a", "#FF6A00", "#6a6a68", "#e6e2d8"][(i * 3) % 5] };
      }),
    [],
  );

  const mesh = (i: number) => (el: THREE.Mesh | null) => {
    hyd.current[i] = el;
  };

  useFrame(() => {
    const p = story.p[3];
    const dist = lerp(-4, 6.5, p);
    const lift = easeInOut(range(p, 0.25, 0.62)) - 0.35 * easeInOut(range(p, 0.82, 1));
    const curl = lerp(0.42, -0.5, easeInOut(range(p, 0.55, 0.75))) + 0.0;
    const steer = Math.sin(p * Math.PI * 2) * 0.1;
    if (root.current) root.current.position.x = dist;
    focus.loader.set(dist + (root.current?.parent?.position.x ?? 0), 1.6, 0);
    wheelRefs.current.forEach((w) => w && (w.rotation.z = -dist / WR));
    if (front.current) front.current.rotation.y = steer;
    const phi = lift * 0.78 - 0.05;
    if (boom.current) {
      boom.current.position.set(BOOM_PIVOT.x, BOOM_PIVOT.y, 0);
      boom.current.rotation.z = phi;
    }
    const bAngle = -phi + curl;
    if (bucket.current) {
      bucket.current.position.set(BOOM_VEC.x, BOOM_VEC.y, 0);
      bucket.current.rotation.z = bAngle;
    }
    // hydraulics (front-frame space)
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const [hx, hy] = rot2(BOOM_VEC.x, BOOM_VEC.y, phi);
    const hinge = V(BOOM_PIVOT.x + hx, BOOM_PIVOT.y + hy, 0);
    [1, -1].forEach((s, k) => {
      const z = 0.95 * s;
      const A = V(0.6, 1.25, z);
      const [bx, by] = rot2(1.2, -0.45, phi);
      const B = V(BOOM_PIVOT.x + bx, BOOM_PIVOT.y + by, z);
      const dir = B.clone().sub(A).normalize();
      const mid = A.clone().add(dir.clone().multiplyScalar(1.15));
      const body = hyd.current[k * 2];
      const rod = hyd.current[k * 2 + 1];
      if (body) placeBetween(body, A, mid);
      if (rod) placeBetween(rod, mid.clone().sub(dir.clone().multiplyScalar(0.15)), B);
    });
    // tilt cylinder
    {
      const [ax, ay] = rot2(0.9, 0.05, phi);
      const A = V(BOOM_PIVOT.x + ax, BOOM_PIVOT.y + ay, 0);
      const [lx, ly] = rot2(-0.12, 0.75, bAngle);
      const B = V(hinge.x + lx, hinge.y + ly, 0);
      const dir = B.clone().sub(A).normalize();
      const mid = A.clone().add(dir.clone().multiplyScalar(0.9));
      const body = hyd.current[4];
      const rod = hyd.current[5];
      if (body) placeBetween(body, A, mid);
      if (rod) placeBetween(rod, mid.clone().sub(dir.clone().multiplyScalar(0.1)), B);
    }
    // crane + hanging load
    craneRig.cable = lerp(11, 8.2, easeInOut(range(p, 0.3, 0.9)));
    craneRig.trolleyX = lerp(18, 16, p);
    craneRig.slew = Math.sin(p * 2.2) * 0.04;
  });

  const wheel = (x: number, z: number, i: number) => (
    <group key={i} position={[x, WR, z]}>
      <group ref={(g) => { wheelRefs.current[i] = g; }}>
        <mesh geometry={t.tire} material={m.rubber} castShadow />
        <mesh geometry={t.lugs} material={m.rubber} castShadow />
        <mesh geometry={t.rim} material={m.orange} castShadow />
      </group>
    </group>
  );

  return (
    <group>
      <mesh geometry={ground} material={m.concreteDark} rotation-x={-Math.PI / 2} receiveShadow />
      {containers.map((c, i) => (
        <mesh key={i} geometry={box} position={[c.x, c.y, c.z]} scale={[6, 2.5, 2.4]} castShadow receiveShadow>
          <meshStandardMaterial color={c.c} roughness={0.55} metalness={0.4} />
        </mesh>
      ))}
      {/* gravel piles */}
      {[[-10, 6, -8], [12, 5, -12], [-22, 4, -14]].map(([x, r, z], i) => (
        <mesh key={i} position={[x, r * 0.45, z]} castShadow receiveShadow material={m.concreteDark}>
          <coneGeometry args={[r, r * 0.9, 9]} />
        </mesh>
      ))}

      {/* background tower crane with hook + beam bundle */}
      <TowerCrane rig={craneRig} height={24} jibLen={30} counterLen={9} rotationY={Math.PI} position={[-15, 0, -9]} hookRef={hook}>
        <Slings from={new THREE.Vector3(0, -1.25, 0)} to={[new THREE.Vector3(0, -3.6, 2.3), new THREE.Vector3(0, -3.6, -2.3)]} />
        <mesh geometry={bundle} material={m.steel} position={[0, -4.3, 0]} castShadow />
      </TowerCrane>

      {/* wheel loader */}
      <group ref={root}>
        {/* rear frame */}
        <mesh position={[-1.6, 1.45, 0]} castShadow receiveShadow material={m.orange}>
          <boxGeometry args={[3.3, 1.0, 1.9]} />
        </mesh>
        <mesh position={[-2.2, 2.2, 0]} castShadow material={m.orange}>
          <boxGeometry args={[2.0, 0.6, 1.7]} />
        </mesh>
        <mesh position={[-3.4, 1.55, 0]} castShadow material={m.black}>
          <boxGeometry args={[0.5, 1.3, 1.9]} />
        </mesh>
        <mesh position={[-2.6, 2.95, 0.6]} castShadow material={m.black}>
          <cylinderGeometry args={[0.1, 0.1, 1.0, 10]} />
        </mesh>
        <mesh position={[-2.6, 0.95, 0]} material={m.blackMatte}>
          <boxGeometry args={[3.2, 0.3, 1.2]} />
        </mesh>
        {/* cab */}
        <group position={[-0.75, 0, 0]}>
          <mesh position={[0, 2.95, 0]} material={m.glassCab}>
            <boxGeometry args={[1.5, 1.55, 1.55]} />
          </mesh>
          {[[-0.75, -0.78], [0.75, -0.78], [-0.75, 0.78], [0.75, 0.78]].map(([x, z], i) => (
            <mesh key={i} position={[x, 2.95, z]} material={m.black} castShadow>
              <boxGeometry args={[0.1, 1.6, 0.1]} />
            </mesh>
          ))}
          <mesh position={[0, 3.78, 0]} material={m.black} castShadow>
            <boxGeometry args={[1.8, 0.12, 1.85]} />
          </mesh>
          <mesh position={[0, 2.2, 0]} material={m.orange} castShadow>
            <boxGeometry args={[1.7, 0.1, 1.8]} />
          </mesh>
          {/* seat + wheel */}
          <mesh position={[-0.1, 2.5, 0]} material={m.fabric}>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
          </mesh>
          {/* work lights */}
          <mesh position={[0.75, 3.85, 0.5]} material={m.headlight}>
            <boxGeometry args={[0.12, 0.1, 0.3]} />
          </mesh>
          <mesh position={[0.75, 3.85, -0.5]} material={m.headlight}>
            <boxGeometry args={[0.12, 0.1, 0.3]} />
          </mesh>
        </group>
        {wheel(-1.9, 1.2, 0)}
        {wheel(-1.9, -1.2, 1)}

        {/* front frame articulates about the hinge at x = 0.2 */}
        <group position={[0.2, 0, 0]}>
          <group ref={front}>
            <group position={[-0.2, 0, 0]}>
              <mesh position={[1.2, 1.45, 0]} castShadow receiveShadow material={m.black}>
                <boxGeometry args={[2.6, 0.75, 1.5]} />
              </mesh>
              <mesh position={[0.4, 1.75, 0]} castShadow material={m.orange}>
                <boxGeometry args={[1.2, 0.5, 1.7]} />
              </mesh>
              <mesh position={[1.7, WR, 0]} material={m.steelDark} castShadow>
                <boxGeometry args={[0.3, 0.3, 2.4]} />
              </mesh>
              {/* wheels live in the root group but front pair follows the frame */}
              <group position={[1.7 - 0.2 - 0.2 + 0.2, 0, 0]} />
              {[1, -1].map((s, i) => (
                <group key={s} position={[1.7, WR, 1.2 * s]}>
                  <group ref={(g) => { wheelRefs.current[2 + i] = g; }}>
                    <mesh geometry={t.tire} material={m.rubber} castShadow />
                    <mesh geometry={t.lugs} material={m.rubber} castShadow />
                    <mesh geometry={t.rim} material={m.orange} castShadow />
                  </group>
                </group>
              ))}
              {/* boom */}
              <group ref={boom}>
                {[1, -1].map((s) => (
                  <group key={s} position={[0, 0, 0.95 * s]}>
                    <mesh position={[1.45, -0.8, 0]} rotation-z={Math.atan2(-1.6, 2.9)} castShadow material={m.orange}>
                      <boxGeometry args={[3.4, 0.42, 0.24]} />
                    </mesh>
                    <mesh position={[0.1, 0.05, 0]} castShadow material={m.black}>
                      <cylinderGeometry args={[0.2, 0.2, 0.3, 14]} />
                    </mesh>
                  </group>
                ))}
                <mesh position={[1.2, -0.45, 0]} castShadow material={m.orange}>
                  <boxGeometry args={[0.3, 0.3, 1.9]} />
                </mesh>
                <group ref={bucket}>
                  <mesh geometry={bk} material={m.steelDark} castShadow receiveShadow />
                  <mesh geometry={teeth} material={m.black} castShadow />
                  <mesh position={[0, 0, 0]} rotation-x={Math.PI / 2} material={m.black}>
                    <cylinderGeometry args={[0.15, 0.15, 2.2, 12]} />
                  </mesh>
                </group>
              </group>
              {/* hydraulics */}
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <mesh key={i} ref={mesh(i)} castShadow material={i % 2 === 0 ? m.steelDark : m.chrome}>
                  <cylinderGeometry args={[i % 2 === 0 ? 0.13 : 0.075, i % 2 === 0 ? 0.13 : 0.075, 1, 12]} />
                </mesh>
              ))}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
void boxAt;
