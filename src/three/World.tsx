"use client";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Suspense, useEffect, useRef, type ReactNode , useMemo } from "react";
import CameraRig, { TRUCK_X0, TRUCK_DIST, truckX } from "./CameraRig";
import SiteStage from "./SiteStage";
import Truck, { newTruckRig } from "./Truck";
import LoaderStage from "./LoaderStage";
import BuildingStage from "./BuildingStage";
import InteriorStage from "./Interior";
import { ORIGIN } from "./stages";
import { buildProgress, nightAmount, tileBoxUV, tilePlaneUV } from "./shared";
import { useGeo } from "./helpers";
import { mats } from "./materials";
import { load, updateProgress } from "./load";
import { currentStage, story, ui, S, type StageId } from "@/lib/store";
import { clamp, easeInOut, lerp, range, smooth } from "@/lib/math";

/* ------------------------------------------------------------------ stage visibility */
function Stage({ id, children }: { id: StageId; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const o = ORIGIN[id];
  useEffect(() => {
    load.stages += 1;
    updateProgress();
  }, []);
  useFrame(() => {
    if (!ref.current) return;
    // during warm-up every stage renders once so shaders compile behind the loader
    ref.current.visible = load.frames < 5 || currentStage() === id;
  });
  return (
    <group ref={ref} position={[o[0], o[1], o[2]]}>
      {children}
    </group>
  );
}

/* ------------------------------------------------------------------ truck stage */
function TruckStage() {
  const m = mats();
  const rig = useRef(newTruckRig()).current;
  const group = useRef<THREE.Group>(null);
  const markers = useRef<THREE.Group>(null);
  const ground = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(1000, 400), 1000, 400, 8));
  const road = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(1000, 17), 1000, 17, 6));
  const block = useGeo(() => tileBoxUV(new THREE.BoxGeometry(1, 1, 1), 1, 1, 1, 1));
  const dashes = 70;
  // static industrial backdrop: stacked containers + a gantry, so the road reads as a working yard
  const yard = useMemo(() => {
    const cols = ["#2a2d30", "#3c4044", "#FF6A00", "#8d9196", "#d9d5c9", "#1C1E20"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.25 }));
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const items: { p: [number, number, number]; s: [number, number, number]; c: number }[] = [];
    for (let x = -130; x < 190; x += 7.2) {
      const row = rnd() > 0.28;
      if (!row) continue;
      const stack = 1 + Math.floor(rnd() * 3);
      const z = -26 - (rnd() > 0.5 ? 0 : 7);
      for (let k = 0; k < stack; k++) items.push({ p: [x, 1.3 + k * 2.6, z], s: [6.4, 2.5, 2.5], c: Math.floor(rnd() * cols.length) });
    }
    return { items, cols };
  }, []);

  useFrame(() => {
    const p = story.cur === S.TRUCK ? story.p[S.TRUCK] : story.cur > S.TRUCK ? 1 : 0;
    const x = truckX(p);
    rig.dist = x - TRUCK_X0;
    rig.door = story.cur === S.PORTAL ? easeInOut(range(story.p[S.PORTAL], 0.16, 0.42)) : 0;
    if (group.current) group.current.position.x = x;
    // follow the truck with ground details so the road visibly passes underneath
    if (markers.current) markers.current.position.x = Math.floor(x / 8) * 8;
  });

  return (
    <group>
      <mesh geometry={ground} material={m.concrete} rotation-x={-Math.PI / 2} position={[0, -0.01, 0]} receiveShadow />
      <mesh geometry={road} material={m.asphalt} rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow />
      <group>
        {yard.items.map((it, i) => (
          <mesh key={i} position={it.p} scale={it.s} geometry={block} material={yard.cols[it.c]} castShadow receiveShadow />
        ))}
      </group>
      <group ref={markers}>
        {Array.from({ length: dashes }).map((_, i) => (
          <group key={i}>
            <mesh rotation-x={-Math.PI / 2} position={[(i - dashes / 2) * 8, 0.02, 4.4]}>
              <planeGeometry args={[3.2, 0.2]} />
              <meshBasicMaterial color="#e8e6df" />
            </mesh>
            <mesh rotation-x={-Math.PI / 2} position={[(i - dashes / 2) * 8, 0.02, -4.4]}>
              <planeGeometry args={[3.2, 0.2]} />
              <meshBasicMaterial color="#e8e6df" />
            </mesh>
            {i % 3 === 0 && (
              <mesh geometry={block} position={[(i - dashes / 2) * 8, 0.45, -9.6]} scale={[1.2, 0.9, 0.5]} material={m.steelDark} castShadow receiveShadow />
            )}
            {i % 3 === 0 && (
              <mesh position={[(i - dashes / 2) * 8 + 2, 2.2, -13]} material={m.concreteDark} castShadow>
                <boxGeometry args={[0.45, 4.4, 0.45]} />
              </mesh>
            )}
          </group>
        ))}
      </group>
      {/* low studio backdrop */}
      <mesh position={[0, 12, -40]} material={m.concreteWall} receiveShadow>
        <planeGeometry args={[1000, 24]} />
      </mesh>
      <group ref={group}>
        <Truck rig={rig} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ lights + environment */
const C = (h: string) => new THREE.Color(h);
interface Env {
  bg: THREE.Color;
  fog: [number, number];
  exposure: number;
  envI: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiI: number;
  sun: THREE.Color;
  sunI: number;
  sunOff: THREE.Vector3;
  shadow: number;
}
const mkEnv = (bg: string, fog: [number, number], exposure: number, envI: number, sky: string, ground: string, hemiI: number, sun: string, sunI: number, off: [number, number, number], shadow: number): Env => ({
  bg: C(bg), fog, exposure, envI, hemiSky: C(sky), hemiGround: C(ground), hemiI, sun: C(sun), sunI, sunOff: new THREE.Vector3(...off), shadow,
});
const ENVS = {
  siteDark: mkEnv("#0a0a0a", [18, 90], 0.5, 0.03, "#222", "#050505", 0.04, "#fff4e0", 0.1, [-22, 30, 26], 42),
  site: mkEnv("#d9d6cc", [70, 240], 1, 0.85, "#f4f1e8", "#8a857a", 0.8, "#fff4e0", 3.2, [-22, 30, 26], 42),
  truck: mkEnv("#cbc9c1", [160, 520], 1, 1.1, "#ffffff", "#7a7870", 0.55, "#ffffff", 3.0, [-16, 26, 30], 34),
  loader: mkEnv("#d0cdc4", [60, 230], 1, 0.9, "#f4f1e8", "#6f6a60", 0.75, "#fff1dd", 3.6, [-30, 15, 20], 34),
  day: mkEnv("#cdd8df", [160, 560], 1, 0.9, "#eef3f6", "#8a8a80", 0.9, "#fff0dc", 3.4, [-45, 75, 60], 95),
  dusk: mkEnv("#e9b48a", [140, 520], 1, 0.6, "#ffd0a4", "#5a4a42", 0.55, "#ff9a5a", 2.2, [-70, 24, 45], 95),
  night: mkEnv("#0a1222", [120, 460], 1.15, 0.12, "#1a2848", "#05070b", 0.45, "#7d96d6", 0.55, [-50, 60, 40], 95),
  interior: mkEnv("#e8cfae", [90, 520], 1.05, 0.65, "#fff1e0", "#8c7b68", 0.5, "#ffd49c", 3.4, [-18, 14, -60], 16),
};
const cur: Env = mkEnv("#000", [10, 100], 1, 1, "#fff", "#000", 1, "#fff", 1, [0, 1, 0], 40);
function lerpEnv(out: Env, a: Env, b: Env, t: number) {
  out.bg.copy(a.bg).lerp(b.bg, t);
  out.fog = [lerp(a.fog[0], b.fog[0], t), lerp(a.fog[1], b.fog[1], t)];
  out.exposure = lerp(a.exposure, b.exposure, t);
  out.envI = lerp(a.envI, b.envI, t);
  out.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, t);
  out.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, t);
  out.hemiI = lerp(a.hemiI, b.hemiI, t);
  out.sun.copy(a.sun).lerp(b.sun, t);
  out.sunI = lerp(a.sunI, b.sunI, t);
  out.sunOff.lerpVectors(a.sunOff, b.sunOff, t);
  out.shadow = lerp(a.shadow, b.shadow, t);
  return out;
}

