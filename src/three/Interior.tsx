"use client";
import * as THREE from "three";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshReflectorMaterial } from "@react-three/drei";
import { boxAt, merge, useGeo } from "./helpers";
import { mats } from "./materials";
import { tileBoxUV, tilePlaneUV } from "./shared";
import { windowTextures } from "./textures";
import { story } from "@/lib/store";

const W = 18;
const D = 12;
const H = 3.4;
const ZF = -7; // glass facade plane

function Person() {
  const m = mats();
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const tablet = useRef<THREE.Group>(null);
  const screen = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    const t = story.time;
    if (root.current) {
      root.current.position.y = Math.sin(t * 1.4) * 0.004;
      root.current.rotation.y = 0.85 + Math.sin(t * 0.25) * 0.12;
    }
    if (head.current) {
      head.current.rotation.y = Math.sin(t * 0.55) * 0.55;
      head.current.rotation.x = 0.1 + Math.sin(t * 0.9) * 0.05;
    }
    if (tablet.current) tablet.current.rotation.x = -0.35 + Math.sin(t * 0.8) * 0.03;
    if (screen.current) screen.current.emissiveIntensity = 0.9 + Math.sin(t * 2.1) * 0.05;
  });

  const limb = (len: number, r: number, mat: THREE.Material) => (
    <mesh material={mat} castShadow position={[0, -len / 2, 0]}>
      <capsuleGeometry args={[r, len - r * 2, 4, 10]} />
    </mesh>
  );

  return (
    <group ref={root} position={[1.6, 0, -1.7]}>
      {/* boots + legs */}
      {[0.1, -0.1].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.07, 0.04]} castShadow material={m.black}>
            <boxGeometry args={[0.12, 0.14, 0.28]} />
          </mesh>
          <group position={[0, 0.9, 0]}>
            <mesh position={[0, -0.4, 0]} castShadow>
              <capsuleGeometry args={[0.075, 0.68, 4, 10]} />
              <meshStandardMaterial color="#2b3440" roughness={0.9} />
            </mesh>
          </group>
        </group>
      ))}
      {/* torso */}
      <mesh position={[0, 1.2, 0]} castShadow>
        <boxGeometry args={[0.4, 0.56, 0.22]} />
        <meshStandardMaterial color="#6b7785" roughness={0.9} />
      </mesh>
      {/* hi-vis vest */}
      <mesh position={[0, 1.22, 0]} castShadow material={m.hiVis}>
        <boxGeometry args={[0.43, 0.5, 0.25]} />
      </mesh>
      {[1.14, 1.3].map((y) => (
        <mesh key={y} position={[0, y, 0]} material={m.reflective}>
          <boxGeometry args={[0.44, 0.045, 0.26]} />
        </mesh>
      ))}
      <mesh position={[0, 1.22, 0]} material={m.reflective}>
        <boxGeometry args={[0.04, 0.5, 0.262]} />
      </mesh>
      {/* arms */}
      <group position={[0.24, 1.43, 0]} rotation={[0.1, 0, -0.12]}>
        {limb(0.5, 0.055, m.hiVis)}
      </group>
      <group position={[-0.24, 1.43, 0.02]} rotation={[-0.9, 0.1, 0.12]}>
        {limb(0.3, 0.055, m.hiVis)}
        <group position={[0, -0.3, 0]} rotation={[-1.2, 0, 0]}>
          {limb(0.28, 0.045, m.skin)}
        </group>
      </group>
      {/* right hand holds tablet */}
      <group position={[0.15, 1.2, 0.34]}>
        <group ref={tablet} rotation={[-0.35, 0, 0]}>
          <mesh castShadow material={m.black}>
            <boxGeometry args={[0.27, 0.19, 0.012]} />
          </mesh>
          <mesh position={[0, 0, 0.0071]}>
            <planeGeometry args={[0.25, 0.17]} />
            <meshStandardMaterial ref={screen} color="#0b1e2b" emissive="#5fb4ff" emissiveIntensity={0.9} />
          </mesh>
        </group>
      </group>
      <group position={[0.18, 1.42, 0.02]} rotation={[-1.05, 0, -0.15]}>
        {limb(0.3, 0.055, m.hiVis)}
        <group position={[0, -0.3, 0]} rotation={[-1.05, 0, 0.1]}>
          {limb(0.28, 0.045, m.skin)}
        </group>
      </group>
      {/* neck + head + helmet */}
      <mesh position={[0, 1.53, 0]} material={m.skin}>
        <cylinderGeometry args={[0.04, 0.045, 0.08, 10]} />
      </mesh>
      <group ref={head} position={[0, 1.65, 0]}>
        <mesh castShadow material={m.skin}>
          <sphereGeometry args={[0.095, 20, 16]} />
        </mesh>
        <mesh position={[0, 0.03, 0]} castShadow material={m.white}>
          <sphereGeometry args={[0.122, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        </mesh>
        <mesh position={[0, 0.045, 0.1]} rotation-x={-0.1} material={m.white}>
          <boxGeometry args={[0.2, 0.012, 0.09]} />
        </mesh>
        <mesh position={[0, 0.12, 0]} material={m.white}>
          <boxGeometry args={[0.02, 0.02, 0.22]} />
        </mesh>
        <mesh position={[0, 0.06, 0.122]} material={m.orange}>
          <boxGeometry args={[0.06, 0.03, 0.004]} />
        </mesh>
      </group>
    </group>
  );
}

