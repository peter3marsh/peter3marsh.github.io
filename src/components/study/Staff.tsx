import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { FLOOR_Y, type StudyLayout } from './layout';
import { useSurface } from './surfaces';

/*
 * A gnarled wizard's staff: a twisting, knotted length of wood whose top
 * splits into roots that cradle a large glowing crystal.
 */

const LENGTH = 6.3;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** Wrap a tube around a curve, shaping its radius per ring and per angle. */
function organicTube(curve: THREE.Curve<THREE.Vector3>, segments: number, radial: number, radius: (t: number, a: number) => number) {
  const geo = new THREE.TubeGeometry(curve, segments, 1, radial, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const seg = Math.floor(i / (radial + 1));
    const k = i % (radial + 1);
    const t = seg / segments;
    const a = (k / radial) * Math.PI * 2;
    const c = curve.getPointAt(t);
    v.fromBufferAttribute(pos, i).sub(c).normalize().multiplyScalar(radius(t, a)).add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function useShaft() {
  return useMemo(() => {
    const r = seeded(11);
    // A gently wandering line rather than a lathe-straight pole.
    const pts = Array.from({ length: 12 }, (_, i) => {
      const t = i / 11;
      return new THREE.Vector3(Math.sin(t * 5.1) * 0.06 + (r() - 0.5) * 0.05, t * LENGTH, Math.cos(t * 3.7) * 0.05 + (r() - 0.5) * 0.05);
    });
    const curve = new THREE.CatmullRomCurve3(pts);
    const knots = [0.18, 0.41, 0.63, 0.8].map((t) => ({ t, a: r() * Math.PI * 2, s: 0.05 + r() * 0.04 }));
    const geo = organicTube(curve, 180, 20, (t, a) => {
      let rad = 0.19 - t * 0.05;
      // Twisting grain ridges that wind up the staff.
      rad += 0.012 * Math.sin(a * 4 + t * 38);
      rad += 0.008 * Math.sin(a * 7 - t * 61);
      // Knots where branches were cut away.
      for (const k of knots) {
        const d = (t - k.t) / 0.025;
        const facing = Math.max(0, Math.cos(a - k.a));
        rad += k.s * Math.exp(-d * d) * Math.pow(facing, 3);
      }
      // Flare into the roots at the top and a worn foot at the bottom.
      rad += 0.06 * Math.pow(Math.max(0, (t - 0.93) / 0.07), 2);
      rad -= 0.02 * Math.exp(-t * 40);
      return rad;
    });
    return { geo, top: curve.getPointAt(1) };
  }, []);
}

/** Roots curling up from the top of the shaft to hold the crystal. */
function useRoots(top: THREE.Vector3) {
  return useMemo(() => {
    const roots: THREE.BufferGeometry[] = [];
    const count = 5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.3;
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const curve = new THREE.CatmullRomCurve3([
        top.clone().add(new THREE.Vector3(0, -0.1, 0)),
        top.clone().addScaledVector(out, 0.14).add(new THREE.Vector3(0, 0.12, 0)),
        top.clone().addScaledVector(out, 0.3).add(new THREE.Vector3(0, 0.42, 0)),
        top.clone().addScaledVector(out, 0.27).add(new THREE.Vector3(0, 0.78, 0)),
        top.clone().addScaledVector(out, 0.12).add(new THREE.Vector3(0, 1.0, 0)),
      ]);
      roots.push(organicTube(curve, 40, 8, (t) => 0.05 * (1 - t * 0.85) + 0.006 * Math.sin(t * 30 + i)));
    }
    return roots;
  }, [top]);
}

/** A long hexagonal crystal with pointed ends, cut with flat facets. */
function crystalGeometry(radius: number, height: number, sides = 6) {
  const pts = [
    new THREE.Vector2(0, -height * 0.5),
    new THREE.Vector2(radius * 0.85, -height * 0.28),
    new THREE.Vector2(radius, -height * 0.12),
    new THREE.Vector2(radius * 0.95, height * 0.22),
    new THREE.Vector2(0, height * 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, sides);
  return geo.toNonIndexed();
}

const CRYSTAL = crystalGeometry(0.24, 0.95);
const SHARD = crystalGeometry(0.09, 0.42, 5);

export function WizardStaff({ layout }: { layout: StudyLayout }) {
  const staff = layout.decor.staff;
  const { geo: shaft, top } = useShaft();
  const roots = useRoots(top);
  const bark = useSurface('dark_wooden_planks', [0.4, 4], { rotate: true });
  const crystalMat = useRef<THREE.MeshStandardMaterial>(null);
  const core = useRef<THREE.MeshBasicMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const crystal = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const pulse = 0.75 + 0.25 * Math.sin(t * 1.3) + 0.08 * Math.sin(t * 4.7);
    if (crystalMat.current) crystalMat.current.emissiveIntensity = 0.9 * pulse;
    if (core.current) core.current.color.setRGB(0.9 * pulse, 2.2 * pulse, 2.6 * pulse);
    if (light.current) light.current.intensity = 7 * pulse;
    if (crystal.current) crystal.current.rotation.y = t * 0.25;
  });

  if (!staff) return null;
  const woodProps = { ...bark, color: '#b08458' };
  const head = top.clone().add(new THREE.Vector3(0, 0.62, 0));

  return (
    <group position={[staff.x, FLOOR_Y, staff.z]} rotation={[-0.08, 0, -0.1]}>
      <mesh geometry={shaft} castShadow receiveShadow>
        <meshStandardMaterial {...woodProps} />
      </mesh>
      {roots.map((g, i) => (
        <mesh key={i} geometry={g} castShadow>
          <meshStandardMaterial {...woodProps} />
        </mesh>
      ))}
      <group ref={crystal} position={head.toArray()}>
        <mesh geometry={CRYSTAL}>
          <meshStandardMaterial
            ref={crystalMat}
            color="#7fe0ff"
            emissive="#36b8ff"
            roughness={0.12}
            metalness={0.1}
            transparent
            opacity={0.82}
            flatShading
            toneMapped={false}
          />
        </mesh>
        {/* a bright core that shows through the facets */}
        <mesh scale={[0.11, 0.3, 0.11]}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial ref={core} toneMapped={false} transparent opacity={0.85} />
        </mesh>
        {[0, 2.1, 4.2].map((a, i) => (
          <mesh key={i} geometry={SHARD} position={[Math.cos(a) * 0.2, -0.32, Math.sin(a) * 0.2]} rotation={[Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6]}>
            <meshStandardMaterial color="#9fe9ff" emissive="#2aa8ff" emissiveIntensity={0.7} roughness={0.15} transparent opacity={0.85} flatShading toneMapped={false} />
          </mesh>
        ))}
      </group>
      <Sparkles count={16} scale={[0.9, 1.2, 0.9]} position={head.toArray()} size={2.5} speed={0.4} color="#8fe8ff" opacity={0.8} />
      <pointLight ref={light} position={[head.x, head.y, head.z + 0.35]} distance={8} color="#6fd6ff" decay={1.6} />
    </group>
  );
}
