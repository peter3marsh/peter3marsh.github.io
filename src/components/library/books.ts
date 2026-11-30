// Shelf contents. Each book's physical form matches what's inside it.
// Titles and subtitles are passed in from the content collection at build
// time so the copy stays verbatim; this file only holds the physical design.

export type BookKind = 'journal' | 'hardback' | 'notebook' | 'album' | 'picture' | 'pamphlet' | 'postcard';

export interface BookDesign {
  id: string;
  kind: BookKind;
  /** Thickness (x), height (y), depth (z) in scene units (~10 cm). */
  size: [number, number, number];
  cloth: string;
  /** Spine lettering colour; foil books get a metallic material. */
  ink: string;
  foil: boolean;
  /** Key into the cover image map, if the cover carries a photo. */
  coverImage?: string;
  /** Small lean against its neighbour, in radians. */
  lean?: number;
}

export interface BookData extends BookDesign {
  href: string;
  title: string;
  spine: string;
  subtitle: string;
  coverUrl?: string;
}

export const DESIGNS: BookDesign[] = [
  { id: 'my-bio', kind: 'journal', size: [0.52, 2.35, 1.65], cloth: '#2f5d4f', ink: '#d8b45a', foil: true, coverImage: 'peter' },
  { id: 'education-work', kind: 'hardback', size: [0.78, 2.75, 1.85], cloth: '#22305a', ink: '#d8b45a', foil: true },
  { id: 'my-projects', kind: 'notebook', size: [0.44, 2.5, 1.75], cloth: '#cfdccb', ink: '#1c2430', foil: false },
  { id: 'travel', kind: 'album', size: [0.82, 2.1, 2.3], cloth: '#7d4f33', ink: '#e9d3a8', foil: true, coverImage: 'travel' },
  { id: 'my-dog', kind: 'picture', size: [0.34, 1.7, 1.55], cloth: '#d9a441', ink: '#3a2a12', foil: false, coverImage: 'carlos', lean: -0.06 },
  { id: 'myCV', kind: 'pamphlet', size: [0.14, 2.2, 1.6], cloth: '#ece7dc', ink: '#7a1e2c', foil: false, lean: -0.11 },
  { id: 'contact', kind: 'postcard', size: [0.03, 1.05, 1.5], cloth: '#f2ead8', ink: '#2b4c7e', foil: false, lean: -0.32 },
];

/** Paper colour shared by every book's pages and the page-turn overlay. */
export const PAPER = '#f1ebdf';
