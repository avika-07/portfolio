# Avika Pandey — Developer Portfolio

A responsive Next.js portfolio with an interactive grain artwork, a 3D project shelf, an About section, skills, and contact links.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. For a production check, run

```sh
npm test
npm run lint
npm run build
npm start
```

## Update the portfolio

Most content lives in `data/portfolio.ts`.

- Update `SITE_META` and `SOCIAL_LINKS` with your contact details. An email or booking URL takes priority over LinkedIn when present.
- Set `HERO_CONTENT.portraitSrc`, `portraitAlt`, and `portraitFocus` to use your own image. Place the image in `public` and use a path beginning with `/`. The default is abstract artwork.
- Edit `ABOUT_CONTENT` and `SKILLS_GROUPS` with verified information. Add tools only when you can discuss them.
- Add projects to `PROJECTS`. Set a unique `id`, a title, description, local cover image and alt text, category, status, and `href` in the form `/projects#your-id`. Set `isPlaceholder` to `false` to publish. Set `featured` to `true` to include the project on the shelf. Optional `repositoryUrl` and `demoUrl` fields appear in the project dialog.
- Unpublished placeholder entries remain available as templates and are excluded from the public pages.
- Set `SITE_URL` to the deployed HTTPS origin using `.env.example` so canonical social preview URLs and the sitemap can be generated.
- The About background uses Avika's portrait from `public/portrait/hero-portrait.webp`.

The site respects reduced-motion preferences. The grain effect falls back to a static image when WebGL is unavailable. The project shelf stops animating when it settles or leaves the viewport.
