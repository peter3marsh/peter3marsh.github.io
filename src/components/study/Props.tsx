import { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import * as THREE from 'three';
import { DESK_TOP, FLOOR_Y, type Spot, type StudyLayout } from './layout';
import { Goblets } from './Models';
import { CandleGroup } from './Candles';
import { WallTorch } from './Torch';
import { useSurface } from './surfaces';

/* Decor only: nothing here is a link, so nothing here reacts to the pointer. */

const BRASS = <meshStandardMaterial color="#a8823f" metalness={0.85} roughness={0.35} />;

function at(spot: Spot): { position: [number, number, number]; rotation: [number, number, number] } {
  return { position: [spot.x, DESK_TOP + (spot.y ?? 0), spot.z], rotation: [0, spot.rotY, 0] };
}

/* ------------------------------------------------------------------ */
/* Skull                                                               */
/* ------------------------------------------------------------------ */

/**
 * "Old Skull" by Vrav (CC BY-SA 3.0, opengameart.org/content/old-skull): a
 * low-poly mesh whose detail lives in baked normal and gloss maps.
 */
function Skull({ spot }: { spot: Spot }) {
  const obj = useLoader(OBJLoader, '/models/old-skull/skull.obj');
  const [diffuse, normal, roughness] = useTexture(['/models/old-skull/skull_diffuse.webp', '/models/old-skull/skull_normal.webp', '/models/old-skull/skull_roughness.webp']);
  const mesh = useMemo(() => {
    diffuse.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({ map: diffuse, normalMap: normal, roughnessMap: roughness, color: new THREE.Color(1.25, 1.2, 1.12) });
    const clone = obj.clone(true);
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = material;
      m.castShadow = true;
      m.receiveShadow = true;
    });
    return clone;
  }, [obj, diffuse, normal, roughness]);
  return (
    <group {...at(spot)}>
      <primitive object={mesh} scale={SKULL.scale} rotation={SKULL.rotation} position={SKULL.offset} />
    </group>
  );
}

// The model is ~6.5 units long, faces +z, and sits with its base around y = -3.2.
const SKULL = { scale: 0.24, rotation: [0, 0, 0] as [number, number, number], offset: [0, 3.17 * 0.24, 0] as [number, number, number] };

/* ------------------------------------------------------------------ */
/* Potions                                                             */
/* ------------------------------------------------------------------ */

function lathe(points: [number, number][], segments = 32) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
}

const BOTTLES: { profile: [number, number][]; liquid: [number, number, number]; fill: number; x: number; z: number }[] = [
  { profile: [[0, 0], [0.22, 0], [0.24, 0.05], [0.24, 0.5], [0.12, 0.62], [0.07, 0.68], [0.07, 0.86], [0, 0.86]], liquid: [0.4, 1.6, 0.9], fill: 0.62, x: -0.45, z: 0 },
  { profile: [[0, 0], [0.3, 0], [0.34, 0.12], [0.3, 0.36], [0.16, 0.48], [0.07, 0.54], [0.07, 0.76], [0, 0.76]], liquid: [1.8, 0.35, 1.5], fill: 0.5, x: 0.15, z: 0.1 },
  { profile: [[0, 0], [0.15, 0], [0.16, 0.04], [0.16, 0.78], [0.08, 0.88], [0.06, 1.05], [0, 1.05]], liquid: [0.35, 0.8, 1.9], fill: 0.7, x: 0.62, z: -0.12 },
  { profile: [[0, 0], [0.19, 0], [0.2, 0.3], [0.08, 0.4], [0.06, 0.52], [0, 0.52]], liquid: [1.9, 1.1, 0.25], fill: 0.55, x: -0.05, z: -0.38 },
];

