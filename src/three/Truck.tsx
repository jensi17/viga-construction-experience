"use client";
import * as THREE from "three";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { boxAt, merge } from "./helpers";
import { mats } from "./materials";
import { cssFont, truckDecalTexture } from "./textures";
import { story } from "@/lib/store";

export interface TruckRig {
  /** distance travelled along +X in world units */
  dist: number;
  /** rear door opening 0..1 (1 = 110 degrees) */
  door: number;
}
export const newTruckRig = (): TruckRig => ({ dist: 0, door: 0 });
export const WHEEL_R = 0.52;
export const DOOR_MAX = (110 * Math.PI) / 180;

/* ---------- shared wheel geometry (module cache, tiny) ---------- */
let wheelGeo: { tire: THREE.BufferGeometry; tread: THREE.BufferGeometry; rim: THREE.BufferGeometry } | null = null;
function getWheelGeo() {
  if (wheelGeo) return wheelGeo;
  const R = WHEEL_R;
  const prof = [
    [0.3, -0.15], [0.4, -0.16], [R - 0.07, -0.14], [R - 0.015, -0.1], [R, -0.06],
    [R, 0.06], [R - 0.015, 0.1], [R - 0.07, 0.14], [0.4, 0.16], [0.3, 0.15],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const tire = new THREE.LatheGeometry(prof, 40);
  tire.rotateX(Math.PI / 2);
  // tread blocks: visible rotation cue
  const treads: THREE.BufferGeometry[] = [];
  const N = 28;
  for (let i = 0; i < N; i++) {
    const g = new THREE.BoxGeometry(0.26, 0.035, 0.08);
    g.translate(0, R + 0.005, 0);
    g.rotateZ((i / N) * Math.PI * 2);
    treads.push(g);
  }
  const tread = merge(treads);
  const rims: THREE.BufferGeometry[] = [];
  const disc = new THREE.CylinderGeometry(0.31, 0.31, 0.28, 32);
  disc.rotateX(Math.PI / 2);
  rims.push(disc);
  const hub = new THREE.CylinderGeometry(0.13, 0.13, 0.33, 20);
  hub.rotateX(Math.PI / 2);
  rims.push(hub);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const n = new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6);
    n.rotateX(Math.PI / 2);
    n.translate(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0);
    rims.push(n);
  }
  // spoke slots (dark cut-outs are painted by the black rim material below)
  const rim = merge(rims);
  wheelGeo = { tire, tread, rim };
  return wheelGeo;
}

function Wheel({ x, z, setRef }: { x: number; z: number; setRef: (g: THREE.Group | null) => void }) {
  const m = mats();
  const w = getWheelGeo();
  return (
    <group position={[x, WHEEL_R, z]}>
      <group ref={setRef}>
        <mesh geometry={w.tire} material={m.rubber} castShadow />
        <mesh geometry={w.tread} material={m.blackMatte} castShadow />
        <mesh geometry={w.rim} material={m.steel} castShadow />
      </group>
    </group>
  );
}

const profileGeo = (pts: number[][], depth: number) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
};

interface Props {
  rig: TruckRig;
  position?: [number, number, number];
}

