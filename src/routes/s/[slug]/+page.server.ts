import { error } from '@sveltejs/kit';
import { resolveStory } from '#lib/pipeline/story.js';
import { objectUrl, readPublishedStory } from '#lib/server/stories.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, setHeaders }) => {
  const published = await readPublishedStory(params.slug);
  if (!published) error(404, 'Story not found');

  const story = resolveStory(published.document, (path) => objectUrl(published.document.id, path));

  // Readers revalidate against the published version, so a republish is visible
  // immediately without a cache purge.
  setHeaders({
    'cache-control': 'public, max-age=0, must-revalidate',
    etag: `"${published.entry.version}"`
  });

  return { story, routeUrl: objectUrl(published.document.id, published.document.route.path) };
};
