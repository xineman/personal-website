import { sha256Hex } from './hash.js';
import { buildRoute, type RouteSource } from './route-build.js';
import type { StoryDocument, StoryImage } from './story.js';

/** A photo before it is stored: the file to read rather than an object path. */
export interface StorySourceImage extends Omit<StoryImage, 'src'> {
  file: string;
}

export interface StorySourceDocument extends Omit<StoryDocument, 'images' | 'route'> {
  images: Record<string, StorySourceImage>;
  route: RouteSource | null;
}

export interface PublishObject {
  /** Object path inside the story, without the `stories/<storyId>/` prefix. */
  key: string;
  body: Uint8Array | string;
}

export interface StoryBundle {
  document: StoryDocument;
  objects: PublishObject[];
}

export interface StorySourceFiles {
  gpx: (file: string) => Promise<string>;
  /** Raw file in, published WebP bytes out, at the image's declared dimensions. */
  photo: (image: StorySourceImage) => Promise<Uint8Array>;
}

// Everything expensive happens here, before upload: the server only stores what
// this returns. The same function runs in the publishing CLI and, later, in the
// browser, which is why it takes file readers instead of a filesystem — and why
// photo derivation (sharp here, canvas later) stays behind the reader.
export async function buildStoryBundle(source: StorySourceDocument, read: StorySourceFiles): Promise<StoryBundle> {
  const objects: PublishObject[] = [];
  const images: Record<string, StoryImage> = {};

  for (const [key, image] of Object.entries(source.images)) {
    const body = await read.photo(image);
    const path = `images/${await sha256Hex(body)}.webp`;
    if (!objects.some((object) => object.key === path)) objects.push({ key: path, body });
    images[key] = {
      alt: image.alt,
      caption: image.caption,
      date: image.date,
      width: image.width,
      height: image.height,
      src: path
    };
  }

  let route: { path: string } | null = null;
  if (source.route) {
    const artifacts = await buildRoute(source.route, read.gpx);
    route = { path: artifacts.path };
    for (const [key, body] of Object.entries(artifacts.objects)) objects.push({ key, body });
  }

  return { document: { ...source, images, route }, objects };
}
