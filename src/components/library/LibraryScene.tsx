import { Suspense, createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Sparkles, Text, useTexture } from '@react-three/drei';
import { easing } from 'maath';
import * as THREE from 'three';
import { PAPER, type BookData } from './books';

/* ------------------------------------------------------------------ */
/* Shared state                                                        */
/* ------------------------------------------------------------------ */

interface Fonts {
  regular: string;
  italic: string;
  semibold: string;
}

interface LibraryState {
  hovered: string | null;
  selected: string | null;
  selectedAt: number;
  returning: string | null;
  returnAt: number;
  reducedMotion: boolean;
  fonts: Fonts;
  setHovered: (id: string | null) => void;
  select: (id: string) => void;
}

const LibraryContext = createContext<LibraryState | null>(null);
const useLibrary = () => {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('LibraryContext missing');
  return ctx;
};

const FOV = 32;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const COVER_OPEN = -2.75;
const RETURN_KEY = 'library:returning';

/* ------------------------------------------------------------------ */
/* Procedural textures                                                 */
/* ------------------------------------------------------------------ */

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeWood(base: string, grain: string, vertical = false) {
  const tex = canvasTexture(1024, 256, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 90; i++) {
      const y = Math.random() * 256;
      const amp = 2 + Math.random() * 6;
      const freq = 0.004 + Math.random() * 0.01;
      ctx.strokeStyle = grain;
      ctx.globalAlpha = 0.05 + Math.random() * 0.14;
      ctx.lineWidth = 0.6 + Math.random() * 1.6;
      ctx.beginPath();
      for (let x = 0; x <= 1024; x += 8) {
        const yy = y + Math.sin(x * freq + i) * amp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (vertical) {
    tex.center.set(0.5, 0.5);
    tex.rotation = Math.PI / 2;
  }
  return tex;
}

function makeGraphPaper() {
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#d3dfcf';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#7fa08a';
    for (let i = 0; i <= 512; i += 16) {
      ctx.globalAlpha = i % 80 === 0 ? 0.55 : 0.25;
      ctx.lineWidth = i % 80 === 0 ? 1.4 : 0.8;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

function makeClothNoise(color: string) {
  const tex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 1);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Crop a texture to fill a plane of the given aspect (CSS object-fit: cover). */
function fitCover(texture: THREE.Texture, planeAspect: number, focusY = 0.5) {
  const image = texture.image as { width: number; height: number } | undefined;
  if (!image) return texture;
  const imageAspect = image.width / image.height;
  texture.colorSpace = THREE.SRGBColorSpace;
  if (imageAspect > planeAspect) {
    texture.repeat.set(planeAspect / imageAspect, 1);
    texture.offset.set((1 - texture.repeat.x) / 2, 0);
  } else {
    texture.repeat.set(1, imageAspect / planeAspect);
    texture.offset.set(0, (1 - texture.repeat.y) * (1 - focusY));
  }
  texture.needsUpdate = true;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

interface Placement {
  book: BookData;
  position: [number, number, number];
  rotation: [number, number, number];
}

interface Layout {
  placements: Placement[];
  shelves: { y: number; width: number }[];
  shelfWidth: number;
  camera: THREE.Vector3;
  look: THREE.Vector3;
  compact: boolean;
}

const SPINE_Z = 0.95;
const GAP = 0.035;

function placeRow(books: BookData[], y: number): { items: Placement[]; width: number } {
  const items: Placement[] = [];
  let x = 0;
  for (const book of books) {
    const [w, h, d] = book.size;
    if (book.kind === 'postcard') {
      x += 0.25;
      items.push({ book, position: [x + d / 2, y, 0.15], rotation: [-0.2, -Math.PI / 2 + 0.28, 0] });
      x += d + GAP;
      continue;
    }
    const lean = book.lean ?? 0;
    items.push({ book, position: [x + w / 2, y, SPINE_Z - d / 2], rotation: [0, 0, lean] });
    x += w + GAP + Math.abs(Math.sin(lean)) * h * 0.85;
  }
  const width = x - GAP;
  for (const item of items) item.position[0] -= width / 2;
  return { items, width };
}

function computeLayout(books: BookData[], aspect: number): Layout {
  const compact = aspect < 0.95;
  const rows = compact ? [books.slice(0, 4), books.slice(4)] : [books];
  const ys = compact ? [1.3, -2.05] : [-1.2];
  const placed = rows.map((row, i) => placeRow(row, ys[i]));
  const shelfWidth = Math.max(...placed.map((p) => p.width)) + (compact ? 0.9 : 1.9);

  // Leave room for the fixed site header (about 8% of the viewport).
  const contentH = compact ? 9.6 : 5.9;
  const contentW = shelfWidth + 0.5;
  const distance = Math.max(contentH / (2 * TAN), contentW / (2 * TAN * aspect)) + 1.4;
  const lookY = compact ? 1.8 : 0.95;
  return {
    placements: placed.flatMap((p) => p.items),
    shelves: ys.map((y) => ({ y, width: shelfWidth })),
    shelfWidth,
    camera: new THREE.Vector3(0, lookY + 0.9, distance),
    look: new THREE.Vector3(0, lookY, 0),
    compact,
  };
}

/** Where a book is held up to the reader once it has been chosen. */
function presentPose(book: BookData, layout: Layout, aspect: number) {
  const [, h, d] = book.size;
  const spread = !layout.compact && book.kind !== 'postcard';
  const visibleWidth = spread ? 2 * d : d;
  const dist = Math.max(h / (0.66 * 2 * TAN), visibleWidth / (0.86 * 2 * TAN * aspect));
  const dir = layout.look.clone().sub(layout.camera).normalize();
  const pos = layout.camera.clone().addScaledVector(dir, dist);
  if (spread) pos.x += d / 2;
  // Books pivot from their base; centre the book in view, nudged down a
  // little to clear the fixed site header.
  pos.y -= h / 2 + dist * TAN * 0.06;
  const pitch = -Math.atan2(layout.camera.y - layout.look.y, layout.camera.z);
  const yaw = book.kind === 'postcard' ? Math.PI / 2 : -Math.PI / 2;
  return { position: pos, rotation: new THREE.Euler(pitch, yaw, 0) };
}

/* ------------------------------------------------------------------ */
/* Room                                                                */
/* ------------------------------------------------------------------ */

function Bookcase({ layout }: { layout: Layout }) {
  const wood = useMemo(() => makeWood('#5a3620', '#2a160b'), []);
  const darkWood = useMemo(() => makeWood('#3d2614', '#1c0f06'), []);
  const uprightWood = useMemo(() => makeWood('#5a3620', '#2a160b', true), []);
  const width = layout.shelfWidth;
  const top = layout.compact ? 4.4 : 2.1;
  const bottom = layout.compact ? -2.05 : -1.2;
  const height = top - bottom + 0.6;
  const midY = (top + bottom) / 2;

  return (
    <group>
      {/* wall */}
      <mesh position={[0, 0, -2.2]} receiveShadow>
        <planeGeometry args={[60, 40]} />
        <meshStandardMaterial color="#1f3833" roughness={0.95} />
      </mesh>
      {/* back panel */}
      <mesh position={[0, midY, -1.15]} receiveShadow>
        <boxGeometry args={[width, height, 0.1]} />
        <meshStandardMaterial map={darkWood} roughness={0.8} />
      </mesh>
      {/* uprights */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (width / 2 + 0.11), midY, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.22, height + 0.2, 2.5]} />
          <meshStandardMaterial map={uprightWood} roughness={0.7} />
        </mesh>
      ))}
      {/* shelves, plus a top shelf for the bits and pieces */}
      {[...layout.shelves.map((s) => s.y), top].map((y) => (
        <mesh key={y} position={[0, y - 0.09, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, 0.18, 2.5]} />
          <meshStandardMaterial map={wood} roughness={0.65} />
        </mesh>
      ))}
      {/* skirting below the lowest shelf */}
      <mesh position={[0, bottom - 1.1, 0.2]} receiveShadow>
        <boxGeometry args={[width + 0.44, 2.0, 2.2]} />
        <meshStandardMaterial map={darkWood} roughness={0.8} />
      </mesh>
      <Bookends layout={layout} />
      <TopShelfThings y={top} width={width} />
    </group>
  );
}

function Bookends({ layout }: { layout: Layout }) {
  const rows = new Map<number, Placement[]>();
  for (const p of layout.placements) {
    const list = rows.get(p.position[1]) ?? [];
    list.push(p);
    rows.set(p.position[1], list);
  }
  const ends: [number, number][] = [];
  rows.forEach((list, y) => {
    const first = list[0];
    const last = list[list.length - 1];
    const firstEdge = first.position[0] - first.book.size[0] / 2 - 0.06;
    const lastEdge = last.book.kind === 'postcard' ? last.position[0] + last.book.size[2] / 2 + 0.1 : last.position[0] + last.book.size[0] / 2 + 0.06;
    ends.push([firstEdge, y], [lastEdge, y]);
  });
  return (
    <>
      {ends.map(([x, y]) => (
        <mesh key={`${x}-${y}`} position={[x, y + 0.65, 0.2]} castShadow>
          <boxGeometry args={[0.05, 1.3, 1.1]} />
          <meshStandardMaterial color="#9c7a3c" metalness={0.85} roughness={0.35} />
        </mesh>
      ))}
    </>
  );
}

/** A globe for the travel, a flute for the 14 years of orchestras. */
function TopShelfThings({ y, width }: { y: number; width: number }) {
  return (
    <group>
      <group position={[-width / 2 + 0.9, y, 0.1]}>
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.34, 0.12, 32]} />
          <meshStandardMaterial color="#2a1a0e" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.35, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.5, 12]} />
          <meshStandardMaterial color="#9c7a3c" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.98, 0]} rotation={[0, 0, 0.41]} castShadow>
          <sphereGeometry args={[0.55, 48, 32]} />
          <meshStandardMaterial color="#3d6f78" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.98, 0]} rotation={[0, Math.PI / 2, 0.41]}>
          <torusGeometry args={[0.62, 0.02, 8, 64]} />
          <meshStandardMaterial color="#9c7a3c" metalness={0.8} roughness={0.35} />
        </mesh>
      </group>
      <group position={[width / 2 - 1.9, y + 0.06, 0.4]} rotation={[0, 0.12, Math.PI / 2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.055, 0.055, 2.6, 24]} />
          <meshStandardMaterial color="#d9dde2" metalness={1} roughness={0.22} />
        </mesh>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[0.05, -0.7 + i * 0.17, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, 0.02, 16]} />
            <meshStandardMaterial color="#c5cad0" metalness={1} roughness={0.3} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Books                                                               */