function Bottle({ profile, liquid, fill, seed }: { profile: [number, number][]; liquid: [number, number, number]; fill: number; seed: number }) {
  const glass = useMemo(() => lathe(profile), [profile]);
  const height = profile[profile.length - 1][1];
  const liquidGeo = useMemo(() => {
    const top = height * fill;
    const inner = profile.filter(([, y]) => y <= top).map(([x, y]) => [Math.max(0, x - 0.025), Math.max(0.01, y)] as [number, number]);
    inner.push([0, top]);
    return lathe(inner);
  }, [profile, fill, height]);
  const liquidMat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((state) => {
    if (liquidMat.current) liquidMat.current.emissiveIntensity = 0.8 + 0.25 * Math.sin(state.clock.elapsedTime * 1.3 + seed);
  });
  const neckR = profile[profile.length - 2][0];
  // Find the widest straight stretch of the body for the label.
  const label = useMemo(() => {
    let best = { y: height * 0.3, r: profile[1][0], h: height * 0.2 };
    for (let k = 1; k < profile.length - 1; k++) {
      const [x0, y0] = profile[k];
      const [x1, y1] = profile[k + 1];
      if (Math.abs(x1 - x0) < 0.02 && y1 - y0 > 0.15) best = { y: (y0 + y1) / 2, r: Math.max(x0, x1) + 0.004, h: Math.min(0.28, (y1 - y0) * 0.6) };
    }
    return best;
  }, [profile, height]);
  const waxColor = ['#8c1c1c', '#1f3d6b', '#2f5a2a', '#6b3a8c'][Math.round(seed / 1.7) % 4];
  return (
    <group>
      <mesh geometry={liquidGeo}>
        <meshStandardMaterial ref={liquidMat} color={new THREE.Color(...liquid).multiplyScalar(0.35)} emissive={new THREE.Color(...liquid)} emissiveIntensity={0.9} roughness={0.3} toneMapped={false} />
      </mesh>
      <mesh geometry={glass} castShadow>
        <meshStandardMaterial color="#cfe3ff" transparent opacity={0.22} roughness={0.05} metalness={0.1} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, height + 0.03, 0]}>
        <cylinderGeometry args={[neckR * 1.05, neckR * 0.9, 0.12, 12]} />
        <meshStandardMaterial color="#8a6440" roughness={0.9} />
      </mesh>
      {/* wax seal over the cork, with a drip */}
      <mesh position={[0, height + 0.1, 0]} scale={[1, 0.45, 1]}>
        <sphereGeometry args={[neckR * 1.25, 16, 10]} />
        <meshStandardMaterial color={waxColor} roughness={0.35} />
      </mesh>
      <mesh position={[neckR * 0.95, height + 0.02, 0.01]}>
        <capsuleGeometry args={[neckR * 0.25, 0.08, 4, 8]} />
        <meshStandardMaterial color={waxColor} roughness={0.35} />
      </mesh>
      {/* twine round the neck */}
      <mesh position={[0, height - 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[neckR * 1.05, 0.012, 6, 24]} />
        <meshStandardMaterial color="#b49b6c" roughness={0.95} />
      </mesh>
      {/* a parchment label wrapped part way round the body */}
      <mesh position={[0, label.y, 0]} rotation={[0, seed, 0]}>
        <cylinderGeometry args={[label.r, label.r, label.h, 32, 1, true, -0.9, 1.8]} />
        <meshStandardMaterial color="#e3d3a8" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, label.y, 0]} rotation={[0, seed, 0]}>
        <cylinderGeometry args={[label.r + 0.002, label.r + 0.002, label.h * 0.12, 32, 1, true, -0.7, 1.4]} />
        <meshStandardMaterial color="#5a2a1c" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Potions({ spot }: { spot: Spot }) {
  return (
    <group {...at(spot)}>
      {/* a little two-tier rack */}
      <mesh position={[0.08, 0.04, -0.12]} castShadow receiveShadow>
        <boxGeometry args={[1.7, 0.08, 1.0]} />
        <meshStandardMaterial color="#3a2414" roughness={0.8} />
      </mesh>
      {BOTTLES.map((b, i) => (
        <group key={i} position={[b.x, 0.08, b.z]}>
          <Bottle profile={b.profile} liquid={b.liquid} fill={b.fill} seed={i * 1.7} />
        </group>
      ))}
      <pointLight position={[0.1, 0.5, 0.3]} intensity={2.2} distance={3} color="#8fd0ff" />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Flute, inkpot and quill, hat, staff                                 */
/* ------------------------------------------------------------------ */

function Flute({ spot }: { spot: Spot }) {
  const silver = <meshStandardMaterial color="#d9dde2" metalness={1} roughness={0.2} />;
  return (
    <group {...at(spot)}>
      <group position={[0, 0.07, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.055, 0.055, 2.6, 24]} />
          {silver}
        </mesh>
        <mesh position={[0, 1.18, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.12, 24]} />
          {silver}
        </mesh>
        {/* lip plate */}
        <mesh position={[0.05, 0.98, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.6]}>
          <cylinderGeometry args={[0.06, 0.06, 0.02, 20]} />
          {silver}
        </mesh>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i} position={[0.05, -0.85 + i * 0.16, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.036, 0.036, 0.02, 16]} />
            <meshStandardMaterial color="#c5cad0" metalness={1} roughness={0.3} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function InkpotAndQuill({ spot }: { spot: Spot }) {
  const feather = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.16, 0.5, 0.04, 1.1);
    s.quadraticCurveTo(-0.02, 0.6, 0, 0);
    return new THREE.ShapeGeometry(s, 12);
  }, []);
  return (
    <group {...at(spot)}>
      <mesh position={[0, 0.16, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.24, 0.32, 24]} />
        <meshStandardMaterial color="#141a26" roughness={0.15} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.09, 0.11, 0.06, 16]} />
        {BRASS}
      </mesh>
      <group position={[0.02, 0.32, 0]} rotation={[0.25, 0, -0.35]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.012, 0.008, 0.6, 8]} />
          <meshStandardMaterial color="#e8e0cc" roughness={0.6} />
        </mesh>
        <mesh geometry={feather} position={[0, 0.2, 0]} castShadow>
          <meshStandardMaterial color="#e9e2d0" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

