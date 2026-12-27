import { env } from 'cloudflare:workers';
import { sha256Hex } from '../pipeline/hash.js';
import { parseStoryDocument, type StoryDocument } from '../pipeline/story.js';

// The story list lives in one small object. Storage is read-modify-write, which
// is honest for a single publisher and will move to a database when accounts
// arrive.
const manifestKey = 'manifest.json';

export interface ManifestEntry {
  id: string;
  slug: string;
  title: string;
  description: string;
  version: string;
  updatedAt: number;
}

export interface Manifest {
  stories: ManifestEntry[];
}

export function versionKey(id: string, version: string) {
  return `stories/${id}/story-${version}.json`;
}

export function objectUrl(id: string, path: string) {
  return `/f/stories/${id}/${path}`;
}

export async function readManifest(): Promise<Manifest> {
  const object = await env.BUCKET.get(manifestKey);
  if (!object) return { stories: [] };
  const value = await object.json<Manifest>();
  return { stories: Array.isArray(value?.stories) ? value.stories : [] };
}

async function writeManifest(manifest: Manifest) {
  await env.BUCKET.put(manifestKey, JSON.stringify(manifest, null, 2), {
    httpMetadata: { contentType: 'application/json', cacheControl: 'no-store' }
  });
}

export async function readPublishedStory(slug: string) {
  const manifest = await readManifest();
  const entry = manifest.stories.find((story) => story.slug === slug);
  if (!entry) return null;
  const object = await env.BUCKET.get(versionKey(entry.id, entry.version));
  if (!object) return null;
  return { entry, document: parseStoryDocument(await object.json()) };
}

// Publishing writes an immutable version and then moves the pointer. Cache
// headers and readers only ever depend on the version, never on publish order.
export async function publishStory(document: StoryDocument) {
  const json = JSON.stringify(document);
  const version = await sha256Hex(json, 16);
  await env.BUCKET.put(versionKey(document.id, version), json, {
    httpMetadata: { contentType: 'application/json' }
  });

  const entry: ManifestEntry = {
    id: document.id,
    slug: document.slug,
    title: document.title,
    description: document.description,
    version,
    updatedAt: Date.now()
  };
  const manifest = await readManifest();
  manifest.stories = [...manifest.stories.filter((story) => story.id !== document.id), entry]
    .sort((a, b) => a.title.localeCompare(b.title));
  await writeManifest(manifest);
  return { version, entry };
}

/** Fails a publish whose object paths were never uploaded. */
export async function missingObjects(document: StoryDocument) {
  const paths = [
    ...(document.route ? [document.route.path] : []),
    ...Object.values(document.images).map((image) => image.src)
  ];
  const missing: string[] = [];
  for (const path of paths) {
    if (!await env.BUCKET.head(`stories/${document.id}/${path}`)) missing.push(path);
  }
  return missing;
}
