import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DESK_TOP, type Spot } from './layout';
import { useSurface } from './surfaces';

/*
 * A floppy wizard's hat: a wavy, drooping brim, a tall crumpled cone that
 * slumps over near the tip, a gilt band with a crescent-moon clasp, and
 * embroidered stars that twinkle.
 */

const BRIM_R = 0.85;
const CONE_H = 1.75;
const CONE_R = 0.48;

function smooth(e0: number, e1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Centre line of the cone: straight at the base, slumping over at the tip. */
const SPINE = new THREE.CatmullRomCurve3(
  Array.from({ length: 14 }, (_, i) => {
    const t = i / 13;
    const slump = Math.pow(smooth(0.45, 1, t), 1.6);
    return new THREE.Vector3(slump * 0.62, t * CONE_H - slump * 0.32, -slump * 0.12);
  }),
);

function coneRadius(t: number) {
  return CONE_R * Math.pow(1 - t, 0.9) + 0.012;
}

function useCone() {
  return useMemo(() => {
    const tubular = 64;
    const radial = 32;
    const geo = new THREE.TubeGeometry(SPINE, tubular, 1, radial, false);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const seg = Math.floor(i / (radial + 1));
      const k = i % (radial + 1);
      const t = seg / tubular;
      const a = (k / radial) * Math.PI * 2;
      const c = SPINE.getPointAt(t);
      v.fromBufferAttribute(pos, i).sub(c).normalize();
      // Soft vertical creases and the odd dent where the felt has crumpled.
      const crease = 1 + 0.05 * Math.sin(a * 5 + t * 6) * smooth(0.1, 0.5, t) + 0.035 * Math.sin(a * 9 - t * 14);
      const kink = 1 - 0.12 * Math.exp(-Math.pow((t - 0.62) / 0.05, 2)) * (0.5 + 0.5 * Math.cos(a - 0.6));
      v.multiplyScalar(coneRadius(t) * crease * kink).add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
}

function useBrim() {
  return useMemo(() => {
    const geo = new THREE.RingGeometry(CONE_R * 0.92, BRIM_R, 96, 8);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const r = Math.hypot(v.x, v.z);
      const a = Math.atan2(v.z, v.x);
      const out = (r - CONE_R) / (BRIM_R - CONE_R);
      // Droops towards the edge, with a lazy wave round the rim.
      v.y = -0.1 * out * out + 0.05 * Math.sin(a * 3 + 0.5) * out + 0.025 * Math.sin(a * 7) * out;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
}

function starShape(outer: number, inner: number, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 ? inner : outer;
    if (i === 0) s.moveTo(Math.sin(a) * r, Math.cos(a) * r);
    else s.lineTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  s.closePath();
  return s;
}

const STAR = new THREE.ShapeGeometry(starShape(1, 0.42), 1);
const SPARKLE = new THREE.ShapeGeometry(starShape(1, 0.18, 4), 1);
const MOON = (() => {
  const s = new THREE.Shape();
  s.absarc(0, 0, 1, Math.PI * 0.2, Math.PI * 1.8, false);
  s.absarc(0.38, 0, 0.78, Math.PI * 1.75, Math.PI * 0.25, true);
  return new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 24 });
})();

interface Embroidery {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  size: number;
  spin: number;
  kind: 'star' | 'sparkle';
  gold: boolean;
  phase: number;
}

/** Scatter stars over the cone and brim, each lying flat on the felt. */
function useEmbroidery(): Embroidery[] {
  return useMemo(() => {
    let seed = 7;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const out: Embroidery[] = [];
    // On the cone, biased to the side facing the room.
    for (let i = 0; i < 22; i++) {
      const t = 0.08 + rand() * 0.72;
      const a = -Math.PI * 0.95 + rand() * Math.PI * 1.9 + Math.PI / 2;
      const c = SPINE.getPointAt(t);
      const tangent = SPINE.getTangentAt(t);
      const side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const normal = side.sub(tangent.clone().multiplyScalar(side.dot(tangent))).normalize();
      const position = c.clone().addScaledVector(normal, coneRadius(t) * 1.04 + 0.004);
      out.push({ position, normal, size: 0.035 + rand() * 0.05 * (1 - t * 0.6), spin: rand() * Math.PI, kind: rand() > 0.3 ? 'star' : 'sparkle', gold: rand() > 0.35, phase: rand() * 10 });
    }
    // On the brim.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rand() * 0.3;
      const r = CONE_R + 0.1 + rand() * (BRIM_R - CONE_R - 0.18);
      const out01 = (r - CONE_R) / (BRIM_R - CONE_R);
      const y = -0.1 * out01 * out01 + 0.05 * Math.sin(a * 3 + 0.5) * out01 + 0.025 * Math.sin(a * 7) * out01 + 0.006;
      out.push({ position: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), normal: new THREE.Vector3(0, 1, 0), size: 0.03 + rand() * 0.035, spin: rand() * Math.PI, kind: rand() > 0.4 ? 'star' : 'sparkle', gold: rand() > 0.4, phase: rand() * 10 });
    }
    return out;
  }, []);
}

function Twinkle({ e }: { e: Embroidery }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const base = e.gold ? [2.4, 1.85, 0.6] : [1.5, 1.8, 2.6];
  const quaternion = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), e.normal), [e.normal]);
  useFrame((state) => {
    if (!mat.current) return;
    const t = state.clock.elapsedTime;
    const k = 0.65 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(t * (1.1 + e.phase * 0.15) + e.phase), 3);
    mat.current.color.setRGB(base[0] * k, base[1] * k, base[2] * k);
  });
  return (
    <group position={e.position} quaternion={quaternion}>
      <mesh geometry={e.kind === 'star' ? STAR : SPARKLE} scale={e.size} rotation={[0, 0, e.spin]}>
        <meshBasicMaterial ref={mat} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function WizardHat({ spot }: { spot: Spot }) {
  const cone = useCone();
  const brim = useBrim();
  const stars = useEmbroidery();
  const fabric = useSurface('brown_leather', [4, 4], { color: false });
  const felt = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3b2f9a',
        roughness: 0.92,
        normalMap: fabric.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        aoMap: fabric.aoMap,
        side: THREE.DoubleSide,
        // A faint violet sheen in the folds, like velvet catching candlelight.
        emissive: new THREE.Color('#2a1460'),
        emissiveIntensity: 0.35,
      }),
    [fabric],
  );
  const gold = { color: '#d8b04f', metalness: 0.9, roughness: 0.28 } as const;

  return (
    <group position={[spot.x, DESK_TOP + 0.1, spot.z]} rotation={[0, spot.rotY, 0]}>
      <mesh geometry={brim} material={felt} castShadow receiveShadow />
      <mesh geometry={cone} material={felt} castShadow />
      {/* gilt band with a raised trim either side */}
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[CONE_R * 0.99, CONE_R * 1.01, 0.16, 48, 1, true]} />
        <meshStandardMaterial color="#6b1f3a" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      {[0.015, 0.165].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[CONE_R * (1.02 - y * 0.12), 0.014, 8, 64]} />
          <meshStandardMaterial {...gold} />
        </mesh>
      ))}
      {/* crescent-moon clasp on the band, facing the room */}
      <group position={[0, 0.09, CONE_R + 0.02]}>
        <mesh geometry={MOON} scale={0.085} rotation={[0, 0, 0.5]}>
          <meshStandardMaterial {...gold} emissive="#ffcf6a" emissiveIntensity={0.4} />
        </mesh>
      </group>
      {stars.map((e, i) => (
        <Twinkle key={i} e={e} />
      ))}
      {/* a little gold star hanging from the drooping tip */}
      <group position={SPINE.getPointAt(1).toArray()}>
        <mesh position={[0, -0.09, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.16, 4]} />
          <meshStandardMaterial {...gold} />
        </mesh>
        <mesh position={[0, -0.2, 0]} geometry={STAR} scale={0.07}>
          <meshBasicMaterial color={[2.6, 2.0, 0.7]} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}
