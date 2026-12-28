const encoder = new TextEncoder();

// Content hashes name objects in storage, so they must be identical in Node,
// a worker and the browser. Web Crypto covers all three.
export async function sha256Hex(input: string | Uint8Array, length = 12) {
  const bytes: BufferSource = typeof input === 'string' ? encoder.encode(input) : new Uint8Array(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, length);
}
