import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DESK_TOP, type Spot } from './layout';
import { useSurface } from './surfaces';

/*
 * A jewelled dagger lying on the desk: a fullered steel blade, gilt
 * quillons that curl at the ends, a wire-bound leather grip, and gems set
 * in the guard and pommel that catch the light now and then.
 *
 * Modelled along +x (pommel at -x, point at +x), lying flat with the blade
 * face up. About 2.1 units from pommel to point before the 1.25x scale.
 */

const BLADE_START = -0.32;
const BLADE_LEN = 1.38;
const BLADE_W = 0.11; // half-width at the base

/** Blade outline: straight-sided, then a long taper to a sharp point. */
function bladeShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -BLADE_W);
  s.lineTo(BLADE_LEN * 0.55, -BLADE_W * 0.9);
  s.quadraticCurveTo(BLADE_LEN * 0.88, -BLADE_W * 0.7, BLADE_LEN, 0);
  s.quadraticCurveTo(BLADE_LEN * 0.88, BLADE_W * 0.7, BLADE_LEN * 0.55, BLADE_W * 0.9);
  s.lineTo(0, BLADE_W);
  s.closePath();
  return s;
}

/** A round brilliant cut: crown, girdle and a pointed pavilion. */
function gemGeometry(radius: number) {
  const pts = [
    new THREE.Vector2(0, -radius * 0.9),
    new THREE.Vector2(radius, -radius * 0.05),
    new THREE.Vector2(radius, radius * 0.05),
    new THREE.Vector2(radius * 0.62, radius * 0.42),
    new THREE.Vector2(0.0001, radius * 0.45),
  ];
  return new THREE.LatheGeometry(pts, 8).toNonIndexed();
}

const GEM_LG = gemGeometry(0.075);
const GEM_MD = gemGeometry(0.05);
const GEM_SM = gemGeometry(0.03);

const GOLD = { color: '#d9ae4f', metalness: 0.95, roughness: 0.25 } as const;

function Gem({ geometry, color, position, rotation = [0, 0, 0] as [number, number, number] }: { geometry: THREE.BufferGeometry; color: string; position: [number, number, number]; rotation?: [number, number, number] }) {
  return (
    <group position={position} rotation={rotation}>
      {/* the gold collet that holds the stone */}
      <mesh position={[0, -0.006, 0]}>
        <cylinderGeometry args={[(geometry === GEM_LG ? 0.075 : geometry === GEM_MD ? 0.05 : 0.03) * 1.18, (geometry === GEM_LG ? 0.075 : geometry === GEM_MD ? 0.05 : 0.03) * 1.05, 0.03, 16]} />
        <meshStandardMaterial {...GOLD} />
      </mesh>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial color={color} roughness={0.04} metalness={0.1} clearcoat={1} clearcoatRoughness={0.05} emissive={color} emissiveIntensity={0.45} flatShading envMapIntensity={2.5} />
      </mesh>
    </group>
  );
}

