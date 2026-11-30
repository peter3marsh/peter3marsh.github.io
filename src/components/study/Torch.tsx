import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { TOWER_RADIUS, wallZAt, type StudyLayout } from './layout';
import { useSurface } from './surfaces';

/* A pitch-soaked torch in an iron sconce, burning with a shader flame. */

const fireVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fireFragment = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.1; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime * 1.6 + uSeed;
    // Tongues of flame rising and licking sideways.
    float n = fbm(vec2(uv.x * 3.2 + sin(t * 0.7 + uv.y * 3.0) * 0.25, uv.y * 2.4 - t * 1.4));
    float width = 0.42 * (1.0 - uv.y * 0.75);
    float shape = 1.0 - smoothstep(width * 0.35, width, abs(uv.x - 0.5 + (n - 0.5) * 0.18 * uv.y));
    float base = smoothstep(0.0, 0.12, uv.y);
    float heat = shape * base * (1.15 - uv.y) * (0.45 + n * 1.1);
    heat -= smoothstep(0.35, 1.0, uv.y) * (1.0 - n) * 0.9;
    heat = clamp(heat, 0.0, 1.0);
    vec3 col = mix(vec3(0.6, 0.08, 0.01), vec3(1.45, 0.5, 0.1), smoothstep(0.15, 0.55, heat));
    col = mix(col, vec3(1.9, 1.25, 0.5), smoothstep(0.65, 0.98, heat));
    gl_FragColor = vec4(col * heat, heat);
  }
`;

function FirePlane({ seed, width, height, offset = 0 }: { seed: number; width: number; height: number; offset?: number }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uSeed: { value: seed } }), [seed]);
  useFrame((state) => {
    if (material.current) material.current.uniforms.uTime.value = state.clock.elapsedTime;
  });
  return (
    <mesh position={[offset, height / 2, 0]}>
      <planeGeometry args={[width, height]} />
      <shaderMaterial
        ref={material}
        vertexShader={fireVertex}
        fragmentShader={fireFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}

export function WallTorch({ layout }: { layout: StudyLayout }) {
  const light = useRef<THREE.PointLight>(null);
  const wood = useSurface('wood_table_worn', [0.3, 1.2], { rotate: true });
  const { x, y } = layout.torch;
  const z = wallZAt(layout, x);
  // Face straight out from the curved wall, towards the tower's centre line.
  const centerZ = layout.wallZ + TOWER_RADIUS;
  const rotY = Math.atan2(-x, centerZ - z);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const f = 0.85 + 0.09 * Math.sin(t * 9.3) * Math.sin(t * 4.1) + 0.06 * Math.sin(t * 17.7) + 0.05 * Math.sin(t * 1.3);
    if (light.current) light.current.intensity = 20 * f * f;
  });

  const iron = <meshStandardMaterial color="#2b2723" metalness={0.85} roughness={0.55} />;
  const lean = 0.38;
  const handleLen = 1.3;

  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]} scale={layout.compact ? 1.3 : 1.6}>
      {/* wall plate with rivets */}
      <mesh position={[0, 0, 0.03]} castShadow>
        <boxGeometry args={[0.36, 0.62, 0.05]} />
        {iron}
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => (
          <mesh key={`${sx}${sy}`} position={[sx * 0.12, sy * 0.24, 0.06]}>
            <sphereGeometry args={[0.025, 8, 6]} />
            {iron}
          </mesh>
        )),
      )}
      {/* bracket arm and holding ring */}
      <mesh position={[0, -0.1, 0.24]} rotation={[Math.PI / 2 - 0.3, 0, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.03, 0.45, 8]} />
        {iron}
      </mesh>
      <mesh position={[0, -0.03, 0.44]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.11, 0.022, 8, 24]} />
        {iron}
      </mesh>
      {/* the torch itself, leaning out from the wall */}
      <group position={[0, -0.4, 0.3]} rotation={[lean, 0, 0]}>
        <mesh position={[0, handleLen / 2, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.055, handleLen, 12]} />
          <meshStandardMaterial {...wood} color="#7a5634" />
        </mesh>
        {/* pitch-soaked wrapping, with binding cords */}
        <mesh position={[0, handleLen + 0.12, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.1, 0.34, 14]} />
          <meshStandardMaterial color="#1f150d" roughness={0.9} emissive="#ff6a1a" emissiveIntensity={0.25} />
        </mesh>
        {[0.0, 0.2].map((o) => (
          <mesh key={o} position={[0, handleLen + o, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.12 + o * 0.08, 0.018, 6, 20]} />
            <meshStandardMaterial color="#3a2a1a" roughness={1} />
          </mesh>
        ))}
        {/* flame: three crossed shader planes that always face the camera */}
        <group position={[0, handleLen + 0.22, 0]} rotation={[-lean, 0, 0]}>
          <Billboard>
            <FirePlane seed={0} width={0.75} height={1.35} />
            <FirePlane seed={3.7} width={0.6} height={1.1} offset={0.06} />
            <FirePlane seed={8.1} width={0.45} height={0.8} offset={-0.05} />
          </Billboard>
          <Sparkles count={14} scale={[0.5, 1.6, 0.5]} position={[0, 1, 0]} size={3} speed={1.2} color="#ffa04a" opacity={0.9} noise={1.5} />
          <pointLight ref={light} position={[0, 0.5, 0.35]} color="#ff9a4a" distance={13} decay={1.5} />
        </group>
      </group>
    </group>
  );
}
