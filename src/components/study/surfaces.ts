import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

/** CC0 photo-scanned materials from Poly Haven, converted to WebP in public/textures. */
export type SurfaceName = 'castle_wall_slates' | 'wood_table_worn' | 'dark_wooden_planks' | 'brown_leather';

export interface Surface {
  map?: THREE.Texture;
  normalMap: THREE.Texture;
  /** ARM packs ambient occlusion (R), roughness (G) and metalness (B). */
  roughnessMap: THREE.Texture;
  aoMap: THREE.Texture;
}

const url = (name: SurfaceName, map: string) => `/textures/${name}_${map}.webp`;

/**
 * Load a surface and tile it. Each call gets its own texture copies (sharing
 * the decoded image) so different meshes can tile at different scales.
 */
export function useSurface(name: SurfaceName, repeat: [number, number], options: { color?: boolean; rotate?: boolean } = {}): Surface {
  const withColor = options.color !== false;
  const [diffuse, normal, arm] = useTexture([url(name, 'diffuse'), url(name, 'nor_gl'), url(name, 'arm')]);
  return useMemo(() => {
    const prep = (source: THREE.Texture, srgb: boolean) => {
      const t = source.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
      if (options.rotate) {
        t.center.set(0.5, 0.5);
        t.rotation = Math.PI / 2;
      }
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      return t;
    };
    const armTex = prep(arm, false);
    return {
      map: withColor ? prep(diffuse, true) : undefined,
      normalMap: prep(normal, false),
      roughnessMap: armTex,
      aoMap: armTex,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diffuse, normal, arm, repeat[0], repeat[1], withColor, options.rotate]);
}

export const SURFACE_URLS = (['castle_wall_slates', 'wood_table_worn', 'dark_wooden_planks', 'brown_leather'] as SurfaceName[]).flatMap((n) =>
  ['diffuse', 'nor_gl', 'arm'].map((m) => url(n, m)),
);
