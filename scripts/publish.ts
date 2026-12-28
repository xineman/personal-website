import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { buildStoryBundle, type StorySourceDocument } from '../src/lib/pipeline/bundle.ts';
import { processPhoto } from './photo.ts';

// Publishes a story folder to a running site: derive every object here, upload
// it, then publish the document. `bun run publish:story data/northcape-4000/story.json`

const file = process.argv[2];
if (!file) {
  console.error('usage: bun run publish:story <story.json>');
  process.exit(1);
}

const origin = (process.env.STORY_ORIGIN ?? 'http://localhost:8787').replace(/\/$/, '');
const token = process.env.PUBLISH_TOKEN;
if (!token) {
  console.error('PUBLISH_TOKEN is required');
  process.exit(1);
}

const directory = dirname(resolve(file));
const source = JSON.parse(await readFile(resolve(file), 'utf8')) as StorySourceDocument;

const bundle = await buildStoryBundle(source, {
  gpx: (name) => readFile(resolve(directory, 'gpx', name), 'utf8'),
  photo: async (image) =>
    processPhoto(await readFile(resolve(directory, 'photos', image.file)), image.width, image.height)
});

const authorization = { authorization: `Bearer ${token}` };

for (const object of bundle.objects) {
  const key = `stories/${bundle.document.id}/${object.key}`;
  const body = typeof object.body === 'string' ? object.body : new Uint8Array(object.body);
  const response = await fetch(`${origin}/api/objects/${key}`, {
    method: 'PUT',
    // Explicit non-form content type: workerd rejects PUTs whose content type
    // looks like a form submission (the fetch default) as cross-site requests.
    // The server derives the stored content type from the key extension anyway.
    headers: { ...authorization, 'content-type': 'application/octet-stream' },
    body
  });
  if (!response.ok) throw new Error(`Upload failed for ${key}: ${response.status} ${await response.text()}`);
  console.log(`uploaded ${key}`);
}

const published = await fetch(`${origin}/api/publish`, {
  method: 'POST',
  headers: { ...authorization, 'content-type': 'application/json' },
  body: JSON.stringify({ story: bundle.document })
});
if (!published.ok) throw new Error(`Publish failed: ${published.status} ${await published.text()}`);

const result = await published.json() as { url: string; version: string };
console.log(`published ${origin}${result.url} (version ${result.version})`);
