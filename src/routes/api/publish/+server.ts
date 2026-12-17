import { parseStoryDocument, type StoryDocument } from '#lib/pipeline/story.js';
import { isEditor } from '#lib/server/auth.js';
import { missingObjects, publishStory, readManifest } from '#lib/server/stories.js';
import type { RequestHandler } from './$types';

const invalid = (status: number, error: string) => Response.json({ error }, { status });

// Validation failures are rejected here rather than raised, so a bad document
// comes back as the JSON this endpoint returns everywhere else.
export const POST: RequestHandler = async ({ request }) => {
  if (!await isEditor(request)) return invalid(401, 'Not authorized');

  const body = await request.json().catch(() => ({})) as { story?: unknown };
  let document: StoryDocument;
  try {
    document = parseStoryDocument(body.story);
  } catch (exception) {
    return invalid(400, exception instanceof Error ? exception.message : 'Invalid story');
  }

  // Readers resolve a story by slug, so two story IDs must never share one.
  const owner = (await readManifest()).stories.find((story) => story.slug === document.slug && story.id !== document.id);
  if (owner) return invalid(409, `Slug "${document.slug}" already belongs to ${owner.id}`);

  const missing = await missingObjects(document);
  if (missing.length) return invalid(400, `Objects were not uploaded: ${missing.join(', ')}`);

  const { version, entry } = await publishStory(document);
  return Response.json({ slug: entry.slug, version, url: `/s/${entry.slug}` });
};
