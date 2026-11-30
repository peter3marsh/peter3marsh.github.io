import { createContext, useContext, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { easing } from 'maath';
import * as THREE from 'three';
import type { StudyLayout } from './layout';

export interface Fonts {
  regular: string;
  italic: string;
  semibold: string;
}

export interface StudyState {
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

export const StudyContext = createContext<StudyState | null>(null);

export function useStudy() {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('StudyContext missing');
  return ctx;
}

export interface Pose {
  position: THREE.Vector3;
  rotation: THREE.Euler;
}

/** A point in front of the camera where an object of the given size fills the view. */
export function framePoint(layout: StudyLayout, aspect: number, width: number, height: number, fill = 0.66) {
  const dist = Math.max(height / (fill * 2 * layout.tan), width / ((fill + 0.2) * 2 * layout.tan * aspect));
  const dir = layout.look.clone().sub(layout.camera).normalize();
  const position = layout.camera.clone().addScaledVector(dir, dist);
  // Nudge down a little to clear the fixed site header.
  position.y -= dist * layout.tan * 0.06;
  const pitch = Math.atan2(layout.camera.y - layout.look.y, layout.camera.z - layout.look.z);
  return { position, pitch, dist };
}

interface SelectableOptions {
  id: string;
  base: Pose;
  present: Pose;
  /** Offset and rotation while hovered. */
  hover: Pose;
  /** Where the object goes for the first beat after it is chosen, and passes back through on return. */
  lift?: Pose;
  liftTime?: number;
}

/**
 * Shared motion for anything on the desk that leads to a page: rest, hover,
 * picked up and held to the reader, and the reverse when coming back.
 */
export function useSelectable(ref: React.RefObject<THREE.Object3D | null>, opts: SelectableOptions) {
  const lib = useStudy();
  const target = useMemo(() => ({ position: new THREE.Vector3(), rotation: new THREE.Euler() }), []);
  const placed = useMemo(() => ({ done: false }), []);

  useFrame((state, dt) => {
    const obj = ref.current;
    if (!obj) return;
    const now = state.clock.elapsedTime;
    const delta = Math.min(dt, 1 / 20);

    if (!placed.done) {
      placed.done = true;
      const startHeld = lib.returning === opts.id;
      obj.position.copy(startHeld ? opts.present.position : opts.base.position);
      obj.rotation.copy(startHeld ? opts.present.rotation : opts.base.rotation);
    }

    let smooth = 0.2;
    target.position.copy(opts.base.position);
    target.rotation.copy(opts.base.rotation);

    if (lib.selected === opts.id) {
      const e = now - lib.selectedAt;
      if (e < (opts.liftTime ?? 0.3) && opts.lift) {
        target.position.copy(opts.lift.position);
        target.rotation.copy(opts.lift.rotation);
        smooth = 0.12;
      } else {
        target.position.copy(opts.present.position);
        target.rotation.copy(opts.present.rotation);
        smooth = 0.32;
      }
    } else if (lib.returning === opts.id && now - lib.returnAt < 0.55) {
      target.position.copy(opts.present.position);
      target.rotation.copy(opts.present.rotation);
    } else if (lib.returning === opts.id && opts.lift && now - lib.returnAt < 0.55 + (opts.liftTime ?? 0.3) + 0.35) {
      target.position.copy(opts.lift.position);
      target.rotation.copy(opts.lift.rotation);
      smooth = 0.16;
    } else if (lib.hovered === opts.id && !lib.selected) {
      target.position.copy(opts.hover.position);
      target.rotation.copy(opts.hover.rotation);
      smooth = 0.12;
    }

    if (lib.reducedMotion) {
      obj.position.copy(target.position);
      obj.rotation.copy(target.rotation);
      return;
    }
    easing.damp3(obj.position, target.position, smooth, delta);
    easing.dampE(obj.rotation, target.rotation, smooth, delta);
  });

  return {
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      lib.setHovered(opts.id);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      if (lib.hovered === opts.id) lib.setHovered(null);
      document.body.style.cursor = '';
    },
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      lib.select(opts.id);
    },
  };
}

/** Seconds since this item was chosen, or -1. */
export function useSelectedElapsed(id: string) {
  const lib = useStudy();
  return (now: number) => (lib.selected === id ? now - lib.selectedAt : -1);
}