function Atmosphere() {
  const { scene, gl } = useThree();
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const p0 = useRef<THREE.PointLight>(null);
  const p1 = useRef<THREE.PointLight>(null);
  const p2 = useRef<THREE.PointLight>(null);
  const lastStage = useRef<StageId | "">("");
  const camPos = useRef(new THREE.Vector3()).current;
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    scene.background = new THREE.Color("#000");
    scene.fog = new THREE.Fog("#000", 10, 100);
  }, [scene]);

  useFrame(() => {
    const stage = currentStage();
    const P = story.p;
    let e: Env;
    switch (stage) {
      case "site": {
        const t = story.cur === 0 ? smooth(range(P[0], 0.12, 0.7)) : 1;
        e = lerpEnv(cur, ENVS.siteDark, ENVS.site, t);
        break;
      }
      case "truck": {
        e = lerpEnv(cur, ENVS.truck, ENVS.truck, 0);
        if (story.cur === S.PORTAL) {
          // inside the container the world goes almost completely dark
          const d = smooth(range(P[S.PORTAL], 0.4, 0.64));
          e = lerpEnv(cur, ENVS.truck, ENVS.siteDark, d);
        }
        break;
      }
      case "loader":
        e = lerpEnv(cur, ENVS.loader, ENVS.loader, 0);
        break;
      case "interior":
        e = lerpEnv(cur, ENVS.interior, ENVS.interior, 0);
        break;
      default: {
        const n = nightAmount();
        if (n < 0.5) e = lerpEnv(cur, ENVS.day, ENVS.dusk, n * 2);
        else e = lerpEnv(cur, ENVS.dusk, ENVS.night, (n - 0.5) * 2);
        // cold open from the portal: building scene fades up from black
        if (story.cur === S.PORTAL) {
          const iris = range(P[S.PORTAL], 0.8, 0.9);
          e = lerpEnv(cur, ENVS.siteDark, ENVS.day, iris);
        }
      }
    }
    const o = ORIGIN[stage];
    (scene.background as THREE.Color).copy(e.bg);
    const f = scene.fog as THREE.Fog;
    f.color.copy(e.bg);
    f.near = e.fog[0];
    f.far = e.fog[1];
    gl.toneMappingExposure = e.exposure;
    scene.environmentIntensity = e.envI;
    if (hemi.current) {
      hemi.current.color.copy(e.hemiSky);
      hemi.current.groundColor.copy(e.hemiGround);
      hemi.current.intensity = e.hemiI;
    }
    if (sun.current) {
      const s = sun.current;
      // keep the shadow frustum centred on whatever the camera is looking at
      let cx: number = o[0];
      const cz: number = o[2];
      let cy = 0;
      if (stage === "truck") cx = truckX(story.cur === S.TRUCK ? story.p[S.TRUCK] : 1);
      if (stage === "loader") cx = lerp(-4, 6.5, story.p[S.LOADER]);
      if (stage === "site") cy = 0;
      s.position.set(cx + e.sunOff.x, cy + e.sunOff.y, cz + e.sunOff.z);
      s.target.position.set(cx, cy, cz);
      s.target.updateMatrixWorld();
      s.color.copy(e.sun);
      s.intensity = e.sunI;
      const sh = s.shadow.camera;
      if (Math.abs(sh.right - e.shadow) > 0.01 || lastStage.current !== stage) {
        sh.left = -e.shadow;
        sh.right = e.shadow;
        sh.top = e.shadow;
        sh.bottom = -e.shadow;
        sh.far = e.shadow * 6;
        sh.updateProjectionMatrix();
      }
    }
    lastStage.current = stage;

    // warm interior lights; headlamp inside the container
    camera.getWorldPosition(camPos);
    const L0 = p0.current,
      L1 = p1.current,
      L2 = p2.current;
    if (L0 && L1 && L2) {
      if (stage === "interior") {
        const k = 1;
        L0.position.set(o[0] - 4, 3.0, o[2] - 2);
        L1.position.set(o[0] + 1.5, 3.0, o[2] - 3);
        L2.position.set(o[0] + 5.5, 3.0, o[2] - 3.4);
        [L0, L1, L2].forEach((l) => {
          l.color.set("#ffc98f");
          l.intensity = 22 * k;
          l.distance = 18;
        });
      } else if (stage === "truck" && story.cur === S.PORTAL) {
        const d = smooth(range(story.p[S.PORTAL], 0.36, 0.5));
        L0.position.copy(camPos).add(new THREE.Vector3(1.2, 0.8, 0));
        L0.color.set("#ffe2bb");
        L0.intensity = 26 * d * (1 - range(story.p[S.PORTAL], 0.66, 0.78));
        L0.distance = 14;
        L1.intensity = 0;
        L2.intensity = 0;
      } else {
        L0.intensity = 0;
        L1.intensity = 0;
        L2.intensity = 0;
      }
    }
  });

  return (
    <>
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={story.mobile ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <pointLight ref={p0} intensity={0} decay={2} />
      <pointLight ref={p1} intensity={0} decay={2} />
      <pointLight ref={p2} intensity={0} decay={2} />
    </>
  );
}

