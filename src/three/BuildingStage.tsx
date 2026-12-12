"use client";
import * as THREE from "three";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import TowerCrane, { Slings, newRig } from "./Crane";
import Truck, { newTruckRig } from "./Truck";
import { boxAt, merge, useGeo } from "./helpers";
import { mats } from "./materials";
import { BD, BW, FH, FLOORS, buildProgress, floorBase, nightAmount, tileBoxUV, tilePlaneUV } from "./shared";
import { windowTextures } from "./textures";
import { story, ui, S } from "@/lib/store";
import { clamp, damp, lerp, range, smooth } from "@/lib/math";

const PIT_W = BW + 1.2;
const PIT_D = BD + 1.2;
const PIT_DEPTH = 1.7;

function buildGeos() {
  const colsL: THREE.BufferGeometry[] = [];
  for (let ix = 0; ix < 5; ix++)
    for (let iz = 0; iz < 3; iz++) {
      const x = -7 + ix * 3.5;
      const z = -5 + iz * 5;
      if (Math.abs(x) < 2.6 && Math.abs(z) < 3.4) continue; // inside the core
      colsL.push(boxAt(0.7, FH - 0.4, 0.7, x, (FH - 0.4) / 2, z));
    }
  const cols = merge(colsL);
  const core = boxAt(5, FH - 0.4, 6.4, 0, (FH - 0.4) / 2, 0);
  const slab = boxAt(BW + 0.5, 0.4, BD + 0.5, 0, 0.2, 0); // pivot at bottom of slab
  const beams = merge([
    boxAt(BW, 0.4, 0.22, 0, 0.2, BD / 2 - 0.2),
    boxAt(BW, 0.4, 0.22, 0, 0.2, -BD / 2 + 0.2),
    boxAt(0.22, 0.4, BD, BW / 2 - 0.2, 0.2, 0),
    boxAt(0.22, 0.4, BD, -BW / 2 + 0.2, 0.2, 0),
  ]);
  const glassL: THREE.BufferGeometry[] = [];
  const mullL: THREE.BufferGeometry[] = [];
  const gh = 2.4;
  for (let k = 0; k < BW / 2; k++) {
    const x = -BW / 2 + 1 + 2 * k;
    glassL.push(boxAt(1.86, gh, 0.04, x, 0.05 + gh / 2, BD / 2));
    glassL.push(boxAt(1.86, gh, 0.04, x, 0.05 + gh / 2, -BD / 2));
  }
  for (let k = 0; k < BD / 2; k++) {
    const z = -BD / 2 + 1 + 2 * k;
    glassL.push(boxAt(0.04, gh, 1.86, BW / 2, 0.05 + gh / 2, z));
    glassL.push(boxAt(0.04, gh, 1.86, -BW / 2, 0.05 + gh / 2, z));
  }
  for (let k = 0; k <= BW / 2; k++) {
    const x = -BW / 2 + 2 * k;
    mullL.push(boxAt(0.1, FH - 0.4, 0.18, x, (FH - 0.4) / 2, BD / 2));
    mullL.push(boxAt(0.1, FH - 0.4, 0.18, x, (FH - 0.4) / 2, -BD / 2));
  }
  for (let k = 0; k <= BD / 2; k++) {
    const z = -BD / 2 + 2 * k;
    mullL.push(boxAt(0.18, FH - 0.4, 0.1, BW / 2, (FH - 0.4) / 2, z));
    mullL.push(boxAt(0.18, FH - 0.4, 0.1, -BW / 2, (FH - 0.4) / 2, z));
  }
  // spandrels under the slab edge
  mullL.push(boxAt(BW, 0.5, 0.12, 0, 2.45 + 0.25, BD / 2));
  mullL.push(boxAt(BW, 0.5, 0.12, 0, 2.45 + 0.25, -BD / 2));
  mullL.push(boxAt(0.12, 0.5, BD, BW / 2, 2.45 + 0.25, 0));
  mullL.push(boxAt(0.12, 0.5, BD, -BW / 2, 2.45 + 0.25, 0));
  // vertical fins on the long facades
  const finL: THREE.BufferGeometry[] = [];
  for (let k = 0; k <= 4; k++) {
    const x = -BW / 2 + 4 * k;
    finL.push(boxAt(0.14, FH - 0.4, 0.62, x, (FH - 0.4) / 2, BD / 2 + 0.3));
    finL.push(boxAt(0.14, FH - 0.4, 0.62, x, (FH - 0.4) / 2, -BD / 2 - 0.3));
  }
  const lights = merge([-3.4, 0, 3.4].map((z) => boxAt(10, 0.05, 0.5, 0, FH - 0.48, z)));
  return {
    cols,
    core,
    slab,
    beams,
    glass: merge(glassL),
    mull: merge(mullL),
    fins: merge(finL),
    lights,
  };
}

