import type { Coordinates } from '../map/route-data.js';

/** A photo as published: metadata plus the object path it lives at. */
export interface StoryImage {
  alt: string;
  caption: string;
  date: string;
  width: number;
  height: number;
  src: string;
}

/** Photos placed after a given paragraph of a chapter or the afterword. */
export interface StoryPhotoPlacement {
  after: number;
  images: string[];
}

export interface StoryChapter {
  id: string;
  title: string;
  pin: string;
  location: string;
  days: [number, number];
  coordinates: [number, number];
  labelSide: string;
  paragraphs: string[];
  photos: StoryPhotoPlacement[];
}

/** Where a photo sits on the route, which is independent of where it is placed in the text. */
export interface StoryPhotoAnchor {
  key: string;
  coordinates: [number, number];
  day: number;
  time?: string;
  note?: string;
}

export interface StoryDocument {
  id: string;
  slug: string;
  title: string;
  description: string;
  cover: { heading: string[]; subtitle: string; facts: string[] };
  journal: { heading: string; hint: string };
  intro: string[];
  chapters: StoryChapter[];
  afterword: { title: string; paragraphs: string[]; photos: StoryPhotoPlacement[] };
  images: Record<string, StoryImage>;
  photoAnchors: StoryPhotoAnchor[];
  route: { path: string } | null;
}

/** A route photo merged with the image it points at, as the map wants it. */
export interface StoryPhotoMarker {
  id: string;
  src: string;
  alt: string;
  caption: string;
  date: string;
  width: number;
  height: number;
  coordinates: Coordinates;
  day: number;
  time?: string;
  note?: string;
}

/** The document with storage paths resolved into request URLs. */
export interface Story extends Omit<StoryDocument, 'images'> {
  images: Record<string, StoryImage & { url: string }>;
  photos: StoryPhotoMarker[];
}

export function resolveStory(document: StoryDocument, objectUrl: (path: string) => string): Story {
  const images = Object.fromEntries(Object.entries(document.images)
    .map(([key, image]) => [key, { ...image, url: objectUrl(image.src) }]));
  const photos = document.photoAnchors.map((anchor): StoryPhotoMarker => {
    const image = images[anchor.key];
    if (!image) throw new Error(`Photo anchor "${anchor.key}" has no image`);
    return {
      id: anchor.key,
      src: image.url,
      alt: image.alt,
      caption: image.caption,
      date: image.date,
      width: image.width,
      height: image.height,
      coordinates: anchor.coordinates,
      day: anchor.day,
      time: anchor.time,
      note: anchor.note
    };
  });
  return { ...document, images, photos };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(field: string, expected: string): never {
  throw new Error(`Story field "${field}" must be ${expected}`);
}

function record(value: unknown, field: string): Record<string, unknown> {
  return isRecord(value) ? value : fail(field, 'an object');
}

function text(value: unknown, field: string): string {
  return typeof value === 'string' ? value : fail(field, 'a string');
}

function optionalText(value: unknown, field: string): string | undefined {
  return value === undefined || value === null ? undefined : text(value, field);
}

function count(value: unknown, field: string): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fail(field, 'a number');
}

function array(value: unknown, field: string): unknown[] {
  return Array.isArray(value) ? value : fail(field, 'a list');
}

function strings(value: unknown, field: string): string[] {
  return array(value, field).map((entry, index) => text(entry, `${field}[${index}]`));
}

function pair(value: unknown, field: string): [number, number] {
  const entries = array(value, field);
  if (entries.length !== 2) fail(field, 'a pair of numbers');
  return [count(entries[0], `${field}[0]`), count(entries[1], `${field}[1]`)];
}

function placements(value: unknown, field: string): StoryPhotoPlacement[] {
  return array(value, field).map((entry, index) => {
    const placement = record(entry, `${field}[${index}]`);
    return {
      after: count(placement.after, `${field}[${index}].after`),
      images: strings(placement.images, `${field}[${index}].images`)
    };
  });
}

const idPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
const objectPathPattern = /^(images\/[a-f0-9]{12}\.webp|route\/[a-f0-9]{12}\/route\.geojson)$/;

