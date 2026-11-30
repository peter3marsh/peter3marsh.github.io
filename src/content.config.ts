import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      subtitle: z.string().default(''),
      description: z.string(),
      date: z.coerce.date(),
      // Header photo, self-hosted in src/assets/photos (optional).
      image: image().optional(),
      tags: z.array(z.string()).default([]),
      slug: z.string(),
      featured: z.boolean().default(false),
    }),
});

export const collections = { posts };
