import { env } from 'cloudflare:workers';

const encoder = new TextEncoder();
const lifetime = 60 * 60 * 24 * 7;

export const sessionCookie = 'editor';

function hex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function equal(a: string, b: string) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

async function sign(secret: string, value: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

/** Empty when the secret is missing, which makes every write request fail closed. */
export function publishToken() {
  return env.PUBLISH_TOKEN ?? '';
}

export async function sessionValue() {
  const expires = Math.floor(Date.now() / 1000) + lifetime;
  return `${expires}.${await sign(publishToken(), String(expires))}`;
}

function cookieValue(header: string | null, name: string) {
  for (const part of header?.split(';') ?? []) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
}

// One shared secret gates writing: a bearer token for scripts, a signed cookie
// for the browser. There are no accounts, so there is nothing else to check.
export async function isEditor(request: Request) {
  const token = publishToken();
  if (!token) return false;
  const authorization = request.headers.get('authorization');
  if (authorization?.startsWith('Bearer ')) return equal(authorization.slice(7).trim(), token);

  const cookie = cookieValue(request.headers.get('cookie'), sessionCookie);
  const [expires, signature] = cookie?.split('.') ?? [];
  if (!expires || !signature) return false;
  if (Number(expires) < Date.now() / 1000) return false;
  return equal(signature, await sign(token, expires));
}
