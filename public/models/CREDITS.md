# Third-party assets

See also `old-skull/LICENSE.md`: the skull is **CC BY-SA 3.0** by Vrav and must stay
credited on the site's /credits/ page.

The rest are CC0 (public domain) from [Poly Haven](https://polyhaven.com),
downloaded at 1K resolution and converted for the web (meshopt-compressed GLB,
WebP textures). No attribution is required; this file is a courtesy record.

Models (`public/models/`)
- brass_goblets.glb: https://polyhaven.com/a/brass_goblets

Textures (`public/textures/`; diffuse, OpenGL normal, and ARM = AO/roughness/metal)
- castle_wall_slates: https://polyhaven.com/a/castle_wall_slates
- wood_table_worn: https://polyhaven.com/a/wood_table_worn
- dark_wooden_planks: https://polyhaven.com/a/dark_wooden_planks
- brown_leather: https://polyhaven.com/a/brown_leather

To re-convert a model:

    npx gltf-transform optimize in.gltf out.glb --texture-compress webp --texture-size 1024 --compress meshopt
