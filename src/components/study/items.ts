// Everything on the wizard's desk that leads somewhere. Titles and
// subtitles come from the content collection at build time so the copy stays
// verbatim; this file only holds each object's physical design.

export type ItemKind = 'hardback' | 'notebook' | 'album' | 'picture' | 'postcard' | 'scroll' | 'crystal';

export const BOOK_KINDS: ItemKind[] = ['hardback', 'notebook', 'album', 'picture'];

export type Emblem = 'star' | 'gear' | 'compass' | 'paw';

export interface ItemDesign {
  id: string;
  kind: ItemKind;
  /** Gilt sigil tooled into a tome's front cover. */
  emblem?: Emblem;
  /** Books: thickness (x), height (y), depth (z) in scene units (~10 cm). */
  size: [number, number, number];
  cloth: string;
  ink: string;
  foil: boolean;
  coverImage?: string;
}

export interface ItemData extends ItemDesign {
  href: string;
  title: string;
  subtitle: string;
  coverUrl?: string;
}

export const DESIGNS: ItemDesign[] = [
  { id: 'my-bio', kind: 'postcard', size: [0.03, 1.05, 1.5], cloth: '#f2ead8', ink: '#2b4c7e', foil: false, coverImage: 'peter' },
  // Tome leather: these colours tint a photo-scanned brown leather, so white means natural.
  { id: 'education-work', kind: 'hardback', emblem: 'star', size: [0.75, 2.35, 1.6], cloth: '#ff8f8f', ink: '#e0bc62', foil: true },
  { id: 'my-projects', kind: 'notebook', emblem: 'gear', size: [0.5, 2.1, 1.5], cloth: '#93c7a8', ink: '#e0bc62', foil: true },
  { id: 'travel', kind: 'album', emblem: 'compass', size: [0.72, 1.85, 2.0], cloth: '#ffffff', ink: '#e9cf8f', foil: true, coverImage: 'travel' },
  { id: 'my-dog', kind: 'picture', emblem: 'paw', size: [0.4, 1.45, 1.3], cloth: '#ffd58a', ink: '#f0d590', foil: true, coverImage: 'carlos' },
  { id: 'myCV', kind: 'scroll', size: [0.2, 2.0, 0.2], cloth: '#e8dcbf', ink: '#8c1c1c', foil: false },
  { id: 'contact', kind: 'crystal', size: [0.7, 0.7, 0.7], cloth: '#7f6bff', ink: '#c9bcff', foil: false },
];

/** Paper colour shared by every page and the page-turn veil. */
export const PAPER = '#f1ebdf';
