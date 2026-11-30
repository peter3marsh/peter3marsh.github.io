# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally:

- **Professional visitors** (recruiters, hiring managers, collaborators) checking who Peter is: education (UCLA, Northwestern), work in software, AI and biotech, and projects.
- **Friends, family and curious visitors** who come for the personal side: travel photography, Carlos the dog, music, games.

The site should work as a professional calling card that still feels like a person made it.

## Product Purpose

Peter Marsh's personal site: a short bio plus a handful of long-form pages (bio, education & work, projects, travel, Carlos). Success means a visitor leaves knowing what Peter does professionally and having a sense of who he is outside work.

## Positioning

A biomedical engineer turned software and AI developer (medical image segmentation at Cedars-Sinai, ML pipelines at a startup) who also takes travel photos, has played flute for 14 years, and writes in a warm, informal first-person voice (e.g. "Hi I'm Peter (:"). The mix of medical-imaging research, engineering and personal photography is what no other personal site can copy.

## Capabilities and Constraints

- Astro static site deployed to GitHub Pages at peterbmarsh.com. Content lives in `src/content/posts/*.md`.
- Existing features to keep: post pages, tags, search overlay, RSS feed, sitemap, contact page, CV page (PDF résumé).
- **Copy is verbatim.** Post text stays word-for-word. Stale lines are flagged for Peter to update, never rewritten by the design work.
- Images are self-hosted in the repo (moving off Cloudinary): travel photos, photos of Peter, and Carlos photos.
- Campus header images (UCLA, Northwestern) and the Adobe Stock neural-network image are being dropped. Education & Work and My Projects need headers that don't rely on them.
- The travel page must grow: Peter will add Japan 2024 and Rockies heli-skiing 2025 photos later.

## Evidence on Hand

- Portrait of Peter at a Japanese torii-gate path (current home hero, `IMG_5260`).
- Travel photos: Argentina (winter 2023), Ireland (winter 2022), New Zealand (summer 2022), Iceland (summer 2022), three photos each, plus a New Zealand header.
- Carlos: header plus four photos.
- Résumé PDF and PNG in `public/assets/`.
- No testimonials, metrics or press. Don't invent any.

## Stale copy to flag (not edit)

- Home and bio subtitle: "Current M.S. student at Northwestern…"
- Travel: "Pictures to come from Japan 2024, and heli-skiing in the Rocky Mountains 2025 :>"
- Bio: describes Lintbook as the most recent work and the master's as in progress.

## Product Principles

1. Peter's own photos are the visual evidence. Let them be seen large and undecorated.
2. Professional facts must be easy to scan; personal pages get room to breathe.
3. Keep the informal, warm voice. The design shouldn't make it read stiff or corporate.
4. Adding a new trip or post should be a content edit, not a design change.
