import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { DESK_TOP, type Spot } from './layout';

/*
 * CC0 models from Poly Haven (polyhaven.com), converted to meshopt-compressed
 * GLB with WebP textures. They are modelled in metres; this scene uses
 * roughly 10 cm per unit, scaled per object to sit right next to the books.
 */

const GOBLETS = '/models/brass_goblets.glb';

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

useGLTF.preload(GOBLETS);