export default function Truck({ rig, position }: Props) {
  const m = mats();
  const wheels = useRef<(THREE.Group | null)[]>([]);
  const body = useRef<THREE.Group>(null);
  const cab = useRef<THREE.Group>(null);
  const doorL = useRef<THREE.Group>(null);
  const doorR = useRef<THREE.Group>(null);

  const decal = useMemo(() => truckDecalTexture(cssFont("--f-display", "Impact, sans-serif")), []);
  useEffect(() => {
    // redraw once webfonts are definitely ready so the wordmark uses the display font
    let live = true;
    document.fonts?.ready.then(() => {
      if (!live) return;
      const t = truckDecalTexture(cssFont("--f-display", "Impact, sans-serif"));
      decal.image = t.image;
      decal.needsUpdate = true;
      t.dispose();
    });
    return () => {
      live = false;
      decal.dispose();
    };
  }, [decal]);

  const geos = useMemo(() => {
    const cabG = profileGeo([[4.3, 1.35], [4.3, 3.9], [7.3, 3.9], [7.9, 3.35], [8.15, 2.55], [8.15, 1.35]], 2.4);
    const hoodG = profileGeo([[8.1, 1.4], [8.1, 2.6], [9.8, 2.4], [9.95, 2.2], [9.95, 1.5], [9.8, 1.4]], 1.75);
    const ribs: THREE.BufferGeometry[] = [];
    for (let x = -9.7; x < 3.4; x += 0.55) {
      ribs.push(boxAt(0.1, 2.5, 0.05, x, 2.6, 1.31));
      ribs.push(boxAt(0.1, 2.5, 0.05, x, 2.6, -1.31));
    }
    const ribG = merge(ribs);
    const rails = merge([
      boxAt(13.6, 0.12, 0.06, -3.2, 1.31, 1.33),
      boxAt(13.6, 0.12, 0.06, -3.2, 1.31, -1.33),
      boxAt(13.6, 0.1, 0.06, -3.2, 3.9, 1.33),
      boxAt(13.6, 0.1, 0.06, -3.2, 3.9, -1.33),
    ]);
    const slats: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) slats.push(boxAt(0.06, 0.05, 1.25, 9.98, 1.62 + i * 0.075, 0));
    const grille = merge(slats);
    return { cabG, hoodG, ribG, rails, grille };
  }, []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  const setW = (i: number) => (g: THREE.Group | null) => {
    wheels.current[i] = g;
  };

  // wheel layout [x, z]
  const layout = useMemo(() => {
    const L: [number, number][] = [];
    [1, -1].forEach((s) => L.push([8.6, 1.02 * s]));
    [2.0, 3.3].forEach((x) => [1, -1].forEach((s) => [0.82, 1.16].forEach((d) => L.push([x, d * s]))));
    [-7.3, -8.6].forEach((x) => [1, -1].forEach((s) => [0.82, 1.16].forEach((d) => L.push([x, d * s]))));
    return L;
  }, []);

  useFrame(() => {
    const d = rig.dist;
    const rot = -d / WHEEL_R; // rotation = distanceTravelled / wheelRadius
    wheels.current.forEach((w) => w && (w.rotation.z = rot));
    if (body.current) {
      // subtle suspension: road texture bob + tiny pitch, wheels stay planted
      const moving = story.time * 0 + d;
      body.current.position.y = Math.sin(moving * 2.3) * 0.008 + Math.sin(moving * 5.1) * 0.003;
      body.current.rotation.z = Math.sin(moving * 1.1 + 0.6) * 0.0016;
    }
    if (cab.current) cab.current.position.y = Math.sin(d * 2.3 - 0.5) * 0.006;
    const a = rig.door * DOOR_MAX;
    if (doorL.current) doorL.current.rotation.y = a;
    if (doorR.current) doorR.current.rotation.y = -a;
  });

  return (
    <group position={position}>
      {layout.map(([x, z], i) => (
        <Wheel key={i} x={x} z={z} setRef={setW(i)} />
      ))}
      {/* axles */}
      {[8.6, 2.0, 3.3, -7.3, -8.6].map((x) => (
        <mesh key={x} position={[x, WHEEL_R, 0]} material={m.steelDark} castShadow>
          <boxGeometry args={[0.16, 0.16, 2.2]} />
        </mesh>
      ))}

      <group ref={body}>
        {/* chassis rails */}
        {[0.5, -0.5].map((z) => (
          <mesh key={z} position={[5.2, 1.0, z]} material={m.blackMatte} castShadow>
            <boxGeometry args={[9.4, 0.3, 0.14]} />
          </mesh>
        ))}
        {[1.2, 4.5, 8.2].map((x) => (
          <mesh key={x} position={[x, 0.95, 0]} material={m.blackMatte}>
            <boxGeometry args={[0.14, 0.14, 1.1]} />
          </mesh>
        ))}
        {/* fifth wheel */}
        <mesh position={[2.7, 1.25, 0]} material={m.steelDark} castShadow>
          <cylinderGeometry args={[0.62, 0.62, 0.12, 24]} />
        </mesh>

        {/* trailer undercarriage */}
        {[0.55, -0.55].map((z) => (
          <mesh key={z} position={[-3.2, 1.05, z]} material={m.blackMatte} castShadow>
            <boxGeometry args={[13.6, 0.3, 0.12]} />
          </mesh>
        ))}
        <mesh position={[-3.2, 1.28, 0]} material={m.black} castShadow receiveShadow>
          <boxGeometry args={[13.6, 0.1, 2.58]} />
        </mesh>
        <mesh position={[-3.2, 1.34, 0]} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[13.4, 2.4]} />
          <meshStandardMaterial color="#6e5a42" roughness={0.85} />
        </mesh>
        {/* trailer shell: sides, roof, front wall (hollow, open rear) */}
        {[1, -1].map((s) => (
          <mesh key={s} position={[-3.2, 2.62, 1.28 * s]} material={m.black} castShadow receiveShadow>
            <boxGeometry args={[13.6, 2.62, 0.06]} />
          </mesh>
        ))}
        <mesh position={[-3.2, 3.93, 0]} material={m.black} castShadow>
          <boxGeometry args={[13.6, 0.08, 2.62]} />
        </mesh>
        <mesh position={[3.56, 2.62, 0]} material={m.black} castShadow>
          <boxGeometry args={[0.08, 2.62, 2.5]} />
        </mesh>
        <mesh geometry={geos.ribG} material={m.blackMatte} castShadow />
        <mesh geometry={geos.rails} material={m.steel} castShadow />
        {/* brand decals, both sides */}
        {[1, -1].map((s) => (
          <mesh key={s} position={[-3.1, 2.6, 1.318 * s]} rotation-y={s === 1 ? 0 : Math.PI}>
            <planeGeometry args={[9.6, 2.4]} />
            <meshBasicMaterial map={decal} transparent toneMapped={false} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
          </mesh>
        ))}
        {/* rear bumper + lights */}
        <mesh position={[-10.05, 0.95, 0]} material={m.steel} castShadow>
          <boxGeometry args={[0.16, 0.2, 2.5]} />
        </mesh>
        {[1.1, -1.1].map((z) => (
          <mesh key={z} position={[-10.03, 1.35, z]}>
            <boxGeometry args={[0.06, 0.16, 0.3]} />
            <meshStandardMaterial color="#ff2a1a" emissive="#ff2a1a" emissiveIntensity={1.6} />
          </mesh>
        ))}
        {/* rear doors, hinged at the corners — open to 110 degrees */}
        <group ref={doorL} position={[-10.0, 2.62, 1.3]}>
          <mesh position={[-0.04, 0, -0.65]} material={m.black} castShadow>
            <boxGeometry args={[0.08, 2.62, 1.3]} />
          </mesh>
          <mesh position={[-0.1, 0, -0.65]} material={m.steel}>
            <boxGeometry args={[0.03, 2.4, 0.05]} />
          </mesh>
          <mesh position={[-0.1, 0, -1.1]} material={m.steel}>
            <boxGeometry args={[0.03, 2.4, 0.05]} />
          </mesh>
        </group>
        <group ref={doorR} position={[-10.0, 2.62, -1.3]}>
          <mesh position={[-0.04, 0, 0.65]} material={m.black} castShadow>
            <boxGeometry args={[0.08, 2.62, 1.3]} />
          </mesh>
          <mesh position={[-0.1, 0, 0.65]} material={m.steel}>
            <boxGeometry args={[0.03, 2.4, 0.05]} />
          </mesh>
          <mesh position={[-0.1, 0, 1.1]} material={m.steel}>
            <boxGeometry args={[0.03, 2.4, 0.05]} />
          </mesh>
        </group>

        {/* tractor */}
        <group ref={cab}>
          <mesh geometry={geos.cabG} material={m.black} castShadow receiveShadow />
          <mesh geometry={geos.hoodG} material={m.black} castShadow receiveShadow />
          <mesh geometry={geos.grille} material={m.chrome} />
          {/* windscreen & side glass */}
          <mesh position={[7.63, 3.6, 0]} rotation-z={-0.744} material={m.glassCab}>
            <boxGeometry args={[0.66, 0.03, 2.25]} />
          </mesh>
          {[1, -1].map((s) => (
            <group key={s}>
              <mesh position={[7.05, 3.2, 1.215 * s]} material={m.glassCab}>
                <boxGeometry args={[1.35, 0.8, 0.03]} />
              </mesh>
              <mesh position={[5.2, 3.2, 1.215 * s]} material={m.glassCab}>
                <boxGeometry args={[0.9, 0.55, 0.03]} />
              </mesh>
              {/* orange I on the doors */}
              <group position={[6.5, 2.1, 1.22 * s]}>
                <mesh material={m.orange}>
                  <boxGeometry args={[0.34, 0.08, 0.01]} />
                </mesh>
                <mesh position={[0, -0.36, 0]} material={m.orange}>
                  <boxGeometry args={[0.34, 0.08, 0.01]} />
                </mesh>
                <mesh position={[0, -0.18, 0]} material={m.orange}>
                  <boxGeometry args={[0.1, 0.36, 0.01]} />
                </mesh>
              </group>
              {/* mirrors */}
              <mesh position={[7.7, 3.0, 1.55 * s]} material={m.black} castShadow>
                <boxGeometry args={[0.12, 0.6, 0.1]} />
              </mesh>
              <mesh position={[7.7, 3.2, 1.38 * s]} material={m.chrome}>
                <boxGeometry args={[0.05, 0.05, 0.34]} />
              </mesh>
              {/* stacks */}
              <mesh position={[4.12, 2.9, 1.1 * s]} material={m.chrome} castShadow>
                <cylinderGeometry args={[0.1, 0.1, 3.4, 12]} />
              </mesh>
              {/* fuel tank */}
              <mesh position={[5.9, 0.98, 1.18 * s]} rotation-z={Math.PI / 2} material={m.steel} castShadow>
                <cylinderGeometry args={[0.4, 0.4, 1.9, 20]} />
              </mesh>
              {/* headlights */}
              <mesh position={[9.97, 2.02, 0.68 * s]} material={m.headlight}>
                <boxGeometry args={[0.06, 0.22, 0.34]} />
              </mesh>
              {/* front fenders */}
              <mesh position={[8.6, WHEEL_R, 1.02 * s]} rotation-x={Math.PI / 2} material={m.black} castShadow>
                <cylinderGeometry args={[0.66, 0.66, 0.56, 20, 1, true, Math.PI / 2, Math.PI]} />
              </mesh>
            </group>
          ))}
          {/* roof marker lights */}
          {[-0.9, -0.45, 0, 0.45, 0.9].map((z) => (
            <mesh key={z} position={[7.2, 3.95, z]} material={m.orangeEmissive}>
              <boxGeometry args={[0.1, 0.07, 0.16]} />
            </mesh>
          ))}
          {/* bumper */}
          <mesh position={[10.05, 1.1, 0]} material={m.chrome} castShadow>
            <boxGeometry args={[0.22, 0.28, 2.3]} />
          </mesh>
          {/* sun visor */}
          <mesh position={[7.55, 3.95, 0]} rotation-z={-0.744} material={m.black}>
            <boxGeometry args={[0.35, 0.05, 2.3]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