/* ------------------------------------------------------------------ */

function FoilOrInk({ book }: { book: BookData }) {
  return book.foil ? (
    <meshStandardMaterial color={book.ink} metalness={0.9} roughness={0.28} />
  ) : (
    <meshStandardMaterial color={book.ink} roughness={0.8} />
  );
}

function CoverPhoto({ url, width, height, focusY }: { url: string; width: number; height: number; focusY?: number }) {
  const texture = useTexture(url);
  const fitted = useMemo(() => fitCover(texture.clone(), width / height, focusY), [texture, width, height, focusY]);
  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial map={fitted} roughness={0.55} />
    </mesh>
  );
}

/** Lettering and artwork on the front cover. Lives on the cover's outer face. */
function CoverArt({ book }: { book: BookData }) {
  const { fonts } = useLibrary();
  const [, h, d] = book.size;
  const title = book.title;

  switch (book.kind) {
    case 'journal':
      return (
        <group>
          {book.coverUrl && (
            <group position={[0, h * 0.14, 0]}>
              <mesh position={[0, 0, -0.002]}>
                <planeGeometry args={[d * 0.8, d * 0.8 * 0.56]} />
                <meshStandardMaterial color="#e9dcc0" roughness={0.9} />
              </mesh>
              <CoverPhoto url={book.coverUrl} width={d * 0.74} height={d * 0.74 * 0.53} />
            </group>
          )}
          <Text font={fonts.italic} fontSize={d * 0.11} position={[0, -h * 0.2, 0]} anchorX="center" anchorY="middle">
            {title}
            <FoilOrInk book={book} />
          </Text>
        </group>
      );
    case 'hardback':
      return (
        <group>
          <mesh position={[0, h * 0.18, 0]}>
            <planeGeometry args={[d * 0.6, 0.012]} />
            <FoilOrInk book={book} />
          </mesh>
          <Text font={fonts.semibold} fontSize={d * 0.1} maxWidth={d * 0.75} textAlign="center" lineHeight={1.15} anchorX="center" anchorY="middle">
            {title}
            <FoilOrInk book={book} />
          </Text>
          <mesh position={[0, -h * 0.18, 0]}>
            <planeGeometry args={[d * 0.6, 0.012]} />
            <FoilOrInk book={book} />
          </mesh>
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
            {title}
            <meshStandardMaterial color={book.ink} roughness={0.9} />
          </Text>
        </group>
      );
    case 'album':
      return (
        <group>
          {book.coverUrl && (
            <group position={[0, h * 0.08, 0]}>
              <mesh position={[0, 0, -0.002]}>
                <planeGeometry args={[d * 0.74, h * 0.5]} />
                <FoilOrInk book={book} />
              </mesh>
              <CoverPhoto url={book.coverUrl} width={d * 0.7} height={h * 0.46} />
            </group>
          )}
          <Text font={fonts.semibold} fontSize={d * 0.085} position={[0, -h * 0.32, 0]} anchorX="center" anchorY="middle" letterSpacing={0.08}>
            {title}
            <FoilOrInk book={book} />
          </Text>
        </group>
      );
    case 'picture':
      return (
        <group>
          {book.coverUrl && (
            <group position={[0, h * 0.1, 0]}>
              <CoverPhoto url={book.coverUrl} width={d * 0.9} height={h * 0.62} focusY={0.4} />
            </group>
          )}
          <Text font={fonts.semibold} fontSize={d * 0.085} maxWidth={d * 0.85} textAlign="center" position={[0, -h * 0.33, 0]} anchorX="center" anchorY="middle">
            {title}
            <meshStandardMaterial color={book.ink} roughness={0.8} />
          </Text>
        </group>
      );
    case 'pamphlet':
      return (
        <group>
          <Text font={fonts.regular} fontSize={d * 0.16} position={[0, h * 0.2, 0]} anchorX="center" anchorY="middle">
            {title}
            <meshStandardMaterial color={book.ink} roughness={0.8} />
          </Text>
          <mesh position={[0, h * 0.1, 0]}>
            <planeGeometry args={[d * 0.4, 0.01]} />
            <meshStandardMaterial color={book.ink} roughness={0.8} />
          </mesh>
          <Text font={fonts.italic} fontSize={d * 0.07} position={[0, h * 0.03, 0]} anchorX="center" anchorY="middle">
            Peter Marsh
            <meshStandardMaterial color="#5a5248" roughness={0.8} />
          </Text>
        </group>
      );
    default:
      return null;
  }
}

