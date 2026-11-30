import * as THREE from 'three';

/** Where an object sits on the desk: x/z on the desktop, rotation about y. */
export interface Spot {
  x: number;
  z: number;
  rotY: number;
  /** Height above the desktop. */
  y?: number;
  /** Id of the book this one is stacked on; its thickness sets the height. */
  on?: string;
  /** Another book is stacked on this one, so it slides out rather than lifting. */
  under?: boolean;
}

export interface StudyLayout {
  compact: boolean;
  fov: number;
  tan: number;
  camera: THREE.Vector3;
  look: THREE.Vector3;
  desk: { width: number; depth: number; centerZ: number };
  wallZ: number;
  window: { x: number; bottom: number; width: number; height: number };
  /** Interactive objects, keyed by item id. The postcard hangs on the wall. */
  spots: Record<string, Spot>;
  postcard: { x: number; y: number; tilt: number };
  /** Wrought-iron candle sconce on the right-hand side of the tower. */
  sconce: { x: number; y: number };
  decor: {
    candles: Spot;
    skull: Spot;
    potions: Spot;
    flute: Spot;
    inkpot: Spot;
    goblets: Spot | null;
    dagger: Spot | null;
    staff: { x: number; z: number } | null;
  };
}

export const DESK_TOP = 0;
export const FLOOR_Y = -3.2;
export const TOWER_RADIUS = 16;

/** The tower wall curves towards the room; this is its z at a given x. */
export function wallZAt(layout: Pick<StudyLayout, 'wallZ'>, x: number) {
  const centerZ = layout.wallZ + TOWER_RADIUS;
  return centerZ - Math.sqrt(TOWER_RADIUS * TOWER_RADIUS - x * x);
}

function fitDistance(width: number, height: number, tan: number, aspect: number) {
  return Math.max(height / (2 * tan), width / (2 * tan * aspect));
}

export function computeLayout(aspect: number): StudyLayout {
  const compact = aspect < 0.95;

  if (!compact) {
    const fov = 34;
    const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const look = new THREE.Vector3(0.1, 1.7, -1.0);
    const dir = new THREE.Vector3(0, 2.6, 10).normalize();
    const dist = Math.max(14, fitDistance(14.2, 8.6, tan, aspect));
    return {
      compact,
      fov,
      tan,
      look,
      camera: look.clone().addScaledVector(dir, dist),
      desk: { width: 10.6, depth: 4.9, centerZ: -0.2 },
      wallZ: -3.6,
      window: { x: 0.5, bottom: 0.9, width: 2.8, height: 3.7 },
      spots: {
        // Footprints checked for overlaps (including the slide-out of the
        // bottom book) against every prop below; re-check after moving things.
        'education-work': { x: -2.05, z: 0.65, rotY: 0.1, under: true },
        'my-projects': { x: -1.95, z: 0.6, rotY: -0.06, on: 'education-work' },
        travel: { x: 0.5, z: 0.6, rotY: 0 },
        'my-dog': { x: 2.5, z: 1.05, rotY: 0 },
        myCV: { x: -4.5, z: 0.9, rotY: 1.2 },
        contact: { x: 2.75, z: -1.55, rotY: 0 },
      },
      postcard: { x: -3.3, y: 3.2, tilt: 0.07 },
      sconce: { x: 5.3, y: 3.0 },
      decor: {
        candles: { x: -1.9, z: -1.85, rotY: 0 },
        skull: { x: -4.35, z: -1.55, rotY: 0.35 },
        potions: { x: 4.4, z: -1.95, rotY: 0 },
        flute: { x: 0.55, z: -1.85, rotY: 0.05 },
        inkpot: { x: -3.05, z: -2.1, rotY: 0 },
        goblets: null,
        dagger: { x: 4.3, z: 0.85, rotY: -1.15 },
        staff: { x: -5.75, z: -2.2 },
      },
    };
  }

  const fov = 44;
  const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const look = new THREE.Vector3(0, 0.9, -0.7);
  const dir = new THREE.Vector3(0, 10, 7.6).normalize();
  const dist = Math.max(10, fitDistance(6.3, 8.6, tan, aspect));
  return {
    compact,
    fov,
    tan,
    look,
    camera: look.clone().addScaledVector(dir, dist),
    desk: { width: 6.8, depth: 6.8, centerZ: -0.2 },
    wallZ: -3.9,
    window: { x: 0.35, bottom: 1.2, width: 2.6, height: 3.8 },
    spots: {
      'education-work': { x: -1.5, z: 0.6, rotY: 0.1, under: true },
      'my-projects': { x: -1.35, z: 0.55, rotY: -0.08, on: 'education-work' },
      travel: { x: 1.6, z: 0.7, rotY: -0.1, under: true },
      'my-dog': { x: 1.65, z: 0.8, rotY: 0.18, on: 'travel' },
      myCV: { x: -1.5, z: 2.75, rotY: 0.15 },
      contact: { x: 1.95, z: -1.6, rotY: 0 },
    },
    postcard: { x: -2.2, y: 3.0, tilt: 0.07 },
    sconce: { x: 2.65, y: 3.4 },
    decor: {
      candles: { x: -0.5, z: -2.6, rotY: 0 },
      skull: { x: -2.4, z: -2.5, rotY: 0.3 },
      potions: { x: 2.45, z: -2.9, rotY: -0.2 },
      flute: { x: -0.3, z: -1.25, rotY: 0.1 },
      inkpot: { x: -2.65, z: -1.1, rotY: 0 },
      goblets: null,
      dagger: null,
      staff: { x: -3.9, z: -2.9 },
    },
  };
}
