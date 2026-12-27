import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';

// A missing object may be uploaded by a later publish, so the miss must not stay
// in any cache and hide an object that now exists.
const missing = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });

// Story objects are content-addressed, so they never change and can be cached
// forever. Anything outside `stories/` is off limits, which keeps the story manifest
// and future private objects unreachable.
export const GET: RequestHandler = async ({ params }) => {
  if (!params.key.startsWith('stories/')) return missing();

  const object = await env.BUCKET.get(params.key);
  if (!object) return missing();

  // Read the object rather than passing its stream on: in dev the stream comes
  // from the bindings proxy and does not survive the dev server's response
  // handling. Objects are capped well below the memory limit.
  const body = await object.arrayBuffer();
  return new Response(body, {
    headers: {
      'cache-control': object.httpMetadata?.cacheControl ?? 'public, max-age=31536000, immutable',
      'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      etag: object.httpEtag
    }
  });
};
