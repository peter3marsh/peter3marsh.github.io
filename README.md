# peterbmarsh.com

Peter Marsh's personal website, built with Astro and TypeScript and deployed to GitHub Pages.

## Local development

```bash
npm install
npm run dev
```

The development server starts at `http://localhost:4321` by default.

## Checks and production build

```bash
npm run check
npm run build
```

The static production site is written to `dist/`.

## Content

Long-form pages live in `src/content/posts/`. Their frontmatter is validated by `src/content.config.ts`, and the `slug` field controls the public URL.

Shared page structure is in `src/layouts/` and `src/components/`. Site-wide styling is in `src/styles/global.css`.

## Deployment

Pushing `master` runs `.github/workflows/deploy.yml`, which builds the site and deploys it to GitHub Pages. GitHub's Pages source must be set to **GitHub Actions** once in the repository settings.

## Theme history

This site began with Thiago Rossener's Jekflix theme. The current Astro implementation is a ground-up rewrite that preserves the visual character of that original design; its MIT license remains in `LICENSE`.
