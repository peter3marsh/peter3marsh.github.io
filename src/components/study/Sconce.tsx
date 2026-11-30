import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TOWER_RADIUS, wallZAt, type StudyLayout } from './layout';
import { PillarCandle } from './Candles';
import { useSurface } from './surfaces';

/*
 * A hand-forged iron wall sconce: a gothic backplate with a raised rim and
 * rivets, curling scrollwork, and two arms each holding a drip pan and a
 * melting candle.
 */

function gothicPlate(width: number, height: number) {
  const w = width / 2;
  const s = new THREE.Shape();
  s.moveTo(0, -height / 2);
  s.quadraticCurveTo(w * 0.9, -height * 0.38, w, -height * 0.12);
  s.lineTo(w, height * 0.18);
  s.quadraticCurveTo(w, height * 0.42, 0, height / 2);
  s.quadraticCurveTo(-w, height * 0.42, -w, height * 0.18);
  s.lineTo(-w, -height * 0.12);
  s.quadraticCurveTo(-w * 0.9, -height * 0.38, 0, -height / 2);
  return s;
}

/** A flat spiral, the classic blacksmith's scroll. */
function scrollCurve(turns: number, r0: number, r1: number, flip = 1) {
  const pts: THREE.Vector3[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    const r = r0 + (r1 - r0) * t;
    pts.push(new THREE.Vector3(flip * Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  return new THREE.CatmullRomCurve3(pts);
}

export function WallSconce({ layout }: { layout: StudyLayout }) {
  const hammered = useSurface('brown_leather', [2, 2], { color: false });
  const light = useRef<THREE.PointLight>(null);
  const { x, y } = layout.sconce;
  const z = wallZAt(layout, x);
  const centerZ = layout.wallZ + TOWER_RADIUS;
  const rotY = Math.atan2(-x, centerZ - z);

  const plate = useMemo(() => new THREE.ExtrudeGeometry(gothicPlate(0.62, 1.3), { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 24 }), []);
  const rim = useMemo(() => {
    const pts = gothicPlate(0.52, 1.18).getPoints(64).map((p) => new THREE.Vector3(p.x, p.y, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 0.018, 6, true);
  }, []);
  const scrolls = useMemo(
    () => [
      { geo: new THREE.TubeGeometry(scrollCurve(1.4, 0.03, 0.15), 80, 0.016, 6, false), pos: [-0.17, 0.42, 0.09] as const, rot: 0 },
      { geo: new THREE.TubeGeometry(scrollCurve(1.4, 0.03, 0.15, -1), 80, 0.016, 6, false), pos: [0.17, 0.42, 0.09] as const, rot: 0 },
      { geo: new THREE.TubeGeometry(scrollCurve(1.2, 0.025, 0.12), 60, 0.014, 6, false), pos: [-0.12, -0.4, 0.09] as const, rot: Math.PI },
      { geo: new THREE.TubeGeometry(scrollCurve(1.2, 0.025, 0.12, -1), 60, 0.014, 6, false), pos: [0.12, -0.4, 0.09] as const, rot: Math.PI },
    ],
    [],
  );
  // Each arm leaves the plate, swoops down and out, and turns up to the pan.
  const arms = useMemo(
    () =>
      [-1, 1].map((side) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.06, -0.05, 0.08),
          new THREE.Vector3(side * 0.22, -0.22, 0.32),
          new THREE.Vector3(side * 0.48, -0.16, 0.5),
          new THREE.Vector3(side * 0.58, 0.05, 0.52),
        ]);
        const end = curve.getPointAt(1);
        const tube = new THREE.TubeGeometry(curve, 48, 0.026, 8, false);
        return { side, tube, end };
      }),
    [],
  );
  const pan = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.2, 0.0],
          [0.26, 0.05],
          [0.27, 0.08],
          [0.25, 0.06],
          [0.19, 0.03],
          [0, 0.03],
        ].map(([px, py]) => new THREE.Vector2(px, py)),
        32,
      ),
    [],
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const f = 0.85 + 0.08 * Math.sin(t * 9.3) * Math.sin(t * 4.1) + 0.05 * Math.sin(t * 17.7) + 0.04 * Math.sin(t * 1.3);
    if (light.current) light.current.intensity = 14 * f * f;
  });

  const iron = { color: '#2e2a27', metalness: 0.85, roughness: 0.6, normalMap: hammered.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) };

  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]} scale={layout.compact ? 0.95 : 1.45}>
      <mesh geometry={plate} position={[0, 0, 0.005]} castShadow receiveShadow>
        <meshStandardMaterial {...iron} />
      </mesh>
      <mesh geometry={rim} position={[0, 0, 0.085]}>
        <meshStandardMaterial {...iron} roughness={0.45} />
      </mesh>
      {[
        [0, 0.5],
        [0, -0.5],
        [-0.22, 0],
        [0.22, 0],
      ].map(([rx, ry], i) => (
        <mesh key={i} position={[rx, ry, 0.09]}>
          <sphereGeometry args={[0.028, 10, 8]} />
          <meshStandardMaterial {...iron} roughness={0.4} />
        </mesh>
      ))}
      {scrolls.map((s, i) => (
        <mesh key={i} geometry={s.geo} position={s.pos} rotation={[0, 0, s.rot]}>
          <meshStandardMaterial {...iron} />
        </mesh>
      ))}
      {/* a central boss where the arms meet the plate */}
      <mesh position={[0, -0.05, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.08, 16]} />
        <meshStandardMaterial {...iron} />
      </mesh>
      {arms.map(({ side, tube, end }) => (
        <group key={side}>
          <mesh geometry={tube} castShadow>
            <meshStandardMaterial {...iron} />
          </mesh>
          <group position={[end.x, end.y, end.z]}>
            <mesh geometry={pan} castShadow receiveShadow>
              <meshStandardMaterial {...iron} roughness={0.5} />
            </mesh>
            <group position={[0, 0.03, 0]}>
              <PillarCandle radius={0.12} height={side < 0 ? 0.55 : 0.4} seed={side < 0 ? 21 : 34} />
            </group>
          </group>
        </group>
      ))}
      <pointLight ref={light} position={[0, 0.55, 0.65]} color="#ffad5e" distance={12} decay={1.5} />
    </group>
  );
}
