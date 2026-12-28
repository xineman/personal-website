# Trip and adventure stories

A SvelteKit app that renders finished trip stories — writing, photos and an interactive GPX route — from content published at runtime, on Cloudflare Workers and R2. See [PRODUCT.md](PRODUCT.md) for the product direction.

The 2022 NorthCape 4000 journal is the first published story and the reference for the story format.

## Development

Run these commands from the project root with Node.js 24 and Bun.

```sh
bun install --frozen-lockfile
bun run dev
```

`bun run dev` serves the app through Vite with the bindings from `wrangler.jsonc`, so story routes read the local R2 bucket. Run `bun run check` to type-check the application, `bun run build` to build it, and `bun run preview` to serve the production build with `wrangler dev`.

Run `bun run cf-typegen` after changing Wrangler bindings or compatibility settings, and commit the updated `worker-configuration.d.ts`.

Copy `.dev.vars.example` to `.dev.vars` and set `PUBLISH_TOKEN` before publishing locally.

The story cover includes a mode switcher to toggle between **Article first** (the scrolling journal synced to the route) and **Route first** (the map-centered overview with short chapter summaries on route pins), also selectable via `?mode=route`.

## How a story is stored

Nothing is rendered at build time. Publishing writes an immutable version and then moves a pointer in the story list:

```
manifest.json                                   story list and each published version
stories/<storyId>/story-<version>.json          the published document, content-addressed
stories/<storyId>/images/<hash>.webp            photos, content-addressed
stories/<storyId>/route/<build>/route.geojson   simplified geometry
stories/<storyId>/route/<build>/telemetry/      ride readings, content-addressed
```

Content-addressed objects are served by `/f/<key>` with `cache-control: public, max-age=31536000, immutable`. `/s/<slug>` reads the manifest and the version document, renders on the server, and exposes the published version as its ETag, so republishing shows up immediately without a cache purge. The manifest lives in R2 rather than a database because there is one writer and no accounts yet.

## Publishing a story

A story folder holds `story.json` plus the files it names:

```
data/northcape-4000/
  story.json    text, chapters, photo metadata, day → GPX mapping
  article.pdf   the original manuscript, kept for reference
  gpx/          one file per day
  photos/       raw camera files; publishing derives WebP from them
```

```sh
PUBLISH_TOKEN=… STORY_ORIGIN=http://127.0.0.1:8787 bun run publish:story data/northcape-4000/story.json
```

The script parses the GPX, simplifies the geometry, builds ride telemetry, derives WebP photos from the raw files at the dimensions `story.json` declares (via `sharp`, CLI-side only), hashes everything, uploads the objects and publishes the document. Deriving everything before upload keeps the server a plain object store and makes the same code reusable in a browser uploader, where canvas replaces `sharp`.

`story.json` owns the mapping the old build hardcoded: `route.days` lists each day's file and chapter, and `route.gaps` marks where a ferry crossing joins one day's track to the next.

Writing requires either `Authorization: Bearer $PUBLISH_TOKEN` or a session cookie from `POST /api/session` with that token. There are no accounts yet, and `PUT /api/objects/*` only accepts the object shapes a published document can reference.

A story currently needs a route, because the reader always renders the map: publishing a document without one is rejected. Route-less stories are the next step for trips without GPS recordings.

## Deploying

Create the bucket and set the secret once per environment, then deploy:

```sh
wrangler r2 bucket create trip-stories
wrangler secret put PUBLISH_TOKEN
bun run deploy
```

Point `STORY_ORIGIN` at the deployed URL when publishing remotely.

## PostHog

For local analytics, copy `.env.example` to `.env` and set `PUBLIC_POSTHOG_KEY` to the project's browser token. The app runs with analytics disabled when either public value is missing.

Set `PUBLIC_POSTHOG_KEY` and `PUBLIC_POSTHOG_HOST` as [Cloudflare Workers Builds variables](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) for production and any preview that should send analytics. SvelteKit reads them at build time.

To enable browser source-map uploads, add `POSTHOG_CLI_API_KEY` as a secret build variable with Error Tracking Write and Organization Read access. Add `POSTHOG_CLI_PROJECT_ID` with the destination project ID and set `POSTHOG_CLI_HOST=https://eu.posthog.com` for the EU project. `bun run build` then uploads the maps to PostHog and removes them from the Cloudflare assets before deployment.