/** Lettering on the spine, which faces the room while the book is shelved. */
function SpineArt({ book }: { book: BookData }) {
  const { fonts } = useLibrary();
  const [w, h] = book.size;
  const size = Math.min(w * 0.36, book.kind === 'pamphlet' ? 0.07 : 0.19);
  return (
    <group>
      {book.kind === 'notebook' && (
        <mesh position={[0, 0, -0.001]}>
          <planeGeometry args={[w * 0.8, h * 0.62]} />
          <meshStandardMaterial color="#fbf8f0" roughness={0.95} />
        </mesh>
      )}
      {(book.kind === 'hardback' || book.kind === 'album') &&
        [0.42, 0.36, -0.36, -0.42].map((f) => (
          <mesh key={f} position={[0, h * f, 0]}>
            <planeGeometry args={[w * 0.92, 0.018]} />
            <FoilOrInk book={book} />
          </mesh>
        ))}
      <Text
        font={book.kind === 'journal' || book.kind === 'notebook' ? fonts.italic : fonts.semibold}
        fontSize={size}
        maxWidth={h * 0.62}
        rotation={[0, 0, -Math.PI / 2]}
        anchorX="center"
        anchorY="middle"
        letterSpacing={book.kind === 'album' ? 0.1 : 0.02}
      >
        {book.spine}
        <FoilOrInk book={book} />
      </Text>
    </group>
  );
}