function WizardHat({ spot }: { spot: Spot }) {
  // A cone that slumps over near the tip, built as a bent tube of rings.
  const cone = useMemo(() => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const bend = Math.pow(t, 2.4) * 0.55;
      points.push(new THREE.Vector3(bend, t * 1.45, 0));
    }
    const path = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(path, 40, 1, 24, false);
    // Taper the tube from 0.55 at the brim to a point.
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const seg = Math.floor(i / 25) / 40;
      const center = path.getPoint(seg);
      const r = 0.55 * (1 - seg) + 0.01;
      v.sub(center).normalize().multiplyScalar(r).add(center);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
  // Borrow the leather scan's relief, softened, for a brushed-felt surface.
  const fabric = useSurface('brown_leather', [3, 3], { color: false });
  const felt = <meshStandardMaterial color="#34307a" roughness={0.95} normalMap={fabric.normalMap} normalScale={new THREE.Vector2(0.6, 0.6)} aoMap={fabric.aoMap} />;
  return (
    <group {...at(spot)}>
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.05, 1.1, 0.05, 48]} />
        {felt}
      </mesh>
      <mesh geometry={cone} position={[0, 0.04, 0]} castShadow>
        {felt}
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.53, 0.55, 0.16, 32, 1, true]} />
        <meshStandardMaterial color="#b28a3c" metalness={0.7} roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
      {/* a few embroidered stars */}
      {[
        [0.3, 0.6, 0.32],
        [-0.25, 0.45, 0.38],
        [0.05, 0.95, 0.27],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, Math.atan2(x, z), 0]}>
          <circleGeometry args={[0.045, 5]} />
          <meshBasicMaterial color={[2.2, 1.9, 1.0]} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Staff({ layout }: { layout: StudyLayout }) {
  const staff = layout.decor.staff;
  const gem = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((state) => {
    if (gem.current) {
      const p = 1.4 + 0.5 * Math.sin(state.clock.elapsedTime * 0.9);
      gem.current.color.setRGB(0.5 * p, 1.1 * p, 1.6 * p);
    }
  });
  if (!staff) return null;
  const length = 7.6;
  return (
    <group position={[staff.x, FLOOR_Y, staff.z]} rotation={[-0.08, 0, -0.1]}>
      <mesh position={[0, length / 2, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.11, length, 12]} />
        <meshStandardMaterial color="#7a5232" roughness={0.75} />
      </mesh>
      {/* twisted head holding a glowing stone */}
      <mesh position={[0, length + 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.2, 0.05, 8, 24]} />
        <meshStandardMaterial color="#4a2e18" roughness={0.85} />
      </mesh>
      <mesh position={[0, length + 0.15, 0]}>
        <octahedronGeometry args={[0.15, 0]} />
        <meshBasicMaterial ref={gem} toneMapped={false} />
      </mesh>
      <pointLight position={[0, length - 0.2, 0.4]} intensity={6} distance={7} color="#7fd8ff" />
    </group>
  );
}

export function Props({ layout }: { layout: StudyLayout }) {
  const { decor } = layout;
  return (
    <group>
      <CandleGroup spot={decor.candles} compact={layout.compact} />
      {decor.goblets && <Goblets spot={decor.goblets} />}
      <WallTorch layout={layout} />
      <Skull spot={decor.skull} />
      <Potions spot={decor.potions} />
      <Flute spot={decor.flute} />
      <InkpotAndQuill spot={decor.inkpot} />
      {decor.hat && <WizardHat spot={decor.hat} />}
      <Staff layout={layout} />
    </group>
  );
}
