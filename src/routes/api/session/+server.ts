import { equal, publishToken, sessionCookie, sessionValue } from '#lib/server/auth.js';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, cookies, url }) => {
  const body = await request.json().catch(() => ({})) as { token?: unknown };
  const expected = publishToken();
  if (!expected) return Response.json({ error: 'PUBLISH_TOKEN is not configured' }, { status: 500 });
  if (typeof body.token !== 'string' || !equal(body.token, expected)) {
    return Response.json({ error: 'Wrong token' }, { status: 401 });
  }
  cookies.set(sessionCookie, await sessionValue(), {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: url.protocol === 'https:',
    maxAge: 60 * 60 * 24 * 7
  });
  return Response.json({ ok: true });
};
