import * as THREE from "three";
import { asphaltTexture, concreteTexture, formworkTexture, marbleTexture } from "./textures";

function build() {
  const concreteMap = concreteTexture(512);
  concreteMap.repeat.set(1, 1);
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const asphalt = asphaltTexture(512);
  asphalt.repeat.set(8, 8);
  const marble = marbleTexture(512);
  marble.repeat.set(6, 4);
  return {
    concrete: std({ map: concreteMap, color: "#e6e2d8", roughness: 0.92 }),
    lot: std({ map: concreteMap, color: "#b9b09f", roughness: 1 }),
    concreteDark: std({ map: concreteMap, color: "#8f8c86", roughness: 0.95 }),
    concreteWall: std({ map: formworkTexture(), color: "#e9e5db", roughness: 0.95 }),
    asphalt: std({ map: asphalt, color: "#bdbdbd", roughness: 0.92 }),
    steel: std({ color: "#cfd3d8", metalness: 1, roughness: 0.26, envMapIntensity: 1.3 }),
    steelDark: std({ color: "#62666d", metalness: 0.9, roughness: 0.42 }),
    chrome: std({ color: "#f4f6f8", metalness: 1, roughness: 0.1 }),
    orange: std({ color: "#FF6A00", roughness: 0.36, metalness: 0.4, envMapIntensity: 1.25 }),
    orangeEmissive: new THREE.MeshStandardMaterial({ color: "#FF6A00", emissive: "#FF6A00", emissiveIntensity: 1.4 }),
    black: std({ color: "#141517", roughness: 0.26, metalness: 0.6, envMapIntensity: 1.5 }),
    blackMatte: std({ color: "#171717", roughness: 0.8, metalness: 0.1 }),
    rubber: std({ color: "#141414", roughness: 0.96 }),
    white: std({ color: "#f1efe9", roughness: 0.55 }),
    glass: std({ color: "#6a8ea6", metalness: 0.8, roughness: 0.04, transparent: true, opacity: 0.5, envMapIntensity: 2.4, depthWrite: false }),
    glassCab: std({ color: "#1a2630", metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.7, envMapIntensity: 1.8 }),
    marble: std({ map: marble, color: "#ffffff", roughness: 0.18, metalness: 0.05 }),
    wood: std({ color: "#7a5a3a", roughness: 0.7 }),
    fabric: std({ color: "#3a3a3c", roughness: 1 }),
    fabricLight: std({ color: "#b9b4a8", roughness: 1 }),
    plant: std({ color: "#3d6b3a", roughness: 0.9 }),
    skin: std({ color: "#c68e6a", roughness: 0.7 }),
    yellow: std({ color: "#f2c230", roughness: 0.5 }),
    hiVis: std({ color: "#FF6A00", roughness: 0.6, emissive: "#FF6A00", emissiveIntensity: 0.15 }),
    reflective: std({ color: "#d8d8d8", roughness: 0.3, metalness: 0.5 }),
    headlight: new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#fff3d6", emissiveIntensity: 2.2 }),
    soil: std({ color: "#6b5640", roughness: 1 }),
    grass: std({ color: "#7d8a63", roughness: 1 }),
  };
}

let cache: ReturnType<typeof build> | null = null;
export const mats = () => (cache ??= build());
