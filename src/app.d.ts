// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace Cloudflare {
		interface Env {
			/** Shared secret for writing stories. A secret in production, a dev var locally. */
			PUBLISH_TOKEN?: string;
		}
	}
}

export {};