function Chair({ x, z, ry }: { x: number; z: number; ry: number }) {
  const m = mats();
  return (
    <group position={[x, 0, z]} rotation-y={ry}>
      <mesh position={[0, 0.46, 0]} castShadow material={m.fabric}>
        <boxGeometry args={[0.46, 0.06, 0.46]} />
      </mesh>
      <mesh position={[0, 0.78, -0.22]} castShadow material={m.fabric}>
        <boxGeometry args={[0.46, 0.5, 0.05]} />
      </mesh>
      {[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([a, b], i) => (
        <mesh key={i} position={[a, 0.22, b]} material={m.steelDark}>
          <cylinderGeometry args={[0.015, 0.015, 0.44, 6]} />
        </mesh>
      ))}
    </group>
  );
}

function Plant({ x, z, s = 1 }: { x: number; z: number; s?: number }) {
  const m = mats();
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.3, 0]} castShadow material={m.white}>
        <cylinderGeometry args={[0.26, 0.2, 0.6, 16]} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.sin(i * 1.7) * 0.18, 0.9 + i * 0.18, Math.cos(i * 1.7) * 0.18]} castShadow material={m.plant}>
          <icosahedronGeometry args={[0.28 - i * 0.02, 1]} />
        </mesh>
      ))}
    </group>
  );
}

