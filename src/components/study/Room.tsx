import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DESK_TOP, FLOOR_Y, TOWER_RADIUS, wallZAt, type StudyLayout } from './layout';
import { makeStone, makeWood } from './textures';


/* ------------------------------------------------------------------ */
/* Night sky in the tower window                                       */
/* ------------------------------------------------------------------ */

const skyVertex = /* glsl */ `
  uniform vec2 uMin;
  uniform vec2 uSize;
  varying vec2 vUv;
  void main() {
    vUv = (position.xy - uMin) / uSize;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = /* glsl */ `
  uniform float uTime;
  uniform float uAspect;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  void main() {
    vec2 uv = vUv;
    vec3 col = mix(vec3(0.10, 0.09, 0.26), vec3(0.015, 0.025, 0.08), smoothstep(0.0, 1.0, uv.y));

    // Stars, two layers so they don't sit on a visible grid.
    for (int layer = 0; layer < 2; layer++) {
      float scale = layer == 0 ? 34.0 : 61.0;
      vec2 g = uv * vec2(uAspect, 1.0) * scale;
      vec2 id = floor(g);
      vec2 f = fract(g) - 0.5;
      float h = hash(id + float(layer) * 17.0);
      if (h > 0.9) {
        vec2 offset = (vec2(hash(id + 1.3), hash(id + 2.1)) - 0.5) * 0.6;
        float r = length(f - offset);
        float twinkle = 0.55 + 0.45 * sin(uTime * (0.8 + h * 2.5) + h * 40.0);
        col += vec3(1.0, 0.95, 0.85) * smoothstep(0.09, 0.0, r) * twinkle * (h - 0.9) * 18.0;
      }
    }

    // Moon, with a soft halo.
    vec2 d = (uv - vec2(0.7, 0.78)) * vec2(uAspect, 1.0);
    float md = length(d);
    float disc = smoothstep(0.085, 0.078, md);
    float crater = 0.88 + 0.12 * hash(floor((uv - 0.5) * 70.0));
    col = mix(col, vec3(1.35, 1.3, 1.15) * crater, disc);
    col += vec3(0.45, 0.5, 0.85) * 0.18 * exp(-md * 9.0);

    // A shooting star every eleven seconds.
    float t = mod(uTime + 4.0, 11.0);
    if (t < 0.8) {
      vec2 a = vec2(0.12, 0.92);
      vec2 b = vec2(0.6, 0.55);
      vec2 p = mix(a, b, t / 0.8);
      vec2 dir = normalize((b - a) * vec2(uAspect, 1.0));
      vec2 q = (uv - p) * vec2(uAspect, 1.0);
      float along = dot(q, dir);
      float perp = length(q - dir * along);
      float tail = clamp(1.0 + along / 0.16, 0.0, 1.0) * step(along, 0.0);
      float fade = sin(3.14159 * t / 0.8);
      col += vec3(1.6, 1.5, 1.3) * tail * smoothstep(0.006, 0.0, perp) * fade;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

function archShape(width: number, height: number) {
  const r = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(r, 0);
  shape.lineTo(r, height - r);
  shape.absarc(0, height - r, r, 0, Math.PI, false);
  shape.lineTo(-r, 0);
  return shape;
}

function TowerWindow({ layout }: { layout: StudyLayout }) {
  const { x, bottom, width, height } = layout.window;
  const material = useRef<THREE.ShaderMaterial>(null);
  const glass = useMemo(() => new THREE.ShapeGeometry(archShape(width, height), 32), [width, height]);
  const frame = useMemo(() => {
    const outer = archShape(width + 0.7, height + 0.35);
    // The outer arch is taller by 0.35 and the frame mesh is shifted down by
    // half that, so the hole sits 0.175 up to keep an even stone border.
    const holePath = new THREE.Path(archShape(width, height).getPoints(48).map((p) => new THREE.Vector2(p.x, p.y + 0.175)));
    outer.holes.push(holePath);
    return new THREE.ExtrudeGeometry(outer, { depth: 0.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 32 });
  }, [width, height]);
  const stone = useMemo(() => {
    const t = makeStone();
    t.repeat.set(0.6, 0.6);
    return t;
  }, []);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAspect: { value: width / height },
      uMin: { value: new THREE.Vector2(-width / 2, 0) },
      uSize: { value: new THREE.Vector2(width, height) },
    }),
    [width, height],
  );

  useFrame((state) => {
    if (material.current) material.current.uniforms.uTime.value = state.clock.elapsedTime;
  });

  const z = wallZAt(layout, x) + 0.04;
  return (
    <group position={[x, bottom, z]}>
      <mesh geometry={glass}>
        <shaderMaterial ref={material} vertexShader={skyVertex} fragmentShader={skyFragment} uniforms={uniforms} toneMapped={false} />
      </mesh>
      <mesh geometry={frame} position={[0, -0.175, -0.1]} castShadow receiveShadow>
        <meshStandardMaterial map={stone} color="#8d8a96" roughness={0.95} />
      </mesh>
      {/* leading between the panes */}
      <mesh position={[0, height / 2, 0.06]}>
        <boxGeometry args={[0.07, height, 0.06]} />
        <meshStandardMaterial color="#141418" roughness={0.6} metalness={0.4} />
      </mesh>
      {[0.33, 0.66].map((f) => (
        <mesh key={f} position={[0, height * f, 0.06]}>
          <boxGeometry args={[width, 0.06, 0.06]} />
          <meshStandardMaterial color="#141418" roughness={0.6} metalness={0.4} />
        </mesh>
      ))}
      {/* sill */}
      <mesh position={[0, -0.25, 0.25]} castShadow receiveShadow>
        <boxGeometry args={[width + 1.0, 0.18, 0.8]} />
        <meshStandardMaterial map={stone} color="#9a96a3" roughness={0.9} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Room                                                                */
/* ------------------------------------------------------------------ */

function Desk({ layout }: { layout: StudyLayout }) {
  const wood = useMemo(() => {
    const t = makeWood('#5b3a22', '#2a160b');
    t.repeat.set(1.4, 2);
    return t;
  }, []);
  const legWood = useMemo(() => makeWood('#3f2716', '#1c0f06', true), []);
  const { width, depth, centerZ } = layout.desk;
  const legH = DESK_TOP - FLOOR_Y;
  return (
    <group>
      <mesh position={[0, DESK_TOP - 0.14, centerZ]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.28, depth]} />
        <meshStandardMaterial map={wood} roughness={0.6} />
      </mesh>
      {/* front apron with a drawer line */}
      <mesh position={[0, DESK_TOP - 0.55, centerZ + depth / 2 - 0.1]} receiveShadow>
        <boxGeometry args={[width - 0.3, 0.55, 0.12]} />
        <meshStandardMaterial map={legWood} roughness={0.7} />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (width / 2 - 0.3), FLOOR_Y + legH / 2, centerZ + sz * (depth / 2 - 0.3)]} castShadow>
            <boxGeometry args={[0.32, legH, 0.32]} />
            <meshStandardMaterial map={legWood} roughness={0.7} />
          </mesh>
        )),
      )}
    </group>
  );
}

