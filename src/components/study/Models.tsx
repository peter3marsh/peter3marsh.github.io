import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { DESK_TOP, wallZAt, type Spot, type StudyLayout } from './layout';

/*
 * CC0 models from Poly Haven (polyhaven.com), converted to meshopt-compressed
 * GLB with WebP textures. They are modelled in metres; this scene uses
 * roughly 10 cm per unit, scaled per object to sit right next to the books.
 */

const CANDLES = '/models/brass_candleholders.glb';
const GOBLETS = '/models/brass_goblets.glb';
const LANTERN = '/models/lantern_01.glb';

/** Deep-clone a node so each placement owns its transforms, and turn on shadows. */
function useNode(url: string, name: string) {
  const { nodes } = useGLTF(url);
  return useMemo(() => {
    const source = nodes[name];
    const clone = source.clone(true);
    clone.position.set(0, 0, 0);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return clone;
  }, [nodes, name]);
}

function flicker(t: number, seed: number) {
  return 0.82 + 0.1 * Math.sin(t * 11 + seed) * Math.sin(t * 6.7 + seed * 3) + 0.08 * Math.sin(t * 23 + seed * 5);
}

/** The big three-armed brass candelabra, lit. */
export function Candelabra({ spot, scale = 3.4 }: { spot: Spot; scale?: number }) {
  const node = useNode(CANDLES, 'brass_candleholder_03');
  const light = useRef<THREE.PointLight>(null);
  const flames = useRef<THREE.MeshStandardMaterial[]>([]);

  useEffect(() => {
    flames.current = [];
    node.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.name.includes('flame')) {
        const glow = mat.clone();
        glow.emissive = new THREE.Color(1, 0.55, 0.2);
        glow.emissiveMap = glow.map;
        glow.emissiveIntensity = 3.5;
        glow.toneMapped = false;
        glow.transparent = true;
        glow.depthWrite = false;
        mesh.material = glow;
        mesh.castShadow = false;
        flames.current.push(glow);
      }
    });
  }, [node]);

  useFrame((state) => {
    const f = flicker(state.clock.elapsedTime, 0.7);
    if (light.current) light.current.intensity = 12 * f * f;
    for (const m of flames.current) m.emissiveIntensity = 3.5 * f;
  });

  // The model's footprint runs from x -0.41 to 0.6 m; centre it on the spot.
  return (
    <group position={[spot.x, DESK_TOP, spot.z]} rotation={[0, spot.rotY, 0]}>
      <primitive object={node} scale={scale} position={[-0.1 * scale, 0, 0]} />
      <pointLight ref={light} position={[0, 0.86 * scale, 0.3]} color="#ffb061" distance={10} decay={1.6} />
    </group>
  );
}

export function Goblets({ spot }: { spot: Spot }) {
  const { scene } = useGLTF(GOBLETS);
  const group = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    return clone;
  }, [scene]);
  return (
    <group position={[spot.x, DESK_TOP, spot.z]} rotation={[0, spot.rotY, 0]}>
      <primitive object={group} scale={4.2} />
    </group>
  );
}

/** A small brass lantern on the window sill, glowing softly. */
export function SillLantern({ layout }: { layout: StudyLayout }) {
  const { scene } = useGLTF(LANTERN);
  const light = useRef<THREE.PointLight>(null);
  const group = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.name.toLowerCase().includes('glass')) {
        const glow = mat.clone();
        glow.emissive = new THREE.Color(1, 0.62, 0.28);
        glow.emissiveIntensity = 2.2;
        glow.toneMapped = false;
        mesh.material = glow;
        mesh.castShadow = false;
      }
    });
    return clone;
  }, [scene]);

  useFrame((state) => {
    if (light.current) light.current.intensity = 4 * flicker(state.clock.elapsedTime, 3.1);
  });

  const { x, bottom, width } = layout.window;
  const lx = x - width / 2 + 0.45;
  const z = wallZAt(layout, Math.abs(x) + width / 2 + 0.5) + 0.35;
  const scale = 7.5;
  return (
    <group position={[lx, bottom - 0.16, z]} rotation={[0, 0.5, 0]}>
      <primitive object={group} scale={scale} />
      <pointLight ref={light} position={[0, 0.1 * scale, 0.3]} color="#ffb36b" distance={6} decay={1.6} />
    </group>
  );
}

useGLTF.preload(CANDLES);
useGLTF.preload(GOBLETS);
useGLTF.preload(LANTERN);
