import { readManifest } from '#lib/server/stories.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
  const manifest = await readManifest();
  return { stories: manifest.stories };
};
