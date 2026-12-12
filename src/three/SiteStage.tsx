"use client";
import * as THREE from "three";
import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import TowerCrane, { Slings, cableLength, newRig } from "./Crane";
import { mats } from "./materials";
import { focus, tileBoxUV, tilePlaneUV } from "./shared";
import { useGeo } from "./helpers";
import { story } from "@/lib/store";
import { easeInOut, lerp, range } from "@/lib/math";

const LETTER_H = 5;
const DEPTH = 1.2;
const BEAM_L = 6.4;
const XI = -2.55; // x of the letter I
const ZC = -(BEAM_L / 2 - 0.6); // beam centre z so its front face is flush with the letters
const CRANE_H = 30;
const CRANE_X = 10.5;
const TROLLEY0 = CRANE_X - XI;
// rope pay-out limits. Hook sits 6.95 above the beam centre (slings 3.2 + eye 1.25 + half height 2.5)
const SLING = 3.2;
const EYE = 1.25;
const HOOK_TO_BEAM_CENTRE = EYE + SLING + LETTER_H / 2;
const LONG = CRANE_H + 0.15 - (LETTER_H / 2 + HOOK_TO_BEAM_CENTRE); // beam resting on the ground
const SHORT = 3.4; // hook block almost at the trolley

function extrude(points: number[][], depth: number, holes: number[][][] = [], bevel = 0.05) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    steps: 1,
  });
  return g;
}

const V_PTS = [[0, 5], [1.25, 5], [2.1, 1.7], [2.95, 5], [4.2, 5], [2.75, 0], [1.45, 0]];
const G_PTS = [[1, 0], [3.2, 0], [4.2, 1], [4.2, 2.7], [2.3, 2.7], [2.3, 1.8], [3.1, 1.8], [3.1, 1.35], [2.85, 1.1], [1.35, 1.1], [1.1, 1.35], [1.1, 3.65], [1.35, 3.9], [2.85, 3.9], [3.1, 3.65], [3.1, 3.5], [4.2, 3.5], [4.2, 4], [3.2, 5], [1, 5], [0, 4], [0, 1]];
const A_PTS = [[0, 0], [1.25, 0], [1.55, 1], [2.85, 1], [3.15, 0], [4.4, 0], [2.85, 5], [1.55, 5]];
const A_HOLE = [[1.84, 1.9], [2.56, 1.9], [2.2, 3.06]];
const I_PTS = (w: number, h: number, fl: number, web: number) => [
  [0, 0], [w, 0], [w, fl], [(w + web) / 2, fl], [(w + web) / 2, h - fl], [w, h - fl], [w, h], [0, h], [0, h - fl], [(w - web) / 2, h - fl], [(w - web) / 2, fl], [0, fl],
];

function letterGeo(kind: "V" | "G" | "A") {
  const g =
    kind === "V" ? extrude(V_PTS, DEPTH) : kind === "G" ? extrude(G_PTS, DEPTH) : extrude(A_PTS, DEPTH, [A_HOLE]);
  g.translate(0, 0, -DEPTH / 2);
  return g;
}

export default function SiteStage() {
  const m = mats();
  const hook = useRef<THREE.Group>(null);
  const rig = useRef(newRig({ trolleyX: TROLLEY0, cable: LONG, swing: 1 })).current;
  const lastLift = useRef(0);

  const gV = useGeo(() => letterGeo("V"));
  const gG = useGeo(() => letterGeo("G"));
  const gA = useGeo(() => letterGeo("A"));
  const beamMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b4bac2", metalness: 0.55, roughness: 0.42 }), []);
  const beam = useGeo(() => {
    const g = extrude(I_PTS(1.8, LETTER_H, 0.5, 0.46), BEAM_L, [], 0.04);
    g.translate(-0.9, -LETTER_H / 2, -BEAM_L / 2);
    return g;
  });
  const wall = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(160, 40), 160, 40, 2.4));
  const ground = useGeo(() => tilePlaneUV(new THREE.PlaneGeometry(300, 300), 300, 300, 6));
  const blocks = useGeo(() => tileBoxUV(new THREE.BoxGeometry(1, 1, 1), 1, 1, 1, 1));

  useFrame(() => {
    const p = story.p[1];
    const lift = easeInOut(range(p, 0.14, 0.58));
    const move = easeInOut(range(p, 0.5, 1));
    // payout goes 1 -> 0 as the rope is hauled in
    rig.cable = cableLength(SHORT, LONG, 1 - lift);
    rig.slew = move * 0.95;
    rig.trolleyX = lerp(TROLLEY0, 10.2, move);
    rig.hookYaw = easeInOut(range(p, 0.2, 0.66)) * (Math.PI / 2 - 0.62);
    // swing builds slightly while the load accelerates
    const accel = Math.abs(lift - lastLift.current) * 60;
    lastLift.current = lift;
    rig.swing = 1 + Math.min(1.5, accel * 2);
    focus.lift = lift;
    if (hook.current) hook.current.getWorldPosition(focus.beam);
    focus.beam.y -= HOOK_TO_BEAM_CENTRE;
  });

  const padEyes = [new THREE.Vector3(0, -EYE - SLING, BEAM_L * 0.3), new THREE.Vector3(0, -EYE - SLING, -BEAM_L * 0.3)];
  const eyeFrom = new THREE.Vector3(0, -EYE, 0);

  return (
    <group>
      {/* ground + backdrop */}
      <mesh geometry={ground} material={m.concrete} rotation-x={-Math.PI / 2} receiveShadow />
      <mesh geometry={wall} material={m.concreteWall} position={[0, 20, -26]} receiveShadow />
      {[
        [-40, 14, -17, 14, 28, 11],
        [-22, 8, -21, 10, 16, 6],
        [34, 11, -18, 12, 22, 9],
        [52, 17, -14, 12, 34, 10],
        [-60, 18, -10, 12, 36, 12],
      ].map(([x, y, z, w, h, d], i) => (
        <mesh key={i} position={[x, y, z]} scale={[w, h, d]} castShadow receiveShadow material={m.concreteDark} geometry={blocks} />
      ))}

      {/* marker where the beam rests */}
      <mesh position={[XI, 0.01, ZC]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[2.3, BEAM_L + 0.5]} />
        <meshStandardMaterial color="#8f8b83" roughness={1} />
      </mesh>

      {/* the VIGA monument letters */}
      <group>
        <mesh geometry={gV} material={m.concrete} position={[-8.35, 0, 0]} castShadow receiveShadow />
        <mesh geometry={gG} material={m.concrete} position={[-0.95, 0, 0]} castShadow receiveShadow />
        <mesh geometry={gA} material={m.concrete} position={[3.95, 0, 0]} castShadow receiveShadow />
        {/* plinth */}
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[19.2, 0.24, 3.4]} />
          <meshStandardMaterial color="#cfcbc1" roughness={0.95} />
        </mesh>
      </group>

      {/* crane with the I-beam hanging from it */}
      <TowerCrane
        rig={rig}
        height={CRANE_H}
        jibLen={27}
        counterLen={9}
        hookRef={hook}
        position={[CRANE_X, 0, ZC]}
        beacon
      >
        <Slings from={eyeFrom} to={padEyes} />
        <mesh geometry={beam} material={beamMat} position={[0, -HOOK_TO_BEAM_CENTRE, 0]} castShadow receiveShadow />
        {padEyes.map((p, i) => (
          <mesh key={i} position={[p.x, p.y + 0.08, p.z]} material={m.steelDark}>
            <torusGeometry args={[0.13, 0.04, 6, 12]} />
          </mesh>
        ))}
      </TowerCrane>
    </group>
  );
}
