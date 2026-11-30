import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DESK_TOP, type Spot } from './layout';

/* ------------------------------------------------------------------ */
/* Flame                                                               */
/* ------------------------------------------------------------------ */

/** Teardrop outline for a candle flame, as a lathe profile (radius, height). */
function teardrop(radius: number, height: number, segments = 14) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Round at the base, drawn out to a point at the tip.
    const r = radius * Math.sin(Math.PI * Math.pow(t, 0.62)) * (1 - t * 0.35);
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), t * height));
  }
  return new THREE.LatheGeometry(pts, 16);
}

const OUTER = teardrop(0.075, 0.32);
const INNER = teardrop(0.035, 0.13);
const HALO = new THREE.CanvasTexture(
  (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,190,110,0.28)');
      g.addColorStop(0.4, 'rgba(255,140,60,0.08)');
      g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }
    return c;
  })(),
);

/**
 * A living candle flame: it stretches, gutters and leans as if in a draught,
 * with a blue core at the wick and a soft halo. `light` adds a flickering
 * point light; keep those to a few per scene.
 */
export function Flame({ seed, light = false, scale = 1, intensity = 4.5 }: { seed: number; light?: boolean; scale?: number; intensity?: number }) {
  const body = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Sprite>(null);
  const glow = useRef<THREE.PointLight>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime + seed * 10;
    // Layered noise: a slow breath, a quicker flicker, and the odd gutter.
    const breath = Math.sin(t * 1.7) * 0.06;
    const flick = Math.sin(t * 13.1) * Math.sin(t * 7.3) * 0.12 + Math.sin(t * 29.7) * 0.05;
    const gutter = Math.max(0, Math.sin(t * 0.9) * Math.sin(t * 2.3) - 0.75) * 0.9;
    const f = 1 + breath + flick - gutter;
    if (body.current) {
      body.current.scale.set(scale * (1 - flick * 0.4), scale * f, scale * (1 - flick * 0.4));
      body.current.rotation.z = Math.sin(t * 2.1) * 0.08 + Math.sin(t * 5.3) * 0.04;
      body.current.rotation.x = Math.sin(t * 1.6 + 1) * 0.06;
    }
    if (halo.current) {
      const s = 0.7 * scale * (0.9 + f * 0.15);
      halo.current.scale.set(s, s, s);
    }
    if (glow.current) glow.current.intensity = intensity * f * f;
  });
  return (
    <group>
      <mesh position={[0, 0.02 * scale, 0]}>
        <cylinderGeometry args={[0.007 * scale, 0.009 * scale, 0.07 * scale, 6]} />
        <meshBasicMaterial color="#1a1208" />
      </mesh>
      <group ref={body} position={[0, 0.03 * scale, 0]}>
        <mesh geometry={OUTER}>
          <meshBasicMaterial color={[1.6, 0.72, 0.22]} toneMapped={false} transparent opacity={0.88} depthWrite={false} />
        </mesh>
        <mesh geometry={INNER} position={[0, 0.005, 0]}>
          <meshBasicMaterial color={[0.35, 0.55, 1.5]} toneMapped={false} transparent opacity={0.65} depthWrite={false} />
        </mesh>
      </group>
      <sprite ref={halo} position={[0, 0.15 * scale, 0]}>
        <spriteMaterial map={HALO} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      {light && <pointLight ref={glow} position={[0, 0.3 * scale, 0]} color="#ffb061" distance={8} decay={1.6} />}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Melting pillar candles                                              */
/* ------------------------------------------------------------------ */

function rand(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/**
 * A thick pillar that has burned down unevenly: a cratered, lipped top,
 * wax runs down the sides, and a puddle hardened round the foot.
 */
function useMeltedPillar(radius: number, height: number, seed: number) {
  return useMemo(() => {
    const r = rand(seed);
    const radial = 40;
    const rings = 28;
    const geo = new THREE.CylinderGeometry(radius, radius * 1.02, height, radial, rings, false);
    geo.translate(0, height / 2, 0);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    const lip = Array.from({ length: 6 }, () => r() * 0.35);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const a = Math.atan2(v.z, v.x);
      const d = Math.hypot(v.x, v.z);
      const atTop = v.y > height - 0.0001;
      // Uneven rim: higher in some places where the wax didn't melt.
      const rim = lip.reduce((acc, amp, k) => acc + amp * Math.sin(a * (k + 1) + k * 1.7), 0) * radius * 0.35;
      if (atTop) {
        // Crater: the centre has burned lower than the rim.
        const crater = Math.pow(1 - Math.min(1, d / radius), 1.5) * radius * 0.55;
        v.y = height + rim * (d / radius) - crater;
      } else if (v.y > height - radius * 0.4) {
        v.y += rim * ((v.y - (height - radius * 0.4)) / (radius * 0.4));
      }
      // Slight bulges where wax has run and set.
      const bulge = 1 + 0.025 * Math.sin(a * 5 + v.y * 9 + seed) + 0.015 * Math.sin(a * 11 - v.y * 5);
      if (!atTop || d > 0.0001) {
        v.x *= bulge;
        v.z *= bulge;
      }
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();

    // Runs of wax down the side, each a tapered capsule.
    const drips = Array.from({ length: 4 + Math.floor(r() * 3) }, () => {
      const a = r() * Math.PI * 2;
      const len = height * (0.15 + r() * 0.5);
      return { a, len, w: radius * (0.12 + r() * 0.1), y: height - len / 2 - radius * 0.05 };
    });
    return { body: geo, drips };
  }, [radius, height, seed]);
}

const WAX = { color: '#e9dbbb', roughness: 0.5, emissive: '#ffb766', emissiveIntensity: 0.04 } as const;

export function PillarCandle({ radius, height, seed, light = false }: { radius: number; height: number; seed: number; light?: boolean }) {
  const { body, drips } = useMeltedPillar(radius, height, seed);
  return (
    <group>
      <mesh geometry={body} castShadow receiveShadow>
        <meshStandardMaterial {...WAX} />
      </mesh>
      {drips.map((d, i) => (
        <mesh key={i} position={[Math.cos(d.a) * radius * 1.01, d.y, Math.sin(d.a) * radius * 1.01]} scale={[1, 1, 0.7]} rotation={[0, -d.a, 0]} castShadow>
          <capsuleGeometry args={[d.w, d.len, 4, 10]} />
          <meshStandardMaterial {...WAX} />
        </mesh>
      ))}
      {/* the puddle of wax hardened round the base */}
      <mesh position={[0, 0.012, 0]} scale={[1, 0.18, 1]} receiveShadow>
        <sphereGeometry args={[radius * 1.35, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial {...WAX} />
      </mesh>
      <group position={[0, height - radius * 0.45, 0]}>
        <Flame seed={seed} light={light} scale={1.15} />
      </group>
    </group>
  );
}

/** A small cluster of pillars at different heights. */
export function CandleGroup({ spot, compact }: { spot: Spot; compact: boolean }) {
  const s = compact ? 0.85 : 1;
  const candles = [
    { x: -0.35, z: 0.05, r: 0.27, h: 1.55, seed: 1, light: true },
    { x: 0.32, z: -0.18, r: 0.24, h: 1.05, seed: 2, light: false },
    { x: 0.15, z: 0.42, r: 0.2, h: 0.6, seed: 3, light: true },
  ];
  return (
    <group position={[spot.x, DESK_TOP, spot.z]} rotation={[0, spot.rotY, 0]} scale={s}>
      {candles.map((c) => (
        <group key={c.seed} position={[c.x, 0, c.z]}>
          <PillarCandle radius={c.r} height={c.h} seed={c.seed} light={c.light} />
        </group>
      ))}
    </group>
  );
}

/** A slim taper, as stuck on top of the skull. */
export function Taper({ height, radius = 0.085, seed, light = true }: { height: number; radius?: number; seed: number; light?: boolean }) {
  const drip = useMemo(() => new THREE.CapsuleGeometry(radius * 0.22, height * 0.35, 4, 8), [radius, height]);
  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.94, radius, height, 24]} />
        <meshStandardMaterial {...WAX} />
      </mesh>
      <mesh geometry={drip} position={[radius * 0.82, height * 0.72, 0.02]}>
        <meshStandardMaterial {...WAX} />
      </mesh>
      <group position={[0, height, 0]}>
        <Flame seed={seed} light={light} scale={0.8} />
      </group>
    </group>
  );
}