/** A four-point glint that flares on a gem every few seconds. */
function Glint({ position, phase }: { position: [number, number, number]; phase: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 ? 0.08 : 1;
      if (i === 0) s.moveTo(Math.sin(a) * r, Math.cos(a) * r);
      else s.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    }
    return new THREE.ShapeGeometry(s);
  }, []);
  useFrame((state) => {
    if (!ref.current) return;
    const t = (state.clock.elapsedTime + phase) % 5.5;
    const k = t < 0.5 ? Math.sin((t / 0.5) * Math.PI) : 0;
    ref.current.scale.setScalar(0.001 + 0.14 * k);
    ref.current.rotation.z = t * 1.5;
    ref.current.quaternion.copy(state.camera.quaternion);
  });
  return (
    <mesh ref={ref} geometry={geo} position={position}>
      <meshBasicMaterial color={[3, 2.8, 2.4]} toneMapped={false} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

export function JewelledDagger({ spot }: { spot: Spot }) {
  const leather = useSurface('brown_leather', [0.6, 2]);
  const blade = useMemo(() => {
    const geo = new THREE.ExtrudeGeometry(bladeShape(), { depth: 0.012, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.018, bevelSegments: 3, curveSegments: 24 });
    geo.translate(0, 0, -0.006);
    return geo;
  }, []);
  const quillons = useMemo(() => {
    // A shallow S along the guard, curling back towards the blade at each end.
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.1, 0, -0.42),
      new THREE.Vector3(0.0, 0, -0.38),
      new THREE.Vector3(-0.03, 0, -0.2),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.03, 0, 0.2),
      new THREE.Vector3(0.0, 0, 0.38),
      new THREE.Vector3(0.1, 0, 0.42),
    ]);
    return new THREE.TubeGeometry(curve, 64, 0.035, 10, false);
  }, []);
  const wire = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 9;
    for (let i = 0; i <= 200; i++) {
      const t = i / 200;
      const a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(-0.38 - t * 0.48, Math.cos(a) * 0.058, Math.sin(a) * 0.058));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.008, 5, false);
  }, []);

  return (
    <group position={[spot.x, DESK_TOP + 0.095, spot.z]} rotation={[0, spot.rotY, 0]} scale={1.25}>
      {/* lie slightly canted, resting on a quillon */}
      <group rotation={[0.12, 0, 0]}>
        {/* blade: polished steel, face up */}
        <mesh geometry={blade} position={[BLADE_START, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <meshStandardMaterial color="#7f8792" metalness={0.95} roughness={0.42} envMapIntensity={0.7} />
        </mesh>
        {/* the fuller: a darker groove down the middle of the blade */}
        <mesh position={[BLADE_START + BLADE_LEN * 0.33, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[BLADE_LEN * 0.55, 0.035]} />
          <meshStandardMaterial color="#8d95a0" metalness={1} roughness={0.3} />
        </mesh>
        {/* a little engraved rune near the guard */}
        <mesh position={[BLADE_START + 0.1, 0.027, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.025, 0.035, 6]} />
          <meshStandardMaterial {...GOLD} />
        </mesh>

        {/* guard: a central block with curling gilt quillons */}
        <mesh geometry={quillons} position={[BLADE_START - 0.02, 0, 0]} castShadow>
          <meshStandardMaterial {...GOLD} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[BLADE_START + 0.08, 0, s * 0.42]}>
            <sphereGeometry args={[0.045, 16, 12]} />
            <meshStandardMaterial {...GOLD} />
          </mesh>
        ))}
        <mesh position={[BLADE_START - 0.03, 0, 0]} castShadow>
          <boxGeometry args={[0.09, 0.085, 0.2]} />
          <meshStandardMaterial {...GOLD} />
        </mesh>
        <Gem geometry={GEM_MD} color="#1e8a4a" position={[BLADE_START - 0.03, 0.045, 0]} />
        {[-1, 1].map((s) => (
          <Gem key={s} geometry={GEM_SM} color="#2a5bd8" position={[BLADE_START - 0.03, 0.045, s * 0.075]} />
        ))}

        {/* grip: leather bound in twisted gold wire */}
        <mesh position={[-0.62, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.055, 0.06, 0.5, 20]} />
          <meshStandardMaterial {...leather} color="#9a3a2a" />
        </mesh>
        <mesh geometry={wire}>
          <meshStandardMaterial {...GOLD} />
        </mesh>
        {[-0.38, -0.87].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.072, 0.072, 0.04, 20]} />
            <meshStandardMaterial {...GOLD} />
          </mesh>
        ))}

        {/* pommel: a gilt cap holding a large ruby */}
        <mesh position={[-0.95, 0, 0]} castShadow>
          <sphereGeometry args={[0.1, 24, 16]} />
          <meshStandardMaterial {...GOLD} />
        </mesh>
        <Gem geometry={GEM_LG} color="#c0102a" position={[-0.97, 0.075, 0]} />
        <Gem geometry={GEM_SM} color="#7a2bc0" position={[-1.04, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} />

        <Glint position={[-0.97, 0.14, 0]} phase={0} />
        <Glint position={[BLADE_START - 0.03, 0.09, 0]} phase={2.2} />
        <Glint position={[BLADE_START + BLADE_LEN * 0.6, 0.04, 0.02]} phase={3.9} />
      </group>
    </group>
  );
}
