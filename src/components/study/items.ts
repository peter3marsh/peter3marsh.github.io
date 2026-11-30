// Everything on the wizard's desk that leads somewhere. Titles and
// subtitles come from the content collection at build time so the copy stays
// verbatim; this file only holds each object's physical design.

export type ItemKind = 'hardback' | 'notebook' | 'album' | 'picture' | 'postcard' | 'scroll' | 'crystal';

export const BOOK_KINDS: ItemKind[] = ['hardback', 'notebook', 'album', 'picture'];

export interface ItemDesign {
  id: string;
  kind: ItemKind;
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
  { id: 'education-work', kind: 'hardback', size: [0.78, 2.75, 1.85], cloth: '#5b1f2a', ink: '#d8b45a', foil: true },
  { id: 'my-projects', kind: 'notebook', size: [0.44, 2.5, 1.75], cloth: '#cfdccb', ink: '#1c2430', foil: false },
  { id: 'travel', kind: 'album', size: [0.82, 2.1, 2.3], cloth: '#6e4630', ink: '#e9d3a8', foil: true, coverImage: 'travel' },
  { id: 'my-dog', kind: 'picture', size: [0.34, 1.7, 1.55], cloth: '#d9a441', ink: '#3a2a12', foil: false, coverImage: 'carlos' },
  { id: 'myCV', kind: 'scroll', size: [0.2, 2.0, 0.2], cloth: '#e8dcbf', ink: '#8c1c1c', foil: false },
  { id: 'contact', kind: 'crystal', size: [0.7, 0.7, 0.7], cloth: '#7f6bff', ink: '#c9bcff', foil: false },
];

/** Paper colour shared by every page and the page-turn veil. */
export const PAPER = '#f1ebdf';