/** The first page, which the reader sees as the cover swings open. */
function FirstPage({ book, pageW, pageH }: { book: BookData; pageW: number; pageH: number }) {
  const { fonts } = useLibrary();
  return (
    <group>
      <Text font={fonts.italic} fontSize={pageW * 0.085} maxWidth={pageW * 0.78} textAlign="center" position={[0, pageH * 0.18, 0]} anchorX="center" anchorY="middle">
        {book.title}
        <meshBasicMaterial color="#2a2520" />
      </Text>
      <mesh position={[0, pageH * 0.06, 0]}>
        <planeGeometry args={[pageW * 0.16, 0.008]} />
        <meshBasicMaterial color="#8a7b66" />
      </mesh>
      {book.subtitle && (
        <Text font={fonts.regular} fontSize={pageW * 0.045} maxWidth={pageW * 0.72} lineHeight={1.45} textAlign="center" position={[0, -pageH * 0.04, 0]} anchorX="center" anchorY="top">
          {book.subtitle}
          <meshBasicMaterial color="#4b4339" />
        </Text>
      )}
    </group>
  );
}

function Book({ placement, layout, aspect }: { placement: Placement; layout: Layout; aspect: number }) {
  const { book } = placement;
  const lib = useLibrary();
  const outer = useRef<THREE.Group>(null);
  const cover = useRef<THREE.Group>(null);
  const paper = useRef<THREE.MeshStandardMaterial>(null);
  const [w, h, d] = book.size;
  const isCard = book.kind === 'postcard';
  const t = book.kind === 'pamphlet' ? 0.012 : book.kind === 'picture' ? 0.05 : 0.07;

  const cloth = useMemo(() => {
    if (book.kind === 'notebook') return makeGraphPaper();
    const tex = makeClothNoise(book.cloth);
    tex.repeat.set(2, 2);
    return tex;
  }, [book.kind, book.cloth]);

  const shelfPos = useMemo(() => new THREE.Vector3(...placement.position), [placement.position]);
  const shelfRot = useMemo(() => new THREE.Euler(...placement.rotation), [placement.rotation]);
  const present = useMemo(() => presentPose(book, layout, aspect), [book, layout, aspect]);

  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpRot = useMemo(() => new THREE.Euler(), []);
  const placedOnce = useRef(false);

  useFrame((state, dt) => {
    const g = outer.current;
    if (!g) return;
    const now = state.clock.elapsedTime;
    const delta = Math.min(dt, 1 / 20);

    if (!placedOnce.current) {
      placedOnce.current = true;
      const startOpen = lib.returning === book.id;
      g.position.copy(startOpen ? present.position : shelfPos);
      g.rotation.copy(startOpen ? present.rotation : shelfRot);
      if (cover.current) cover.current.rotation.y = startOpen ? COVER_OPEN : 0;
    }

    let coverTarget = 0;
    let smooth = 0.18;
    tmpPos.copy(shelfPos);
    tmpRot.copy(shelfRot);

    if (lib.selected === book.id) {
      const e = now - lib.selectedAt;
      if (e < 0.3 && !isCard) {
        tmpPos.z += 1.25;
        tmpRot.set(0, 0, 0);
        smooth = 0.12;
      } else {
        tmpPos.copy(present.position);
        tmpRot.copy(present.rotation);
        smooth = 0.32;
      }
      if (e > 0.85) coverTarget = COVER_OPEN;
    } else if (lib.returning === book.id && now - lib.returnAt < 0.55) {
      tmpPos.copy(present.position);
      tmpRot.copy(present.rotation);
    } else if (lib.hovered === book.id && !lib.selected) {
      if (isCard) {
        tmpPos.y += 0.15;
        tmpPos.z += 0.3;
        tmpRot.set(-0.08, shelfRot.y, 0);
      } else {
        tmpPos.z += 0.5;
        tmpPos.y += 0.04;
        tmpRot.set(-0.04, 0.05, 0);
      }
      smooth = 0.12;
    }

    // Lift the paper towards the veil colour as the book opens, so the
    // hand-off to the article reads as one continuous page.
    const glowing = lib.selected === book.id && now - lib.selectedAt > 0.7;
    if (paper.current) easing.damp(paper.current, 'emissiveIntensity', glowing ? 0.85 : 0, 0.35, delta);

    if (lib.reducedMotion) {
      g.position.copy(tmpPos);
      g.rotation.copy(tmpRot);
      if (cover.current) cover.current.rotation.y = coverTarget;
      return;
    }
    easing.damp3(g.position, tmpPos, smooth, delta);
    easing.dampE(g.rotation, tmpRot, smooth, delta);
    if (cover.current) easing.damp(cover.current.rotation, 'y', coverTarget, 0.28, delta);
  });

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    lib.setHovered(book.id);
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => {
    if (lib.hovered === book.id) lib.setHovered(null);
    document.body.style.cursor = '';
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    lib.select(book.id);
  };

  const clothMat = <meshStandardMaterial map={cloth} roughness={book.kind === 'album' ? 0.55 : 0.85} />;
  const paperMat = <meshStandardMaterial ref={paper} color={PAPER} emissive={PAPER} emissiveIntensity={0} roughness={0.95} />;

  if (isCard) {
    return (
      <group ref={outer} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
        <group position={[0, h / 2, 0]}>
          <mesh castShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color={book.cloth} roughness={0.9} />
          </mesh>
          {/* picture side */}
          {book.coverUrl && (
            <group position={[w / 2 + 0.002, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <CoverPhoto url={book.coverUrl} width={d * 0.92} height={h * 0.88} />
            </group>
          )}
          {/* writing side */}
          <group position={[-w / 2 - 0.002, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <Text font={lib.fonts.italic} fontSize={h * 0.16} position={[-d * 0.2, h * 0.12, 0]} anchorX="center" anchorY="middle">
              {book.title}
              <meshBasicMaterial color={book.ink} />
            </Text>
            <mesh position={[0.02, 0, 0]}>
              <planeGeometry args={[0.006, h * 0.75]} />
              <meshBasicMaterial color="#b9ad98" />
            </mesh>
            {[0.05, -0.12, -0.29].map((y) => (
              <mesh key={y} position={[d * 0.24, h * y, 0]}>
                <planeGeometry args={[d * 0.36, 0.006]} />
                <meshBasicMaterial color="#b9ad98" />
              </mesh>
            ))}
            <mesh position={[d * 0.36, h * 0.3, 0]}>
              <planeGeometry args={[d * 0.14, h * 0.22]} />
              <meshBasicMaterial color={book.ink} />
            </mesh>
          </group>
        </group>
      </group>
    );
  }

  const pageW = d - t - 0.04;
  const pageH = h - 0.1;
  const pagesCenterZ = (0.04 - t) / 2;

  return (
    <group ref={outer} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
      <group position={[0, h / 2, 0]}>
        {/* page block */}
        <mesh position={[0, 0, pagesCenterZ]} castShadow receiveShadow>
          <boxGeometry args={[w - 2 * t, pageH, pageW]} />
          {paperMat}
        </mesh>
        <group position={[w / 2 - t - 0.002 + 0.004, 0, pagesCenterZ]} rotation={[0, Math.PI / 2, 0]}>
          <FirstPage book={book} pageW={pageW} pageH={pageH} />
        </group>
        {/* spine */}
        <mesh position={[0, 0, d / 2 - t / 2]} castShadow>
          <boxGeometry args={[w, h, t]} />
          {clothMat}
        </mesh>
        <group position={[0, 0, d / 2 + 0.002]}>
          <SpineArt book={book} />
        </group>
        {/* back board */}
        <mesh position={[-w / 2 + t / 2, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[t, h, d]} />
          {clothMat}
        </mesh>
        {/* front board, hinged at the spine */}
        <group ref={cover} position={[w / 2 - t / 2, 0, d / 2]}>
          <mesh position={[0, 0, -d / 2]} castShadow receiveShadow>
            <boxGeometry args={[t, h, d]} />
            {clothMat}
          </mesh>
          <group position={[t / 2 + 0.002, 0, -d / 2]} rotation={[0, Math.PI / 2, 0]}>
            <CoverArt book={book} />
          </group>
          {/* inside of the board */}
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
/* Scene                                                               */
/* ------------------------------------------------------------------ */

function CameraRig({ layout }: { layout: Layout }) {
  const lib = useLibrary();
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    const cam = state.camera;
    const calm = lib.selected || lib.reducedMotion;
    target.set(
      layout.camera.x + (calm ? 0 : state.pointer.x * 0.45),
      layout.camera.y + (calm ? 0 : state.pointer.y * 0.25),
      layout.camera.z,
    );
    if (lib.reducedMotion) cam.position.copy(target);
    else easing.damp3(cam.position, target, 0.6, Math.min(dt, 1 / 20));
    cam.lookAt(layout.look);
  });
  return null;
}

function SceneContent({ books }: { books: BookData[] }) {
  const { size, camera } = useThree();
  const lib = useLibrary();
  const aspect = size.width / size.height;
  const layout = useMemo(() => computeLayout(books, aspect), [books, aspect]);

  useEffect(() => {
    camera.position.copy(layout.camera);
    camera.lookAt(layout.look);
  }, [camera, layout]);

  const lampY = layout.compact ? 6 : 4.5;
  return (
    <>
      <color attach="background" args={['#1a2f2b']} />
      <fog attach="fog" args={['#1a2f2b', 14, 34]} />
      <ambientLight intensity={0.9} color="#ffe6c4" />
      <hemisphereLight args={['#ffe2b8', '#1b2a26', 0.8]} />
      <spotLight
        position={[-3.5, lampY, 6]}
        angle={0.62}
        penumbra={0.85}
        intensity={320}
        distance={30}
        color="#ffd7a3"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
      />
      <pointLight position={[4, 0.5, 7]} intensity={40} color="#ffcf9a" distance={24} />
      <CameraRig layout={layout} />
      <Bookcase layout={layout} />
      {layout.placements.map((p) => (
        <Book key={p.book.id} placement={p} layout={layout} aspect={aspect} />
      ))}
      {!lib.reducedMotion && <Sparkles count={70} scale={[layout.shelfWidth, 5, 3]} position={[0, 0.6, 1]} size={2.2} speed={0.18} opacity={0.4} color="#ffdcae" />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Island                                                              */
/* ------------------------------------------------------------------ */

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function LibraryScene({ books, fonts }: { books: BookData[]; fonts: Fonts }) {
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

  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  useEffect(() => {
    const ok = hasWebGL();
    setSupported(ok);
    if (ok) document.documentElement.classList.add('library-3d');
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
      document.documentElement.classList.remove('library-3d');
    };
  }, []);

  // Coming back via the back button restores this page from the bfcache with
  // the book still held open. Close it and put it back on the shelf.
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
    const book = byId.get(id);
    if (!book || selected) return;
    sessionStorage.setItem(RETURN_KEY, id);
    if (reducedMotion) {
      setVeil('covering');
      timers.current.push(window.setTimeout(() => window.location.assign(book.href), 180));
      return;
    }
    setReturning(null);
    setSelected(id);
    setSelectedAt(clock.current?.elapsedTime ?? 0);
    timers.current.push(window.setTimeout(() => setVeil('covering'), 1500));
    timers.current.push(window.setTimeout(() => window.location.assign(book.href), 1900));
  };

  // The static link list (rendered by Astro) drives the scene for keyboard
  // and screen-reader users: focus pulls a book out, Enter opens it.
  useEffect(() => {
    if (!supported) return;
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-book-link]'));
    const cleanups = links.map((link) => {
      const id = link.dataset.bookLink ?? '';
      const onFocus = () => setHovered(id);
      const onBlur = () => setHovered((h) => (h === id ? null : h));
      const onClick = (e: MouseEvent) => {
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
  const state: LibraryState = {
    hovered,
    selected,
    selectedAt,
    returning,
    returnAt,
    reducedMotion,
    fonts,
    setHovered,
    select,
  };

  return (
    <LibraryContext.Provider value={state}>
      <div className={`library-canvas${ready ? ' is-ready' : ''}`} aria-hidden="true">
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ fov: FOV, near: 0.1, far: 80, position: [0, 1, 14] }}
          gl={{ antialias: true }}
          onCreated={({ gl, clock: c }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.2;
            clock.current = c;
          }}
          onPointerMissed={() => setHovered(null)}
        >
          <Suspense fallback={null}>
            <SceneContent books={books} />
            <Ready onReady={() => setReady(true)} />
          </Suspense>
        </Canvas>
      </div>
      <p className={`library-caption${caption && !selected ? ' is-visible' : ''}`} aria-hidden="true">
        {caption && (
          <>
            <strong>{caption.title}</strong>
            {caption.subtitle && <span>{caption.subtitle}</span>}
          </>
        )}
      </p>
      <div className={`library-veil is-${veil}`} style={{ background: PAPER }} aria-hidden="true" />
    </LibraryContext.Provider>
  );
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  return null;
}
