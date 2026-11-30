import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://peterbmarsh.com',
  trailingSlash: 'always',
  integrations: [react()],
  // Give Markdown images (the post photos) responsive srcsets instead of the
  // full-size original.
  image: { layout: 'constrained' },
  vite: {
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'three', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing', 'postprocessing', 'maath',
        // Deep imports Vite would otherwise discover late and re-bundle
        // mid-session, which breaks the 3D island with "Outdated Optimize Dep".
        'three/examples/jsm/environments/RoomEnvironment.js',
        'three/examples/jsm/loaders/OBJLoader.js',
      ],
    },
  },
});
