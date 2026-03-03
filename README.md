# Stealth GEOINT Grid

X-only, frontend-only real-time war and geopolitics MVP.

## What It Does

- Scrapes X ecosystem mirrors by topic query (no paid X API).
- Auto-discovers mirror hosts from `status.d420.de`.
- Rotates across multiple public proxy templates with health scoring.
- Deduplicates and normalizes posts into a live tactical feed.
- Auto-extracts emergent topics and ranks them by score + velocity.
- Builds region heat overlays from post geo hints.
- Renders drilldown with official X oEmbed where available.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS (v4, with custom tactical theme)
- D3 geo + TopoJSON world map
- Vitest unit tests

## Scripts

- `npm run clean` - remove `.next` build cache
- `npm run dev` - start local dev server
- `npm run lint` - run ESLint
- `npm run test` - run Vitest in watch mode
- `npm run test:run` - run Vitest once
- `npm run build` - production build

## Deployment (Vercel Free)

1. Push to GitHub.
2. Import project in Vercel as a Next.js app.
3. Use Node 22.x runtime in Vercel project settings.
4. Set `NEXT_PUBLIC_SITE_URL` to your production URL (for OG/Twitter metadata).
5. Deploy with default build command: `npm run build`.

## Notes

- Use Node `22.x` (or `20.x`) for local stability. Node `23.x` is not a supported LTS target for this stack.
- This app intentionally uses unofficial scraping paths due X API cost constraints.
- Data quality and availability are variable by mirror/proxy health.
- The UI shows degraded/offline states when ingestion paths fail.
