import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, useTexture } from '@react-three/drei';
import { easing } from 'maath';
import * as THREE from 'three';
import { PAPER, type ItemData } from './items';
import { DESK_TOP, wallZAt, type StudyLayout } from './layout';
import { framePoint, useSelectable, useStudy, type Pose } from './state';
import { fitCover, makeClothNoise, makeGraphPaper } from './textures';

const COVER_OPEN = -2.75;

function pose(position: THREE.Vector3, rotation: THREE.Euler): Pose {
  return { position, rotation };
}

/* ------------------------------------------------------------------ */
/* Book artwork                                                        */
/* ------------------------------------------------------------------ */

function Ink({ item }: { item: ItemData }) {
  return item.foil ? <meshStandardMaterial color={item.ink} metalness={0.9} roughness={0.28} /> : <meshStandardMaterial color={item.ink} roughness={0.8} />;
}

function Photo({ url, width, height, focusX, focusY }: { url: string; width: number; height: number; focusX?: number; focusY?: number }) {
  const texture = useTexture(url);
  const fitted = useMemo(() => fitCover(texture.clone(), width / height, focusX, focusY), [texture, width, height, focusX, focusY]);
  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial map={fitted} roughness={0.55} />
    </mesh>
  );
}

function CoverArt({ item }: { item: ItemData }) {
  const { fonts } = useStudy();
  const [, h, d] = item.size;
  switch (item.kind) {
    case 'hardback':
      return (
        <group>
          {[0.18, -0.18].map((f) => (
            <mesh key={f} position={[0, h * f, 0]}>
              <planeGeometry args={[d * 0.6, 0.012]} />
              <Ink item={item} />
            </mesh>
          ))}
          <Text font={fonts.semibold} fontSize={d * 0.1} maxWidth={d * 0.75} textAlign="center" lineHeight={1.15} anchorX="center" anchorY="middle">
            {item.title}
            <Ink item={item} />
          </Text>
        </group>
      );
    case 'notebook':
      return (
        <group>
          <mesh position={[0, h * 0.18, 0]}>
            <planeGeometry args={[d * 0.62, h * 0.16]} />
            <meshStandardMaterial color="#fbf8f0" roughness={0.95} />
          </mesh>
          <Text font={fonts.italic} fontSize={d * 0.095} position={[0, h * 0.18, 0.002]} anchorX="center" anchorY="middle">
            {item.title}
            <meshStandardMaterial color={item.ink} roughness={0.9} />
          </Text>
        </group>
      );
    case 'album':
      return (
        <group>
          {item.coverUrl && (
            <group position={[0, h * 0.08, 0]}>
              <mesh position={[0, 0, -0.002]}>
                <planeGeometry args={[d * 0.74, h * 0.5]} />
                <Ink item={item} />
              </mesh>
              <Photo url={item.coverUrl} width={d * 0.7} height={h * 0.46} />
            </group>
          )}
          <Text font={fonts.semibold} fontSize={d * 0.085} position={[0, -h * 0.32, 0]} anchorX="center" anchorY="middle" letterSpacing={0.08}>
            {item.title}
            <Ink item={item} />
          </Text>
        </group>
      );
    case 'picture':
      return (
        <group>
          {item.coverUrl && (
            <group position={[0, h * 0.1, 0]}>
              <Photo url={item.coverUrl} width={d * 0.9} height={h * 0.62} focusY={0.4} />
            </group>
          )}
          <Text font={fonts.semibold} fontSize={d * 0.085} maxWidth={d * 0.85} textAlign="center" position={[0, -h * 0.33, 0]} anchorX="center" anchorY="middle">
            {item.title}
            <meshStandardMaterial color={item.ink} roughness={0.8} />
          </Text>
        </group>
      );
    default:
      return null;
  }
}

