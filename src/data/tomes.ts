// Each article is one of the objects on the study desk; its page borrows
// that object's leather colour and gilt sigil.
export type Emblem = 'star' | 'gear' | 'compass' | 'paw' | 'stamp';

export interface Tome {
  leather: string;
  emblem: Emblem;
}

export const TOMES: Record<string, Tome> = {
  'my-bio': { leather: '#2b4c7e', emblem: 'stamp' },
  'education-work': { leather: '#7a2a30', emblem: 'star' },
  'my-projects': { leather: '#2f5a46', emblem: 'gear' },
  travel: { leather: '#6b4a2e', emblem: 'compass' },
  'my-dog': { leather: '#8a6526', emblem: 'paw' },
};

export const FALLBACK_TOME: Tome = { leather: '#5a3a2a', emblem: 'star' };

export const tomeFor = (slug: string) => TOMES[slug] ?? FALLBACK_TOME;