export function Room({ layout }: { layout: StudyLayout }) {
  const stone = useMemo(() => {
    const t = makeStone();
    t.repeat.set(26, 5);
    return t;
  }, []);
  const planks = useMemo(() => {
    const t = makeWood('#2f1d10', '#120904');
    t.repeat.set(4, 8);
    return t;
  }, []);
  const wallCenterZ = layout.wallZ + TOWER_RADIUS;

  return (
    <group>
      {/* the tower's round stone wall, seen from inside */}
      <mesh position={[0, 4, wallCenterZ]} receiveShadow>
        <cylinderGeometry args={[TOWER_RADIUS, TOWER_RADIUS, 22, 96, 1, true]} />
        <meshStandardMaterial map={stone} color="#a29fb0" roughness={0.95} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, FLOOR_Y, wallCenterZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[TOWER_RADIUS, 64]} />
        <meshStandardMaterial map={planks} roughness={0.85} />
      </mesh>
      <TowerWindow layout={layout} />
      <Desk layout={layout} />
    </group>
  );
}

/** Moonlight through the window, a warm reading light, and a cool night fill. */
export function Lights({ layout }: { layout: StudyLayout }) {
  const moon = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <>
      <ambientLight intensity={0.35} color="#56608f" />
      <hemisphereLight args={['#7d84c4', '#2b1d14', 0.45]} />
      <primitive object={target} position={[0, 0, 0.5]} />
      <directionalLight
        ref={moon}
        position={[layout.window.x + 2, 9, layout.wallZ - 6]}
        target={target}
        intensity={1.6}
        color="#a9b9ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      {/* the reader's own candlelight, from just behind the camera */}
      {/* Linear falloff so objects held up to the camera aren't blown out. */}
      <pointLight position={[layout.camera.x - 2, layout.camera.y + 1, layout.camera.z + 2]} intensity={5} decay={1} distance={50} color="#ffc98f" />
    </>
  );
}
