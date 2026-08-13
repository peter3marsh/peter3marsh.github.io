import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().default(''),
    description: z.string(),
    date: z.coerce.date(),
    image: z.url(),
    optimized_image: z.url().optional(),
    tags: z.array(z.string()).default([]),
    slug: z.string(),
    featured: z.boolean().default(false),
  }),
});

export const collections = { posts };