// The publish endpoint is the only way content enters storage, so validation
// lives here and rejects anything the reader would not be able to render.
export function parseStoryDocument(value: unknown): StoryDocument {
  const input = record(value, 'story');
  const id = text(input.id, 'id');
  const slug = text(input.slug, 'slug');
  if (!idPattern.test(id)) fail('id', 'a lowercase slug');
  if (!idPattern.test(slug)) fail('slug', 'a lowercase slug');

  const cover = record(input.cover, 'cover');
  const journal = record(input.journal, 'journal');
  const afterwordInput = record(input.afterword, 'afterword');
  const route = input.route === null || input.route === undefined ? null : record(input.route, 'route');

  const images = Object.fromEntries(Object.entries(record(input.images, 'images')).map(([key, entry]) => {
    const image = record(entry, `images.${key}`);
    const src = text(image.src, `images.${key}.src`);
    if (!objectPathPattern.test(src)) fail(`images.${key}.src`, 'a photo object path');
    return [key, {
      alt: text(image.alt, `images.${key}.alt`),
      caption: text(image.caption, `images.${key}.caption`),
      date: text(image.date, `images.${key}.date`),
      width: count(image.width, `images.${key}.width`),
      height: count(image.height, `images.${key}.height`),
      src
    }];
  }));

  const routePath = route ? text(route.path, 'route.path') : null;
  if (routePath === null) throw new Error('A story needs a route: the reader cannot render one without it yet');
  if (!objectPathPattern.test(routePath)) fail('route.path', 'a route object path');

  const chapters = array(input.chapters, 'chapters').map((entry, index) => {
    const chapter = record(entry, `chapters[${index}]`);
    return {
      id: text(chapter.id, `chapters[${index}].id`),
      title: text(chapter.title, `chapters[${index}].title`),
      pin: text(chapter.pin, `chapters[${index}].pin`),
      location: text(chapter.location, `chapters[${index}].location`),
      days: pair(chapter.days, `chapters[${index}].days`),
      coordinates: pair(chapter.coordinates, `chapters[${index}].coordinates`),
      labelSide: text(chapter.labelSide, `chapters[${index}].labelSide`),
      paragraphs: strings(chapter.paragraphs, `chapters[${index}].paragraphs`),
      photos: placements(chapter.photos, `chapters[${index}].photos`)
    };
  });
  const afterword = {
    title: text(afterwordInput.title, 'afterword.title'),
    paragraphs: strings(afterwordInput.paragraphs, 'afterword.paragraphs'),
    photos: placements(afterwordInput.photos, 'afterword.photos')
  };
  const photoAnchors = array(input.photoAnchors, 'photoAnchors').map((entry, index) => {
    const anchor = record(entry, `photoAnchors[${index}]`);
    return {
      key: text(anchor.key, `photoAnchors[${index}].key`),
      coordinates: pair(anchor.coordinates, `photoAnchors[${index}].coordinates`),
      day: count(anchor.day, `photoAnchors[${index}].day`),
      time: optionalText(anchor.time, `photoAnchors[${index}].time`),
      note: optionalText(anchor.note, `photoAnchors[${index}].note`)
    };
  });

  // A photo placed in the text or on the map must exist, otherwise publishing
  // succeeds and every reader then fails to render the story.
  const photoPlacements = [...chapters.flatMap(({ photos }) => photos), ...afterword.photos];
  const placed = [...photoPlacements.flatMap(({ images }) => images), ...photoAnchors.map(({ key }) => key)];
  const unknown = [...new Set(placed)].filter((key) => !Object.hasOwn(images, key));
  if (unknown.length) throw new Error(`Story places photos that images does not define: ${unknown.join(', ')}`);

  return {
    id,
    slug,
    title: text(input.title, 'title'),
    description: text(input.description, 'description'),
    cover: {
      heading: strings(cover.heading, 'cover.heading'),
      subtitle: text(cover.subtitle, 'cover.subtitle'),
      facts: strings(cover.facts, 'cover.facts')
    },
    journal: {
      heading: text(journal.heading, 'journal.heading'),
      hint: text(journal.hint, 'journal.hint')
    },
    intro: strings(input.intro, 'intro'),
    chapters,
    afterword,
    images,
    photoAnchors,
    route: { path: routePath }
  };
}