export default function InteriorStage() {
  const m = mats();
  const win = useMemo(() => windowTextures(), []);
  useEffect(() => () => { win.map.dispose(); win.emissive.dispose(); }, [win]);
  const wallBack = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(W, H), W, H, 3));
  const wallSide = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(D, H), D, H, 3));
  const ceiling = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(W, D), W, D, 3));
  const mullions = useGeo(() => {
    const L: THREE.BufferGeometry[] = [];
    for (let x = -W / 2; x <= W / 2 + 0.01; x += 1.5) L.push(boxAt(0.07, H, 0.12, x, H / 2, ZF));
    L.push(boxAt(W, 0.12, 0.14, 0, 0.06, ZF));
    L.push(boxAt(W, 0.14, 0.14, 0, H - 0.07, ZF));
    return merge(L);
  });
  const lightStrips = useGeo(() => {
    const L: THREE.BufferGeometry[] = [];
    for (let z = -5; z <= 3; z += 2.6) L.push(boxAt(11, 0.04, 0.22, 0, H - 0.03, z));
    return merge(L);
  });
  const city = useMemo(() => {
    const L: { x: number; y: number; z: number; w: number; h: number; d: number }[] = [];
    let seed = 3;
    const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 34; i++) {
      const layer = i % 3;
      const w = 8 + r() * 12;
      const d = 8 + r() * 10;
      const h = 16 + r() * (layer === 2 ? 70 : 40);
      L.push({ x: -150 + (i / 34) * 300 + r() * 6, y: h / 2 - 20, z: -50 - layer * 45 - r() * 20, w, h, d });
    }
    return L;
  }, []);
  const cityGeos = useMemo(
    () =>
      city.map((c) => {
        const g = new THREE.BoxGeometry(c.w, c.h, c.d);
        const uv = g.attributes.uv as THREE.BufferAttribute;
        const faces: [number, number][] = [[c.d, c.h], [c.d, c.h], [c.w, c.d], [c.w, c.d], [c.w, c.h], [c.w, c.h]];
        for (let f = 0; f < 6; f++)
          for (let i = 0; i < 4; i++) {
            const idx = f * 4 + i;
            uv.setXY(idx, (uv.getX(idx) * faces[f][0]) / 27, (uv.getY(idx) * faces[f][1]) / 54);
          }
        return g;
      }),
    [city],
  );
  useEffect(() => () => cityGeos.forEach((g) => g.dispose()), [cityGeos]);
  const cityMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: win.map, emissiveMap: win.emissive, emissive: "#ffd9a0", emissiveIntensity: 0.25, color: "#9aa3ad", roughness: 0.6, fog: true }),
    [win],
  );
  useEffect(() => () => cityMat.dispose(), [cityMat]);
  const colBox = useGeo(() => tileBoxUV(new THREE.BoxGeometry(0.6, H, 0.6), 0.6, H, 0.6, 3));
  const rugTex = m.fabric;

  return (
    <group>
      {/* floor: polished marble with real reflections */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow position={[0, 0, (ZF + 5.5) / 2]}>
        <planeGeometry args={[W, 5.5 - ZF]} />
        <MeshReflectorMaterial
          map={m.marble.map}
          color="#f1eee8"
          resolution={512}
          blur={[200, 60]}
          mixBlur={1}
          mixStrength={0.55}
          mixContrast={1}
          roughness={0.75}
          metalness={0.1}
          depthScale={0.4}
          minDepthThreshold={0.5}
          maxDepthThreshold={1.5}
          mirror={0}
        />
      </mesh>
      {/* ceiling + walls */}
      <mesh geometry={ceiling} material={m.concrete} rotation-x={Math.PI / 2} position={[0, H, 0.5]} receiveShadow />
      <mesh geometry={lightStrips} material={m.orangeEmissive} visible={false} />
      <mesh geometry={lightStrips}>
        <meshStandardMaterial color="#fff2dc" emissive="#ffcf94" emissiveIntensity={3.2} />
      </mesh>
      <mesh geometry={wallBack} material={m.concreteWall} position={[0, H / 2, 5.5]} rotation-y={Math.PI} receiveShadow />
      <mesh geometry={wallSide} material={m.concreteWall} position={[-W / 2, H / 2, -0.75]} rotation-y={Math.PI / 2} receiveShadow />
      <mesh geometry={wallSide} material={m.concreteWall} position={[W / 2, H / 2, -0.75]} rotation-y={-Math.PI / 2} receiveShadow />
      {/* timber slat feature panel on the right wall */}
      {Array.from({ length: 22 }).map((_, i) => (
        <mesh key={i} position={[W / 2 - 0.08, H / 2, -5.4 + i * 0.28]} castShadow material={m.wood}>
          <boxGeometry args={[0.06, H - 0.4, 0.14]} />
        </mesh>
      ))}

      {/* glass facade + mullions */}
      <mesh position={[0, H / 2, ZF]} material={m.glass}>
        <boxGeometry args={[W, H - 0.2, 0.02]} />
      </mesh>
      <mesh geometry={mullions} material={m.black} castShadow />
      {/* structural columns */}
      {[-6, -2, 2, 6].map((x) => (
        <mesh key={x} geometry={colBox} material={m.concrete} position={[x * 1.35, H / 2, ZF + 0.5]} castShadow receiveShadow />
      ))}
      {[-4.6, 4.6].map((x) => (
        <mesh key={x} geometry={colBox} material={m.concrete} position={[x, H / 2, 1.6]} castShadow receiveShadow />
      ))}

      {/* exterior city */}
      {city.map((c, i) => (
        <mesh key={i} geometry={cityGeos[i]} material={cityMat} position={[c.x, c.y, c.z]} />
      ))}

      {/* lounge */}
      <mesh position={[-4.8, 0.012, -3.4]} rotation-x={-Math.PI / 2} receiveShadow material={rugTex}>
        <planeGeometry args={[5.4, 3.6]} />
      </mesh>
      <group position={[-4.8, 0, -5.2]}>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow material={m.fabricLight}>
          <boxGeometry args={[3.2, 0.5, 1.0]} />
        </mesh>
        <mesh position={[0, 0.72, -0.4]} castShadow material={m.fabricLight}>
          <boxGeometry args={[3.2, 0.5, 0.2]} />
        </mesh>
        {[-1.55, 1.55].map((x) => (
          <mesh key={x} position={[x, 0.5, 0]} castShadow material={m.fabricLight}>
            <boxGeometry args={[0.18, 0.45, 1.0]} />
          </mesh>
        ))}
      </group>
      <mesh position={[-4.8, 0.38, -3.3]} castShadow receiveShadow material={m.marble}>
        <cylinderGeometry args={[0.7, 0.7, 0.05, 32]} />
      </mesh>
      <mesh position={[-4.8, 0.18, -3.3]} material={m.black}>
        <cylinderGeometry args={[0.05, 0.4, 0.36, 12]} />
      </mesh>
      <Chair x={-7.0} z={-3.4} ry={Math.PI / 2} />
      <Chair x={-2.6} z={-3.4} ry={-Math.PI / 2} />
      {/* floor lamp */}
      <mesh position={[-8.2, 0.85, -5.6]} material={m.black}>
        <cylinderGeometry args={[0.02, 0.02, 1.7, 8]} />
      </mesh>
      <mesh position={[-8.2, 1.75, -5.6]}>
        <cylinderGeometry args={[0.26, 0.34, 0.4, 20, 1, true]} />
        <meshStandardMaterial color="#fff0d8" emissive="#ffc880" emissiveIntensity={1.6} side={THREE.DoubleSide} />
      </mesh>

      {/* meeting table */}
      <group position={[5.2, 0, -3.4]}>
        <mesh position={[0, 0.74, 0]} castShadow receiveShadow material={m.wood}>
          <boxGeometry args={[3.4, 0.06, 1.2]} />
        </mesh>
        {[-1.3, 1.3].map((x) => (
          <mesh key={x} position={[x, 0.37, 0]} castShadow material={m.black}>
            <boxGeometry args={[0.06, 0.74, 0.9]} />
          </mesh>
        ))}
        {[-1, 0, 1].map((x) => (
          <group key={x}>
            <Chair x={x * 1.0} z={-0.95} ry={0} />
            <Chair x={x * 1.0} z={0.95} ry={Math.PI} />
          </group>
        ))}
        {/* plans on the table */}
        <mesh position={[0.2, 0.775, 0.1]} rotation-x={-Math.PI / 2} rotation-z={0.2}>
          <planeGeometry args={[1.1, 0.75]} />
          <meshStandardMaterial color="#e8f0f6" roughness={0.9} />
        </mesh>
        {[-1.0, 0, 1.0].map((x) => (
          <group key={x}>
            <mesh position={[x, 2.45, 0]} material={m.black}>
              <cylinderGeometry args={[0.005, 0.005, 1.9, 4]} />
            </mesh>
            <mesh position={[x, 1.5, 0]}>
              <cylinderGeometry args={[0.2, 0.28, 0.22, 20, 1, true]} />
              <meshStandardMaterial color="#fff0d8" emissive="#ffc880" emissiveIntensity={2.2} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
      </group>

      {/* credenza + shelving */}
      <mesh position={[0, 0.4, 5.2]} castShadow receiveShadow material={m.wood}>
        <boxGeometry args={[4, 0.8, 0.5]} />
      </mesh>
      <Plant x={-8.2} z={0.5} s={1.2} />
      <Plant x={8.2} z={1.8} s={1.1} />
      <Plant x={-1.2} z={-6.2} s={0.9} />

      <Person />
    </group>
  );
}
