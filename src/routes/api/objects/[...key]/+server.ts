import { env } from 'cloudflare:workers';
import { isEditor } from '#lib/server/auth.js';
import type { RequestHandler } from './$types';

// Only the object shapes a published document can reference, so a leaked token
// cannot turn the bucket into general purpose storage.
const keyPattern = /^stories\/[a-z0-9][a-z0-9-]{0,63}\/(images\/[a-f0-9]{12}\.webp|route\/[a-f0-9]{12}\/route\.geojson|route\/[a-f0-9]{12}\/telemetry\/[a-z0-9-]{1,80}\.json)$/;
const maxBytes = 8 * 1024 * 1024;

const reject = (status: number, error: string) => Response.json({ error }, { status });

export const PUT: RequestHandler = async ({ params, request }) => {
  if (!await isEditor(request)) return reject(401, 'Not authorized');

  const key = params.key;
  if (!keyPattern.test(key)) return reject(400, 'Unsupported object key');
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) return reject(413, 'Object is too large');

  // Buffered rather than streamed: in dev the request body and the bucket both
  // cross the bindings proxy, which cannot pass a stream between them.
  const body = await request.arrayBuffer();
  if (!body.byteLength) return reject(400, 'Missing body');
  if (body.byteLength > maxBytes) return reject(413, 'Object is too large');

  // The key extension decides the type, so an uploaded object can never claim
  // to be HTML on a page the site serves.
  await env.BUCKET.put(key, body, {
    httpMetadata: {
      contentType: key.endsWith('.webp') ? 'image/webp' : key.endsWith('.geojson') ? 'application/geo+json' : 'application/json',
      cacheControl: 'public, max-age=31536000, immutable'
    }
  });
  return Response.json({ key });
};