/* ------------------------------------------------------------------ main loop glue */
function Clock() {
  useFrame((_, dt) => {
    if (!story.reduced) story.time += Math.min(dt, 0.05);
    load.frames += 1;
    if (load.frames <= 8) updateProgress();
    if (load.frames === 8 && !ui.get().ready) ui.set({ progress: 1 });
  });
  return null;
}

function FrameGate() {
  const setFrameloop = useThree((s) => s.setFrameloop);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let last = true;
    const id = setInterval(() => {
      const active = story.active;
      if (active !== last) {
        last = active;
        setFrameloop(active ? "always" : "never");
        if (active) invalidate();
      }
    }, 150);
    return () => clearInterval(id);
  }, [setFrameloop, invalidate]);
  return null;
}

export default function World() {
  return (
    <Canvas
      shadows
      dpr={[1, story.mobile ? 1.5 : 1.75]}
      camera={{ fov: 35, near: 0.1, far: 1500, position: [0, 5, 20] }}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
      style={{ touchAction: "pan-y" }}
      onCreated={() => {
        load.created = true;
        updateProgress();
      }}
    >
      <Atmosphere />
      <Suspense fallback={null}>
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3.2} position={[0, 12, 6]} rotation-x={Math.PI / 2} scale={[40, 14, 1]} />
          <Lightformer form="rect" intensity={2.2} position={[-14, 6, 8]} rotation-y={Math.PI / 2} scale={[24, 8, 1]} />
          <Lightformer form="rect" intensity={1.6} position={[16, 4, -6]} rotation-y={-Math.PI / 2} scale={[24, 6, 1]} />
          <Lightformer form="rect" intensity={1.2} position={[0, 3, -16]} scale={[40, 8, 1]} />
          <Lightformer form="ring" intensity={1.5} position={[0, 14, 14]} scale={6} />
        </Environment>
      </Suspense>
      <Stage id="site">
        <SiteStage />
      </Stage>
      <Stage id="truck">
        <TruckStage />
      </Stage>
      <Stage id="loader">
        <LoaderStage />
      </Stage>
      <Stage id="building">
        <BuildingStage />
      </Stage>
      <Stage id="interior">
        <InteriorStage />
      </Stage>
      <CameraRig />
      <Clock />
      <FrameGate />
    </Canvas>
  );
}
void clamp;
void buildProgress;
void TRUCK_DIST;