interface FloorRefs {
  g: THREE.Group;
  cols: THREE.Group;
  slab: THREE.Group;
  env: THREE.Group;
  hlMat: THREE.MeshBasicMaterial;
  edgeMat: THREE.MeshBasicMaterial;
  hl: number;
}

export default function BuildingStage() {
  const m = mats();
  const geos = useMemo(buildGeos, []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  const floors = useRef<FloorRefs[]>([]);
  const raft = useRef<THREE.Mesh>(null);
  const patch = useRef<THREE.Mesh>(null);
  const patchMat = useRef<THREE.MeshStandardMaterial>(null);
  const rebar = useRef<THREE.InstancedMesh>(null);
  const marks = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);
  const plaza = useRef<THREE.Mesh>(null);
  const trees = useRef<THREE.Group>(null);
  const cabin = useRef<THREE.Group>(null);
  const craneARef = useRef<THREE.Group>(null);
  const rigA = useRef(newRig({ trolleyX: 14, cable: 22, erect: 0 })).current;
  const rigB = useRef(newRig({ trolleyX: 12, cable: 26, erect: 0 })).current;
  const truckRig = useRef(newTruckRig()).current;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const win = useMemo(() => windowTextures(), []);
  const lightMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#222", emissive: "#ffc27a", emissiveIntensity: 0 }), []);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffcf94", transparent: true, opacity: 0, depthWrite: false }), []);
  const lampMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#333", emissive: "#ffd9a0", emissiveIntensity: 0 }), []);
  const winMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: win.map, emissiveMap: win.emissive, emissive: "#ffd9a0", emissiveIntensity: 0.04, roughness: 0.5, metalness: 0.3, color: "#b9bdc2" }),
    [win],
  );
  useEffect(
    () => () => {
      win.map.dispose();
      win.emissive.dispose();
      lightMat.dispose();
      lampMat.dispose();
      glowMat.dispose();
      winMat.dispose();
    },
    [win, lightMat, lampMat, winMat, glowMat],
  );

  const road = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(500, 14), 500, 14, 8));
  const roadV = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(14, 500), 14, 500, 8));
  const tipV = useMemo(() => new THREE.Vector3(), []);
  const hit = useGeo(() => new THREE.BoxGeometry(BW + 0.7, FH, BD + 0.7));
  const edges = useGeo(() => new THREE.BoxGeometry(BW + 1.0, 0.22, BD + 1.0));
  const raftGeo = useGeo(() => boxAt(PIT_W, PIT_DEPTH, PIT_D, 0, PIT_DEPTH / 2, 0));
  const lamps = useMemo(() => {
    const L: [number, number, number][] = [];
    for (let x = -42; x <= 42; x += 14) L.push([x, 0, 30]);
    for (let z = -14; z <= 22; z += 12) L.push([-30, 0, z]);
    return L;
  }, []);

  // surroundings
  const neighbours = useMemo(
    () =>
      [
        [-52, 11, -30, 22, 22, 18],
        [-28, 16, -48, 18, 32, 16],
        [2, 9, -52, 26, 18, 14],
        [34, 14, -46, 18, 28, 16],
        [62, 10, -24, 16, 20, 18],
        [70, 20, -6, 16, 40, 16],
        [-66, 8, 8, 16, 16, 20],
        [-70, 14, 26, 16, 28, 16],
        [60, 7, -50, 22, 14, 14],
        [-60, 6, -50, 24, 12, 14],
      ] as number[][],
    [],
  );
  const neighbourGeos = useMemo(
    () =>
      neighbours.map(([, , , w, h, d]) => {
        const g = new THREE.BoxGeometry(w, h, d);
        const uv = g.attributes.uv as THREE.BufferAttribute;
        // map the window grid so that cells stay roughly 3.4m x 3.4m
        const faces: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
        for (let f = 0; f < 6; f++)
          for (let i = 0; i < 4; i++) {
            const idx = f * 4 + i;
            uv.setXY(idx, (uv.getX(idx) * faces[f][0]) / 27, (uv.getY(idx) * faces[f][1]) / 54);
          }
        return g;
      }),
    [neighbours],
  );
  useEffect(() => () => neighbourGeos.forEach((g) => g.dispose()), [neighbourGeos]);

  // fence + rebar + tree instances, built once
  const fence = useRef<THREE.InstancedMesh>(null);
  const posts = useRef<THREE.InstancedMesh>(null);
  const treeTrunk = useRef<THREE.InstancedMesh>(null);
  const treeLeaf = useRef<THREE.InstancedMesh>(null);
  const treePts = useMemo(() => {
    const L: [number, number][] = [];
    for (let x = -34; x <= 34; x += 8.5) L.push([x, 21]);
    for (let z = -20; z <= 16; z += 9) L.push([-27, z]);
    for (let z = -20; z <= 16; z += 9) L.push([27, z]);
    [[-13, 12], [13, 12], [-9, -12], [9, -12]].forEach(([x, z]) => L.push([x, z]));
    return L;
  }, []);

  useEffect(() => {
    // perimeter hoarding
    if (fence.current && posts.current) {
      let n = 0;
      const place = (x: number, z: number, ry: number) => {
        dummy.position.set(x, 1.0, z);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        fence.current!.setMatrixAt(n, dummy.matrix);
        dummy.position.set(x - Math.cos(ry) * 1.2, 1.1, z + Math.sin(ry) * 1.2);
        dummy.updateMatrix();
        posts.current!.setMatrixAt(n, dummy.matrix);
        n++;
      };
      const X0 = -26, X1 = 26, Z0 = -19, Z1 = 19;
      for (let x = X0 + 1.2; x < X1; x += 2.4) {
        place(x, Z1, 0);
        place(x, Z0, 0);
      }
      for (let z = Z0 + 1.2; z < Z1; z += 2.4) {
        place(X0, z, Math.PI / 2);
        place(X1, z, Math.PI / 2);
      }
      fence.current.count = n;
      posts.current.count = n;
      fence.current.instanceMatrix.needsUpdate = true;
      posts.current.instanceMatrix.needsUpdate = true;
    }
    // rebar mesh
    if (rebar.current) {
      let n = 0;
      for (let x = -PIT_W / 2 + 0.4; x < PIT_W / 2; x += 0.55) {
        dummy.position.set(x, 0, 0);
        dummy.scale.set(0.04, 0.04, PIT_D - 0.6);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        rebar.current.setMatrixAt(n++, dummy.matrix);
      }
      for (let z = -PIT_D / 2 + 0.4; z < PIT_D / 2; z += 0.55) {
        dummy.position.set(0, 0.07, z);
        dummy.scale.set(PIT_W - 0.6, 0.04, 0.04);
        dummy.updateMatrix();
        rebar.current.setMatrixAt(n++, dummy.matrix);
      }
      rebar.current.count = n;
      rebar.current.instanceMatrix.needsUpdate = true;
    }
    if (treeTrunk.current && treeLeaf.current) {
      treePts.forEach(([x, z], i) => {
        dummy.position.set(x, 1.1, z);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        treeTrunk.current!.setMatrixAt(i, dummy.matrix);
        dummy.position.set(x, 3.4 + (i % 3) * 0.3, z);
        dummy.scale.setScalar(1.5 + (i % 4) * 0.2);
        dummy.updateMatrix();
        treeLeaf.current!.setMatrixAt(i, dummy.matrix);
      });
      treeTrunk.current.instanceMatrix.needsUpdate = true;
      treeLeaf.current.instanceMatrix.needsUpdate = true;
    }
  }, [dummy, treePts]);

  const setHover = (i: number) => {
    if (story.cur !== S.FLOORS || ui.get().selected) return;
    if (ui.get().hover !== i) ui.set({ hover: i });
    document.body.style.cursor = "pointer";
  };
  const clearHover = (i: number) => {
    if (ui.get().hover === i) ui.set({ hover: 0 });
    document.body.style.cursor = "";
  };
  const click = (i: number, e: ThreeEvent<MouseEvent>) => {
    if (story.cur !== S.FLOORS || ui.get().selected) return;
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent("viga:select-floor", { detail: i }));
  };

  useFrame((state, dt) => {
    const b = buildProgress();
    const night = nightAmount();
    const { hover, selected } = ui.get();
    story.explode = damp(story.explode, selected ? 1 : 0, 3.2, dt);

    // --- stage 1/2: marks, excavation, rebar, raft
    if (marks.current) marks.current.scale.setScalar(1 - smooth(range(b, 0.1, 0.16)));
    if (marks.current) marks.current.visible = b < 0.17;
    const dig = smooth(range(b, 0.1, 0.2));
    if (patch.current) {
      patch.current.position.y = -0.03 - dig * (PIT_DEPTH - 0.06);
      patch.current.visible = b < 0.31;
    }
    if (patchMat.current) patchMat.current.color.set("#b9b09f").lerp(new THREE.Color("#5e4a36"), dig);
    if (rebar.current) {
      rebar.current.visible = b > 0.19 && b < 0.27;
      rebar.current.position.set(0, -PIT_DEPTH + 0.3, 0);
    }
    const pour = smooth(range(b, 0.22, 0.31));
    if (raft.current) {
      raft.current.scale.y = Math.max(0.001, pour);
      raft.current.position.y = -PIT_DEPTH;
      raft.current.visible = pour > 0.002;
    }
    // --- stage 3/4: floors
    for (let i = 1; i <= FLOORS; i++) {
      const f = floors.current[i - 1];
      if (!f) continue;
      const k = (i - 1) / FLOORS;
      const fs = range(b, 0.31 + k * 0.32, 0.31 + k * 0.32 + 0.085);
      const es = range(b, 0.62 + k * 0.25, 0.62 + k * 0.25 + 0.07);
      f.cols.scale.y = Math.max(0.001, smooth(range(fs, 0, 0.65)));
      f.cols.visible = fs > 0.002;
      f.slab.scale.y = Math.max(0.001, smooth(range(fs, 0.45, 1)));
      f.slab.visible = fs > 0.45;
      f.env.scale.y = Math.max(0.001, smooth(es));
      f.env.visible = es > 0.002;
      const lift = selected && i > selected ? story.explode * 2.6 : 0;
      f.g.position.y = floorBase(i) + lift;
      // hover / selection highlight
      const target = (selected ? selected === i : hover === i) ? 1 : 0;
      f.hl = damp(f.hl, target, 12, dt);
      f.hlMat.opacity = f.hl * 0.2;
      f.edgeMat.opacity = f.hl;
      f.g.visible = fs > 0.002 || es > 0.002;
    }
    // world-anchored label for the hovered / selected level (3D -> 2D)
    {
      const n = ui.get().hover || 0;
      const fl = n ? floors.current[n - 1] : null;
      if (fl && story.cur === S.FLOORS && !selected) {
        fl.g.getWorldPosition(tipV);
        tipV.x += BW / 2 + 0.6;
        tipV.y += FH * 0.5;
        tipV.project(state.camera);
        story.tip.x = (tipV.x * 0.5 + 0.5) * state.size.width;
        story.tip.y = (-tipV.y * 0.5 + 0.5) * state.size.height;
        story.tip.on = tipV.z < 1;
      } else story.tip.on = false;
    }
    // --- crown, plaza, trees
    const fin = smooth(range(b, 0.9, 1));
    if (crown.current) {
      crown.current.visible = b > 0.86;
      crown.current.scale.y = Math.max(0.001, smooth(range(b, 0.86, 0.95)));
      crown.current.position.y = floorBase(FLOORS) + FH + (selected ? story.explode * 2.6 : 0);
    }
    if (plaza.current) plaza.current.visible = b > 0.9;
    if (trees.current) {
      trees.current.visible = b > 0.9;
      trees.current.scale.setScalar(Math.max(0.001, fin));
    }
    if (cabin.current) cabin.current.visible = true;
    // --- light-ups
    const interiorGlow = fin * 0.5 + night * 2.2;
    lightMat.emissiveIntensity = interiorGlow;
    winMat.emissiveIntensity = night * 0.3 + 0.04;
    glowMat.opacity = night * 0.8;
    glowMat.visible = night > 0.01;
    lampMat.emissiveIntensity = night * 3;
    // --- cranes: erect, then work
    const t = story.time;
    rigA.erect = smooth(range(b, 0.17, 0.33));
    rigB.erect = smooth(range(b, 0.25, 0.4));
    const top = Math.min(1, b / 0.6);
    rigA.slew = Math.sin(t * 0.13) * 0.55 + 0.4;
    rigA.trolleyX = 14 + Math.sin(t * 0.2) * 7;
    rigA.cable = lerp(26, 30, top) + Math.sin(t * 0.25) * 4 - 6 * (1 - top);
    rigB.slew = Math.sin(t * 0.11 + 2) * 0.6 - 0.3;
    rigB.trolleyX = 14 + Math.sin(t * 0.17 + 1) * 6;
    rigB.cable = lerp(24, 36, top) + Math.sin(t * 0.21 + 2) * 4;
    if (craneARef.current) craneARef.current.visible = b < 0.95;
    truckRig.dist = 0;
  });

  const floorsJsx = useMemo(
    () =>
      Array.from({ length: FLOORS }).map((_, idx) => {
        const i = idx + 1;
        return (
          <group
            key={i}
            ref={(g) => {
              if (!g) return;
              const cols = g.getObjectByName("cols") as THREE.Group;
              const slab = g.getObjectByName("slab") as THREE.Group;
              const env = g.getObjectByName("env") as THREE.Group;
              const hlMesh = g.getObjectByName("hl") as THREE.Mesh;
              const edgeObj = g.getObjectByName("edge") as THREE.Mesh;
              floors.current[idx] = {
                g,
                cols,
                slab,
                env,
                hlMat: hlMesh.material as THREE.MeshBasicMaterial,
                edgeMat: edgeObj.material as THREE.MeshBasicMaterial,
                hl: floors.current[idx]?.hl ?? 0,
              };
            }}
          >
            <group name="cols">
              <mesh geometry={geos.cols} material={m.concrete} castShadow receiveShadow />
              <mesh geometry={geos.core} material={m.concreteDark} castShadow receiveShadow />
            </group>
            <group name="slab" position={[0, FH - 0.4, 0]}>
              <mesh geometry={geos.slab} material={m.concrete} castShadow receiveShadow />
              <mesh geometry={geos.beams} material={m.steel} position={[0, -0.05, 0]} castShadow />
            </group>
            <group name="env">
              <mesh geometry={geos.glass} material={m.glass} />
              <mesh geometry={geos.mull} material={m.steelDark} castShadow />
              <mesh geometry={geos.fins} material={m.steel} castShadow />
              <mesh geometry={geos.lights} material={lightMat} />
              <mesh position={[0, 1.25, 0]} material={glowMat} renderOrder={-1} raycast={() => null}>
                <boxGeometry args={[BW - 0.6, 2.3, BD - 0.6]} />
              </mesh>
            </group>
            {/* invisible hit area + highlight */}
            <mesh
              name="hit"
              geometry={hit}
              position={[0, FH / 2, 0]}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHover(i);
              }}
              onPointerMove={(e) => {
                e.stopPropagation();
                setHover(i);
              }}
              onPointerOut={() => clearHover(i)}
              onClick={(e) => click(i, e)}
            >
              <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
            </mesh>
            <mesh name="hl" geometry={hit} position={[0, FH / 2, 0]} raycast={() => null} renderOrder={5}>
              <meshBasicMaterial color="#FF6A00" transparent opacity={0} depthWrite={false} />
            </mesh>
            <mesh name="edge" geometry={edges} position={[0, FH - 0.5, 0]} raycast={() => null} renderOrder={6}>
              <meshBasicMaterial color="#FF6A00" transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [geos],
  );

  // ground frame (left, right, front, back) so the pit has real side walls
  const gf: { p: [number, number, number]; s: [number, number, number] }[] = [
    { p: [-(PIT_W / 2 + 125), -1.7, 0], s: [250, 3.4, 500] },
    { p: [PIT_W / 2 + 125, -1.7, 0], s: [250, 3.4, 500] },
    { p: [0, -1.7, PIT_D / 2 + 125], s: [PIT_W, 3.4, 250] },
    { p: [0, -1.7, -(PIT_D / 2 + 125)], s: [PIT_W, 3.4, 250] },
  ];

  const gfGeos = useMemo(() => gf.map((g) => tileBoxUV(new THREE.BoxGeometry(...g.s), g.s[0], g.s[1], g.s[2], 6)), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => gfGeos.forEach((g) => g.dispose()), [gfGeos]);

  return (
    <group>
      {/* ground with a real excavation */}
      {gf.map((g, i) => (
        <mesh key={i} position={g.p} geometry={gfGeos[i]} receiveShadow material={[m.soil, m.soil, m.lot, m.soil, m.soil, m.soil]} />
      ))}
      <mesh ref={patch} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[PIT_W, PIT_D]} />
        <meshStandardMaterial ref={patchMat} map={m.concrete.map} color="#b9b09f" roughness={1} />
      </mesh>
      <instancedMesh ref={rebar} args={[undefined, undefined, 80]} material={m.steelDark} castShadow>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <mesh ref={raft} geometry={raftGeo} material={m.concrete} castShadow receiveShadow />

      {/* plaza paving at completion */}
      <mesh ref={plaza} position={[0, 0.03, BD / 2 + 7]} rotation-x={-Math.PI / 2} receiveShadow visible={false}>
        <planeGeometry args={[44, 14]} />
        <meshStandardMaterial color="#d9d5cb" roughness={0.8} />
      </mesh>

      {/* roads */}
      <mesh geometry={road} material={m.asphalt} rotation-x={-Math.PI / 2} position={[0, 0.02, 36]} receiveShadow />
      <mesh geometry={roadV} material={m.asphalt} rotation-x={-Math.PI / 2} position={[-40, 0.02, 0]} receiveShadow />
      {Array.from({ length: 30 }).map((_, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[-120 + i * 8.5, 0.04, 36]}>
          <planeGeometry args={[3.6, 0.25]} />
          <meshBasicMaterial color="#e8e6df" />
        </mesh>
      ))}

      {/* site boundary: marking lines + pegs (stage 1) */}
      <group ref={marks}>
        {[
          [0, BD / 2 + 0.6, BW + 1.4, 0.18],
          [0, -BD / 2 - 0.6, BW + 1.4, 0.18],
          [BW / 2 + 0.6, 0, 0.18, BD + 1.4],
          [-BW / 2 - 0.6, 0, 0.18, BD + 1.4],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 0.04, z]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[w, d]} />
            <meshBasicMaterial color="#FF6A00" />
          </mesh>
        ))}
        {[
          [-BW / 2 - 0.6, -BD / 2 - 0.6],
          [BW / 2 + 0.6, -BD / 2 - 0.6],
          [-BW / 2 - 0.6, BD / 2 + 0.6],
          [BW / 2 + 0.6, BD / 2 + 0.6],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.45, z]} material={m.orange} castShadow>
            <boxGeometry args={[0.1, 0.9, 0.1]} />
          </mesh>
        ))}
      </group>

      {/* hoarding */}
      <instancedMesh ref={fence} args={[undefined, undefined, 200]} material={m.blackMatte} castShadow receiveShadow>
        <boxGeometry args={[2.4, 2.0, 0.06]} />
      </instancedMesh>
      <instancedMesh ref={posts} args={[undefined, undefined, 200]} material={m.orange} castShadow>
        <boxGeometry args={[0.1, 2.2, 0.1]} />
      </instancedMesh>

      {/* site cabins + materials */}
      <group ref={cabin}>
        {[[-20, 15], [-16.6, 15], [-20, 12]].map(([x, z], i) => (
          <mesh key={i} position={[x, 1.3, z]} castShadow receiveShadow material={m.white}>
            <boxGeometry args={[3.2, 2.6, 2.4]} />
          </mesh>
        ))}
        {[[18, 14], [21, 12], [19, 10]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.6, z]} castShadow receiveShadow material={m.concreteDark}>
            <coneGeometry args={[2.2, 1.6, 8]} />
          </mesh>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[-8 + i * 0.1, 0.3 + i * 0.35, 15]} rotation-z={Math.PI / 2} castShadow material={m.steel}>
            <cylinderGeometry args={[0.3, 0.3, 6, 12]} />
          </mesh>
        ))}
      </group>
      {/* the same VIGA truck as scene 3, parked at the site gate */}
      <Truck rig={truckRig} position={[-52, 0, 31.5]} />

      {/* cranes */}
      <group ref={craneARef}>
        <TowerCrane rig={rigA} height={64} jibLen={36} counterLen={11} position={[-19, 0, -13]} rotationY={0.2} beacon>
          <Slings from={new THREE.Vector3(0, -1.25, 0)} to={[new THREE.Vector3(0, -3.6, 2), new THREE.Vector3(0, -3.6, -2)]} />
          <mesh position={[0, -4.3, 0]} material={m.steel} castShadow>
            <boxGeometry args={[0.5, 0.7, 5.5]} />
          </mesh>
        </TowerCrane>
      </group>
      <TowerCrane rig={rigB} height={64} jibLen={34} counterLen={10} position={[24, 0, -9]} rotationY={Math.PI - 0.3} beacon>
        <Slings from={new THREE.Vector3(0, -1.25, 0)} to={[new THREE.Vector3(0, -3.2, 1.6), new THREE.Vector3(0, -3.2, -1.6)]} />
        <mesh position={[0, -3.9, 0]} material={m.concreteDark} castShadow>
          <boxGeometry args={[2.2, 1.0, 2.2]} />
        </mesh>
      </TowerCrane>

      {/* the building */}
      <group>{floorsJsx}</group>
      <group ref={crown} visible={false}>
        <mesh position={[0, 0.25, 0]} material={m.concrete} castShadow>
          <boxGeometry args={[BW + 0.6, 0.5, BD + 0.6]} />
        </mesh>
        <mesh position={[0, 0.95, 0]} castShadow material={m.steelDark}>
          <boxGeometry args={[9, 1.4, 6]} />
        </mesh>
        <mesh position={[0, 2.3, 0]} castShadow material={m.steel}>
          <cylinderGeometry args={[0.05, 0.12, 4, 8]} />
        </mesh>
        {/* orange crown line */}
        {[
          [0, BD / 2 + 0.3, BW + 0.7, 0.14],
          [0, -BD / 2 - 0.3, BW + 0.7, 0.14],
          [BW / 2 + 0.3, 0, 0.14, BD + 0.7],
          [-BW / 2 - 0.3, 0, 0.14, BD + 0.7],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 0.55, z]} material={m.orangeEmissive}>
            <boxGeometry args={[w, 0.12, d]} />
          </mesh>
        ))}
        <mesh position={[0, 4.4, 0]}>
          <sphereGeometry args={[0.2, 10, 10]} />
          <meshStandardMaterial color="#ff2a1a" emissive="#ff2a1a" emissiveIntensity={2} />
        </mesh>
      </group>
      {/* entrance canopy */}
      <mesh position={[0, 3.4, BD / 2 + 1.6]} material={m.steelDark} castShadow>
        <boxGeometry args={[7, 0.2, 3.2]} />
      </mesh>

      {/* trees + lamps */}
      <group ref={trees} visible={false}>
        <instancedMesh ref={treeTrunk} args={[undefined, undefined, treePts.length]} material={m.wood} castShadow>
          <cylinderGeometry args={[0.15, 0.2, 2.2, 6]} />
        </instancedMesh>
        <instancedMesh ref={treeLeaf} args={[undefined, undefined, treePts.length]} material={m.plant} castShadow>
          <icosahedronGeometry args={[1.2, 1]} />
        </instancedMesh>
      </group>
      {lamps.map(([x, , z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 3.2, 0]} material={m.steelDark}>
            <cylinderGeometry args={[0.06, 0.08, 6.4, 6]} />
          </mesh>
          <mesh position={[0.5, 6.35, 0]} material={lampMat}>
            <boxGeometry args={[1.2, 0.12, 0.35]} />
          </mesh>
        </group>
      ))}

      {/* neighbours */}
      {neighbours.map(([x, y, z], i) => (
        <mesh key={i} geometry={neighbourGeos[i]} material={winMat} position={[x, y, z]} castShadow receiveShadow />
      ))}
    </group>
  );
}
void clamp;
void tileBoxUV;