function SpineArt({ item }: { item: ItemData }) {
  const { fonts } = useStudy();
  const [w, h] = item.size;
  return (
    <group>
      {item.kind === 'notebook' && (
        <mesh position={[0, 0, -0.001]}>
          <planeGeometry args={[w * 0.8, h * 0.62]} />
          <meshStandardMaterial color="#fbf8f0" roughness={0.95} />
        </mesh>
      )}
      {(item.kind === 'hardback' || item.kind === 'album') &&
        [0.42, 0.36, -0.36, -0.42].map((f) => (
          <mesh key={f} position={[0, h * f, 0]}>
            <planeGeometry args={[w * 0.92, 0.018]} />
            <Ink item={item} />
          </mesh>
        ))}
      <Text
        font={item.kind === 'notebook' ? fonts.italic : fonts.semibold}
        fontSize={Math.min(w * 0.36, 0.19)}
        maxWidth={h * 0.62}
        rotation={[0, 0, -Math.PI / 2]}
        anchorX="center"
        anchorY="middle"
        letterSpacing={item.kind === 'album' ? 0.1 : 0.02}
      >
        {item.title}
        <Ink item={item} />
      </Text>
    </group>
  );
}

function FirstPage({ item, pageW, pageH }: { item: ItemData; pageW: number; pageH: number }) {
  const { fonts } = useStudy();
  return (
    <group>
      <Text font={fonts.italic} fontSize={pageW * 0.085} maxWidth={pageW * 0.78} textAlign="center" position={[0, pageH * 0.18, 0]} anchorX="center" anchorY="middle">
        {item.title}
        <meshBasicMaterial color="#2a2520" />
      </Text>
      <mesh position={[0, pageH * 0.06, 0]}>
        <planeGeometry args={[pageW * 0.16, 0.008]} />
        <meshBasicMaterial color="#8a7b66" />
      </mesh>
      {item.subtitle && (
        <Text font={fonts.regular} fontSize={pageW * 0.045} maxWidth={pageW * 0.72} lineHeight={1.45} textAlign="center" position={[0, -pageH * 0.04, 0]} anchorX="center" anchorY="top">
          {item.subtitle}
          <meshBasicMaterial color="#4b4339" />
        </Text>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Books lying on the desk                                             */
/* ------------------------------------------------------------------ */

/**
 * Books are modelled standing up (thickness on x, spine facing +z, front
 * cover facing +x, pivot at the bottom edge) and laid flat, cover up, by a
 * quarter turn about z.
 */
export function Book({ item, layout, aspect }: { item: ItemData; layout: StudyLayout; aspect: number }) {
  const lib = useStudy();
  const outer = useRef<THREE.Group>(null);
  const cover = useRef<THREE.Group>(null);
  const paper = useRef<THREE.MeshStandardMaterial>(null);
  const clothMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const [w, h, d] = item.size;
  const t = item.kind === 'picture' ? 0.05 : 0.07;
  const spot = layout.spots[item.id];

  const cloth = useMemo(() => {
    if (item.kind === 'notebook') return makeGraphPaper();
    const tex = makeClothNoise(item.cloth);
    tex.repeat.set(2, 2);
    return tex;
  }, [item.kind, item.cloth]);

  const poses = useMemo(() => {
    const rotY = spot.rotY;
    const lyingRot = new THREE.Euler(0, rotY, Math.PI / 2);
    // Centre of the book in world space, then back out the pivot offset.
    const center = new THREE.Vector3(spot.x, DESK_TOP + (spot.y ?? 0) + w / 2, spot.z);
    const pivotOffset = new THREE.Vector3(-h / 2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const base = center.clone().sub(pivotOffset);

    const hover = pose(base.clone().add(new THREE.Vector3(0, 0.45, 0.15)), new THREE.Euler(0.16, rotY, Math.PI / 2));
    const lift = pose(base.clone().add(new THREE.Vector3(0, 1.1, 0.4)), new THREE.Euler(0.3, rotY, Math.PI / 2));

    const spread = !layout.compact;
    const frame = framePoint(layout, aspect, spread ? 2 * d : d, h, 0.62);
    const presentPos = frame.position.clone();
    if (spread) presentPos.x += d / 2;
    presentPos.y -= (h / 2) * Math.cos(frame.pitch);
    presentPos.z += (h / 2) * Math.sin(frame.pitch);
    const present = pose(presentPos, new THREE.Euler(-frame.pitch, -Math.PI / 2, 0));
    return { base: pose(base, lyingRot), hover, lift, present };
  }, [spot, w, h, d, layout, aspect]);

  const handlers = useSelectable(outer, { id: item.id, base: poses.base, present: poses.present, hover: poses.hover, lift: poses.lift });

  useFrame((state, dt) => {
    const now = state.clock.elapsedTime;
    const delta = Math.min(dt, 1 / 20);
    let coverTarget = 0;
    if (lib.selected === item.id && now - lib.selectedAt > 0.85) coverTarget = COVER_OPEN;
    const startOpen = lib.returning === item.id && now - lib.returnAt < 0.05;
    if (cover.current) {
      if (startOpen) cover.current.rotation.y = COVER_OPEN;
      else if (lib.reducedMotion) cover.current.rotation.y = coverTarget;
      else easing.damp(cover.current.rotation, 'y', coverTarget, 0.28, delta);
    }
    const glowing = lib.selected === item.id && now - lib.selectedAt > 0.7;
    if (paper.current) easing.damp(paper.current, 'emissiveIntensity', glowing ? 0.85 : 0, 0.35, delta);
    if (clothMatRef.current) easing.damp(clothMatRef.current, 'emissiveIntensity', lib.hovered === item.id ? 0.18 : 0, 0.15, delta);
  });

  const clothMat = <meshStandardMaterial ref={clothMatRef} map={cloth} roughness={item.kind === 'album' ? 0.55 : 0.85} emissive="#ffcf8a" emissiveIntensity={0} />;
  const pageW = d - t - 0.04;
  const pageH = h - 0.1;
  const pagesCenterZ = (0.04 - t) / 2;

  return (
    <group ref={outer} {...handlers}>
      <group position={[0, h / 2, 0]}>
        <mesh position={[0, 0, pagesCenterZ]} castShadow receiveShadow>
          <boxGeometry args={[w - 2 * t, pageH, pageW]} />
          <meshStandardMaterial ref={paper} color={PAPER} emissive={PAPER} emissiveIntensity={0} roughness={0.95} />
        </mesh>
        <group position={[w / 2 - t + 0.002, 0, pagesCenterZ]} rotation={[0, Math.PI / 2, 0]}>
          <FirstPage item={item} pageW={pageW} pageH={pageH} />
        </group>
        <mesh position={[0, 0, d / 2 - t / 2]} castShadow>
          <boxGeometry args={[w, h, t]} />
          {clothMat}
        </mesh>
        <group position={[0, 0, d / 2 + 0.002]}>
          <SpineArt item={item} />
        </group>
        <mesh position={[-w / 2 + t / 2, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[t, h, d]} />
          {clothMat}
        </mesh>
        <group ref={cover} position={[w / 2 - t / 2, 0, d / 2]}>
          <mesh position={[0, 0, -d / 2]} castShadow receiveShadow>
            <boxGeometry args={[t, h, d]} />
            {clothMat}
          </mesh>
          <group position={[t / 2 + 0.002, 0, -d / 2]} rotation={[0, Math.PI / 2, 0]}>
            <CoverArt item={item} />
          </group>
          <mesh position={[-t / 2 - 0.002, 0, -d / 2]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[d * 0.96, h * 0.96]} />
            <meshStandardMaterial color="#e6dcc8" roughness={0.95} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Postcard pinned to the wall                                         */
/* ------------------------------------------------------------------ */

export function Postcard({ item, layout, aspect }: { item: ItemData; layout: StudyLayout; aspect: number }) {
  const lib = useStudy();
  const outer = useRef<THREE.Group>(null);
  const [w, h, d] = item.size;
  const { x, y, tilt } = layout.postcard;

  const poses = useMemo(() => {
    // Picture side (+x in card space) faces the room.
    const wall = wallZAt(layout, x);
    const base = pose(new THREE.Vector3(x, y, wall + 0.08), new THREE.Euler(0, -Math.PI / 2, tilt));
    const hover = pose(new THREE.Vector3(x, y + 0.05, wall + 0.45), new THREE.Euler(-0.12, -Math.PI / 2 + 0.18, tilt * 0.4));
    const frame = framePoint(layout, aspect, d, h, 0.5);
    const position = frame.position.clone();
    position.y -= (h / 2) * Math.cos(frame.pitch);
    // Turned over to the writing side.
    const present = pose(position, new THREE.Euler(-frame.pitch, Math.PI / 2, 0));
    return { base, hover, present };
  }, [x, y, tilt, layout, aspect, h, d]);

  const handlers = useSelectable(outer, { id: item.id, base: poses.base, present: poses.present, hover: poses.hover });

  return (
    <group ref={outer} {...handlers}>
      <group position={[0, h / 2, 0]}>
        <mesh castShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={item.cloth} roughness={0.9} />
        </mesh>
        {item.coverUrl && (
          <group position={[w / 2 + 0.002, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <Photo url={item.coverUrl} width={d * 0.92} height={h * 0.88} focusX={0.62} />
          </group>
        )}
        {/* a brass pin at the top */}
        <mesh position={[w / 2 + 0.04, h * 0.4, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 0.05, 16]} />
          <meshStandardMaterial color="#b0893f" metalness={0.9} roughness={0.3} />
        </mesh>
        <group position={[-w / 2 - 0.002, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <Text font={lib.fonts.italic} fontSize={h * 0.12} maxWidth={d * 0.5} position={[-d * 0.22, h * 0.22, 0]} anchorX="center" anchorY="middle">
            {item.title}
            <meshBasicMaterial color={item.ink} />
          </Text>
          {item.subtitle && (
            <Text font={lib.fonts.regular} fontSize={h * 0.06} maxWidth={d * 0.4} lineHeight={1.35} position={[-d * 0.22, h * 0.05, 0]} anchorX="center" anchorY="top" textAlign="center">
              {item.subtitle}
              <meshBasicMaterial color="#4b4339" />
            </Text>
          )}
          <mesh position={[0.02, 0, 0]}>
            <planeGeometry args={[0.006, h * 0.75]} />
            <meshBasicMaterial color="#b9ad98" />
          </mesh>
          {[0.0, -0.15, -0.3].map((yy) => (
            <mesh key={yy} position={[d * 0.24, h * yy, 0]}>
              <planeGeometry args={[d * 0.36, 0.006]} />
              <meshBasicMaterial color="#b9ad98" />
            </mesh>
          ))}
          <mesh position={[d * 0.36, h * 0.28, 0]}>
            <planeGeometry args={[d * 0.14, h * 0.22]} />
            <meshBasicMaterial color={item.ink} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Rolled scroll (CV)                                                  */
/* ------------------------------------------------------------------ */

export function Scroll({ item, layout, aspect }: { item: ItemData; layout: StudyLayout; aspect: number }) {
  const outer = useRef<THREE.Group>(null);
  const parchment = useRef<THREE.MeshStandardMaterial>(null);
  const lib = useStudy();
  const spot = layout.spots[item.id];
  const r = item.size[0];
  const len = item.size[1];

  const poses = useMemo(() => {
    const base = pose(new THREE.Vector3(spot.x, DESK_TOP + r, spot.z), new THREE.Euler(0, spot.rotY, 0));
    const hover = pose(new THREE.Vector3(spot.x, DESK_TOP + r + 0.35, spot.z + 0.15), new THREE.Euler(0.2, spot.rotY, 0.08));
    const lift = pose(new THREE.Vector3(spot.x, DESK_TOP + 1.2, spot.z + 0.4), new THREE.Euler(0, spot.rotY * 0.5, 0.2));
    const frame = framePoint(layout, aspect, len, len * 0.5, 0.5);
    const present = pose(frame.position, new THREE.Euler(-frame.pitch * 0.5, 0, 0));
    return { base, hover, lift, present };
  }, [spot, r, len, layout, aspect]);

  const handlers = useSelectable(outer, { id: item.id, ...poses });

  useFrame((_, dt) => {
    if (parchment.current) easing.damp(parchment.current, 'emissiveIntensity', lib.hovered === item.id ? 0.2 : 0, 0.15, Math.min(dt, 1 / 20));
  });

  return (
    <group ref={outer} {...handlers}>
      <group rotation={[0, 0, Math.PI / 2]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[r, r, len, 32]} />
          <meshStandardMaterial ref={parchment} color={item.cloth} roughness={0.9} emissive="#ffcf8a" emissiveIntensity={0} />
        </mesh>
        {/* the loose outer edge of the sheet */}
        <mesh position={[r * 0.75, 0, r * 0.6]} rotation={[0, 0.9, 0]}>
          <boxGeometry args={[0.012, len * 0.98, r * 0.9]} />
          <meshStandardMaterial color="#efe4c8" roughness={0.9} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[0, s * (len / 2 + 0.08), 0]}>
            <mesh>
              <cylinderGeometry args={[0.07, 0.07, 0.18, 16]} />
              <meshStandardMaterial color="#3d2614" roughness={0.6} />
            </mesh>
            <mesh position={[0, s * 0.12, 0]}>
              <sphereGeometry args={[0.1, 16, 12]} />
              <meshStandardMaterial color="#3d2614" roughness={0.6} />
            </mesh>
          </group>
        ))}
        {/* ribbon and wax seal */}
        <mesh>
          <cylinderGeometry args={[r + 0.012, r + 0.012, 0.12, 32]} />
          <meshStandardMaterial color={item.ink} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, r + 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.13, 0.05, 20]} />
          <meshStandardMaterial color="#9b1f1f" roughness={0.45} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Crystal ball (Contact)                                              */
/* ------------------------------------------------------------------ */

const ballVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const ballFragment = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vLocal;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(17.1, 113.3, 71.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    float speed = 0.25 + uEnergy * 0.9;
    vec3 p = vLocal * 2.2;
    float swirl = fbm(p + vec3(0.0, uTime * speed, uTime * speed * 0.6) + fbm(p * 1.7 - uTime * speed * 0.4));
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), vView), 0.0), 2.5);
    vec3 deep = vec3(0.08, 0.04, 0.22);
    vec3 mist = mix(vec3(0.45, 0.35, 1.3), vec3(0.3, 1.1, 1.2), smoothstep(0.35, 0.75, swirl));
    vec3 col = mix(deep, mist, smoothstep(0.3, 0.8, swirl) * (0.7 + uEnergy));
    col += vec3(0.7, 0.75, 1.3) * fresnel * (0.8 + uEnergy);
    col *= 1.0 + uEnergy * 1.8;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function CrystalBall({ item, layout, aspect }: { item: ItemData; layout: StudyLayout; aspect: number }) {
  const lib = useStudy();
  const outer = useRef<THREE.Group>(null);
  const material = useRef<THREE.ShaderMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const energy = useRef({ value: 0 });
  const spot = layout.spots[item.id];
  const r = item.size[0];
  const standH = 0.35;

  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uEnergy: { value: 0 } }), []);

  const poses = useMemo(() => {
    const base = pose(new THREE.Vector3(spot.x, DESK_TOP, spot.z), new THREE.Euler(0, 0, 0));
    const hover = pose(new THREE.Vector3(spot.x, DESK_TOP + 0.12, spot.z + 0.1), new THREE.Euler(0, 0.3, 0));
    const frame = framePoint(layout, aspect, r * 2.6, (r + standH) * 2.2, 0.55);
    const position = frame.position.clone();
    position.y -= standH + r * 0.92;
    const present = pose(position, new THREE.Euler(-frame.pitch * 0.6, 0, 0));
    return { base, hover, present };
  }, [spot, r, layout, aspect]);

  const handlers = useSelectable(outer, { id: item.id, ...poses });

  useFrame((state, dt) => {
    const now = state.clock.elapsedTime;
    const target = lib.selected === item.id ? 1.4 : lib.hovered === item.id ? 0.7 : 0;
    easing.damp(energy.current, 'value', target, 0.35, Math.min(dt, 1 / 20));
    uniforms.uTime.value = now;
    uniforms.uEnergy.value = energy.current.value;
    if (light.current) light.current.intensity = 3 + energy.current.value * 6 + Math.sin(now * 1.7) * 0.6;
  });

  return (
    <group ref={outer} {...handlers}>
      {/* claw stand */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.58, 0.12, 32]} />
        <meshStandardMaterial color="#2a1a0e" roughness={0.6} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[Math.sin((i * Math.PI * 2) / 3) * 0.36, standH * 0.65, Math.cos((i * Math.PI * 2) / 3) * 0.36]} rotation={[Math.cos((i * Math.PI * 2) / 3) * -0.5, 0, Math.sin((i * Math.PI * 2) / 3) * 0.5]}>
          <cylinderGeometry args={[0.035, 0.05, standH * 1.1, 8]} />
          <meshStandardMaterial color="#a8823f" metalness={0.85} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, standH + r * 0.92, 0]} castShadow>
        <sphereGeometry args={[r, 64, 48]} />
        <shaderMaterial ref={material} vertexShader={ballVertex} fragmentShader={ballFragment} uniforms={uniforms} toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0, standH + r, 0.2]} distance={6} color="#8f7bff" />
    </group>
  );
}
