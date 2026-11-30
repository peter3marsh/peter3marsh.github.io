import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { easing } from 'maath';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BOOK_KINDS, PAPER, type ItemData } from './items';
import { computeLayout, type StudyLayout } from './layout';
import { Props } from './Props';
import { Lights, Room } from './Room';
import { Book, CrystalBall, Postcard, Scroll } from './Interactive';
import { StudyContext, useStudy, type Fonts, type StudyState } from './state';

const RETURN_KEY = 'study:returning';

function CameraRig({ layout }: { layout: StudyLayout }) {
  const lib = useStudy();
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    const cam = state.camera;
    const calm = lib.selected || lib.reducedMotion;
    target.set(
      layout.camera.x + (calm ? 0 : state.pointer.x * 0.5),
      layout.camera.y + (calm ? 0 : state.pointer.y * 0.25),
      layout.camera.z,
    );
    if (lib.reducedMotion) cam.position.copy(target);
    else easing.damp3(cam.position, target, 0.7, Math.min(dt, 1 / 20));
    cam.lookAt(layout.look);
  });
  return null;
}

/** A dim, locally generated reflection map so gold foil and brass read as metal. */
function Reflections() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.22;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function SceneContent({ items }: { items: ItemData[] }) {
  const { size, camera } = useThree();
  const lib = useStudy();
  const aspect = size.width / size.height;
  const layout = useMemo(() => computeLayout(aspect), [aspect]);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = layout.fov;
    cam.position.copy(layout.camera);
    cam.lookAt(layout.look);
    cam.updateProjectionMatrix();
  }, [camera, layout]);

  return (
    <>
      <color attach="background" args={['#0b0d18']} />
      <fog attach="fog" args={['#0b0d18', 18, 40]} />
      <Reflections />
      <Lights layout={layout} />
      <CameraRig layout={layout} />
      <Room layout={layout} />
      <Props layout={layout} />
      {items.map((item) => {
        if (BOOK_KINDS.includes(item.kind)) {
          const below = layout.spots[item.id]?.on;
          const stackHeight = below ? (items.find((i) => i.id === below)?.size[0] ?? 0) : (layout.spots[item.id]?.y ?? 0);
          return <Book key={item.id} item={item} layout={layout} aspect={aspect} stackHeight={stackHeight} />;
        }
        if (item.kind === 'postcard') return <Postcard key={item.id} item={item} layout={layout} aspect={aspect} />;
        if (item.kind === 'scroll') return <Scroll key={item.id} item={item} layout={layout} aspect={aspect} />;
        if (item.kind === 'crystal') return <CrystalBall key={item.id} item={item} layout={layout} aspect={aspect} />;
        return null;
      })}
      {!lib.reducedMotion && (
        <Sparkles count={60} scale={[layout.desk.width, 4, 4]} position={[0, 2, 0]} size={2} speed={0.15} opacity={0.35} color="#ffdcae" />
      )}
      {!layout.compact && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.9} radius={0.7} />
          <Vignette eskil={false} offset={0.25} darkness={0.7} />
        </EffectComposer>
      )}
    </>
  );
}

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function StudyScene({ items, fonts }: { items: ItemData[]; fonts: Fonts }) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedAt, setSelectedAt] = useState(0);
  const [returning, setReturning] = useState<string | null>(null);
  const [returnAt, setReturnAt] = useState(0);
  const [veil, setVeil] = useState<'clear' | 'covering' | 'lifting'>('clear');
  const [reducedMotion, setReducedMotion] = useState(false);
  const clock = useRef<THREE.Clock | null>(null);
  const timers = useRef<number[]>([]);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  useEffect(() => {
    const ok = hasWebGL();
    setSupported(ok);
    if (ok) document.documentElement.classList.add('study-3d');
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);

    const back = sessionStorage.getItem(RETURN_KEY);
    if (back && ok) {
      sessionStorage.removeItem(RETURN_KEY);
      setReturning(back);
      setVeil('lifting');
    }
    return () => {
      mq.removeEventListener('change', onChange);
      document.documentElement.classList.remove('study-3d');
    };
  }, []);

  // Back-button restores from the bfcache with the object still held up.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      timers.current.forEach(clearTimeout);
      const id = sessionStorage.getItem(RETURN_KEY);
      sessionStorage.removeItem(RETURN_KEY);
      setSelected(null);
      if (id) {
        setReturning(id);
        setReturnAt(clock.current?.elapsedTime ?? 0);
      }
      setVeil('lifting');
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  const select = (id: string) => {
    const item = byId.get(id);
    if (!item || selected) return;
    sessionStorage.setItem(RETURN_KEY, id);
    if (reducedMotion) {
      setVeil('covering');
      timers.current.push(window.setTimeout(() => window.location.assign(item.href), 180));
      return;
    }
    setReturning(null);
    setSelected(id);
    setSelectedAt(clock.current?.elapsedTime ?? 0);
    const isBook = BOOK_KINDS.includes(item.kind);
    const coverAt = isBook ? 1500 : 1150;
    timers.current.push(window.setTimeout(() => setVeil('covering'), coverAt));
    timers.current.push(window.setTimeout(() => window.location.assign(item.href), coverAt + 400));
  };

  // The static link list drives the scene for keyboard and screen-reader
  // users: focus picks an object up a little, Enter opens it.
  useEffect(() => {
    if (!supported) return;
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-study-link]'));
    const cleanups = links.map((link) => {
      const id = link.dataset.studyLink ?? '';
      const onFocus = () => setHovered(id);
      const onBlur = () => setHovered((h) => (h === id ? null : h));
      const onClick = (e: MouseEvent) => {
        if (document.documentElement.classList.contains('show-plain-list')) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        select(id);
      };
      link.addEventListener('focus', onFocus);
      link.addEventListener('blur', onBlur);
      link.addEventListener('click', onClick);
      return () => {
        link.removeEventListener('focus', onFocus);
        link.removeEventListener('blur', onBlur);
        link.removeEventListener('click', onClick);
      };
    });
    return () => cleanups.forEach((fn) => fn());
  });

  useEffect(() => {
    if (!ready || !returning) return;
    setReturnAt((clock.current?.elapsedTime ?? 0) + 0.35);
    // Only on first load; bfcache restores set returnAt themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (veil !== 'lifting' || !ready) return;
    const id = window.setTimeout(() => setVeil('clear'), 60);
    return () => clearTimeout(id);
  }, [veil, ready]);

  if (!supported) return null;

  const caption = hovered ? byId.get(hovered) : null;
  const state: StudyState = { hovered, selected, selectedAt, returning, returnAt, reducedMotion, fonts, setHovered, select };

  return (
    <StudyContext.Provider value={state}>
      <div className={`study-canvas${ready ? ' is-ready' : ''}`} aria-hidden="true">
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ fov: 34, near: 0.1, far: 80, position: [0, 4, 12] }}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
          onCreated={({ gl, clock: c }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.15;
            clock.current = c;
          }}
          onPointerMissed={() => setHovered(null)}
        >
          <Suspense fallback={null}>
            <SceneContent items={items} />
            <Ready onReady={() => setReady(true)} />
          </Suspense>
        </Canvas>
      </div>
      <p className={`study-caption${caption && !selected ? ' is-visible' : ''}`} aria-hidden="true">
        {caption && (
          <>
            <strong>{caption.title}</strong>
            {caption.subtitle && <span>{caption.subtitle}</span>}
          </>
        )}
      </p>
      <p className={`study-hint${ready && !hovered && !selected ? ' is-visible' : ''}`} aria-hidden="true">
        Everything that glows when you point at it leads somewhere.
      </p>
      <div className={`study-veil is-${veil}`} style={{ background: PAPER }} aria-hidden="true" />
    </StudyContext.Provider>
  );
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  return null;
}
