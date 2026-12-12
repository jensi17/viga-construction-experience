"use client";
import * as THREE from "three";
import { useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { boxAt, jibTruss, latticeMast, merge, placeBetween, useGeo } from "./helpers";
import { mats } from "./materials";
import { story } from "@/lib/store";

export interface CraneRig {
  /** jib rotation (rad) */
  slew: number;
  /** trolley distance from the mast axis along the jib (positive = towards tip) */
  trolleyX: number;
  /** hoist rope length from trolley to hook block */
  cable: number;
  /** hook block yaw (rad) */
  hookYaw: number;
  /** pendulum amplitude multiplier */
  swing: number;
  /** 0..1 mast erection (0 = not built) */
  erect: number;
}
export const newRig = (p: Partial<CraneRig> = {}): CraneRig => ({
  slew: 0,
  trolleyX: 8,
  cable: 10,
  hookYaw: 0,
  swing: 1,
  erect: 1,
  ...p,
});

/** cableLength = lerp(shortLength, longLength, progress) — progress is the rope pay-out. */
export const cableLength = (short: number, long: number, payout: number) =>
  short + (long - short) * payout;

interface Props {
  rig: CraneRig;
  height?: number;
  jibLen?: number;
  counterLen?: number;
  hookRef?: RefObject<THREE.Group | null>;
  trolleyRef?: RefObject<THREE.Group | null>;
  children?: ReactNode;
  beacon?: boolean;
  position?: [number, number, number];
  rotationY?: number;
}

export default function TowerCrane({
  rig,
  height = 28,
  jibLen = 26,
  counterLen = 9,
  hookRef,
  children,
  beacon = false,
  position,
  rotationY = 0,
}: Props) {
  const m = mats();
  const mastRef = useRef<THREE.Group>(null);
  const topRef = useRef<THREE.Group>(null);
  const jibRef = useRef<THREE.Group>(null);
  const trolley = useRef<THREE.Group>(null);
  const pend = useRef<THREE.Group>(null);
  const hookInner = useRef<THREE.Group>(null);
  const hook = hookRef ?? hookInner;
  const rope1 = useRef<THREE.Mesh>(null);
  const rope2 = useRef<THREE.Mesh>(null);
  const lamp = useRef<THREE.MeshStandardMaterial>(null);

  const mast = useGeo(() => latticeMast(2.2, height, Math.round(height / 2.6), 0.09), [height]);
  const jib = useGeo(() => {
    const a = jibTruss(0, -jibLen, 1.5, 0.75, 2.2, 0.08);
    const b = jibTruss(0, counterLen, 1.3, 0.7, 2.2, 0.08);
    return merge([a, b]);
  }, [jibLen, counterLen]);
  const head = useGeo(() => {
    // A-frame tower head and pendant ropes
    const V = THREE.Vector3;
    const list: THREE.BufferGeometry[] = [];
    const apex = new V(0, 6.2, 0);
    const base = [new V(-1, 0, -0.8), new V(-1, 0, 0.8), new V(1, 0, -0.8), new V(1, 0, 0.8)];
    base.forEach((b) => {
      const g = new THREE.CylinderGeometry(0.05, 0.05, b.distanceTo(apex), 5);
      g.translate(0, b.distanceTo(apex) / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), apex.clone().sub(b).normalize());
      g.applyQuaternion(q);
      g.translate(b.x, b.y, b.z);
      list.push(g);
    });
    const pend = (to: THREE.Vector3) => {
      const len = apex.distanceTo(to);
      const g = new THREE.CylinderGeometry(0.035, 0.035, len, 4);
      g.translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), to.clone().sub(apex).normalize());
      g.applyQuaternion(q);
      g.translate(apex.x, apex.y, apex.z);
      return g;
    };
    list.push(pend(new V(-jibLen * 0.62, 1.5, 0)));
    list.push(pend(new V(-jibLen * 0.98, 1.5, 0)));
    list.push(pend(new V(counterLen * 0.85, 1.3, 0)));
    return merge(list);
  }, [jibLen, counterLen]);
  const weights = useGeo(
    () => merge([boxAt(1.6, 1.1, 1.8, counterLen - 1.3, 0.0, 0), boxAt(1.6, 1.1, 1.8, counterLen - 3.0, 0.0, 0), boxAt(1.6, 1.1, 1.8, counterLen - 4.7, 0.0, 0)]),
    [counterLen],
  );

  useFrame(() => {
    const t = story.time;
    if (mastRef.current) {
      mastRef.current.scale.y = Math.max(0.001, rig.erect);
      mastRef.current.visible = rig.erect > 0.002;
    }
    if (topRef.current) {
      topRef.current.position.y = height * rig.erect;
      topRef.current.visible = rig.erect > 0.35;
    }
    if (jibRef.current) jibRef.current.rotation.y = rig.slew;
    if (trolley.current) trolley.current.position.x = -rig.trolleyX;
    if (pend.current) {
      // physically plausible hook swing: rotation.z = sin(time * 2) * 0.03
      pend.current.rotation.z = Math.sin(t * 2) * 0.03 * rig.swing;
      pend.current.rotation.x = Math.sin(t * 1.55 + 1.3) * 0.016 * rig.swing;
    }
    if (hook.current) {
      hook.current.position.y = -rig.cable;
      hook.current.rotation.y = rig.hookYaw;
    }
    const half = rig.cable / 2;
    if (rope1.current && rope2.current) {
      rope1.current.scale.set(1, rig.cable, 1);
      rope1.current.position.set(0.16, -half, 0.16);
      rope2.current.scale.set(1, rig.cable, 1);
      rope2.current.position.set(-0.16, -half, -0.16);
    }
    if (lamp.current) lamp.current.emissiveIntensity = Math.sin(t * 3) > 0.3 ? 3 : 0.1;
  });

  return (
    <group position={position} rotation-y={rotationY}>
      <group ref={mastRef}>
        <mesh geometry={mast} material={m.orange} castShadow />
      </group>
      <group ref={topRef} position={[0, height, 0]}>
        {/* slewing unit + operator cab */}
        <mesh position={[0, -0.25, 0]} castShadow material={m.steelDark}>
          <boxGeometry args={[2.6, 0.5, 2.6]} />
        </mesh>
        <group ref={jibRef}>
          <mesh geometry={jib} material={m.orange} castShadow position={[0, 0.5, 0]} />
          <mesh geometry={head} material={m.orange} castShadow position={[0, 1.2, 0]} />
          <mesh geometry={weights} material={m.concreteDark} castShadow position={[0, 0.6, 0]} />
          <mesh position={[1.9, 0.75, 1.6]} castShadow material={m.white}>
            <boxGeometry args={[1.5, 1.5, 1.3]} />
          </mesh>
          <mesh position={[1.9, 1.0, 2.26]} material={m.glassCab}>
            <boxGeometry args={[1.2, 0.8, 0.02]} />
          </mesh>
          {beacon && (
            <mesh position={[0, 7.6, 0]}>
              <sphereGeometry args={[0.22, 12, 12]} />
              <meshStandardMaterial ref={lamp} color="#ff2a1a" emissive="#ff2a1a" emissiveIntensity={2} />
            </mesh>
          )}
          <group ref={trolley} position={[-rig.trolleyX, 0.35, 0]}>
            <mesh material={m.steelDark} castShadow>
              <boxGeometry args={[1.5, 0.3, 1.1]} />
            </mesh>
            <group ref={pend} position={[0, -0.2, 0]}>
              <mesh ref={rope1} material={m.black}>
                <cylinderGeometry args={[0.045, 0.045, 1, 6]} />
              </mesh>
              <mesh ref={rope2} material={m.black}>
                <cylinderGeometry args={[0.045, 0.045, 1, 6]} />
              </mesh>
              <group ref={hook}>
                {/* hook block */}
                <mesh position={[0, 0, 0]} castShadow material={m.steelDark}>
                  <boxGeometry args={[0.7, 0.9, 0.5]} />
                </mesh>
                <mesh position={[0, 0.15, 0.27]} material={m.orange}>
                  <boxGeometry args={[0.62, 0.5, 0.04]} />
                </mesh>
                <mesh position={[0, 0.15, -0.27]} material={m.orange}>
                  <boxGeometry args={[0.62, 0.5, 0.04]} />
                </mesh>
                <mesh position={[0, -0.7, 0]} material={m.steel} castShadow>
                  <cylinderGeometry args={[0.07, 0.07, 0.5, 8]} />
                </mesh>
                <mesh position={[0, -1.02, 0]} rotation={[0, 0, Math.PI * 0.15]} material={m.steel} castShadow>
                  <torusGeometry args={[0.22, 0.06, 8, 20, Math.PI * 1.55]} />
                </mesh>
                {children}
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

/** Helper used by loads: two slings from the hook block down to pad eyes. */
export function Slings({ from, to }: { from: THREE.Vector3; to: THREE.Vector3[] }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const m = mats();
  useFrame(() => {
    to.forEach((t, i) => {
      const r = refs.current[i];
      if (r) placeBetween(r, from, t);
    });
  });
  return (
    <>
      {to.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          material={m.black}
        >
          <cylinderGeometry args={[0.04, 0.04, 1, 6]} />
        </mesh>
      ))}
    </>
  );
}
