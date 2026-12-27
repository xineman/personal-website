import type { RouteData } from '../map/route-data.js';
import type { RouteElevationData } from '../map/ride-data.js';
import { parseGpx, type GpxPoint } from './gpx.js';
import { sha256Hex } from './hash.js';
import { roundCoordinates, simplify } from './simplify.js';
import { buildElevationProfile, buildTelemetry } from './telemetry.js';

export type RouteKind = 'ride' | 'official';

export interface RouteDaySource {
  day: number;
  chapter: string;
  file: string;
  kind?: RouteKind;
}

export interface RouteGapSource {
  afterDay: number;
  kind: 'ferry';
}

export interface RouteSource {
  days: RouteDaySource[];
  gaps?: RouteGapSource[];
}

export interface RouteArtifacts {
  /** Object path of the route GeoJSON inside the story, e.g. `route/<build>/route.geojson`. */
  path: string;
  objects: Record<string, string>;
}

interface ParsedDay extends RouteDaySource {
  kind: RouteKind;
  segments: GpxPoint[][];
}

// Turns GPX recordings into the two shapes the map reads: simplified geometry
// and the ride readings that sit alongside it. Everything here runs before a
// version is published, so readers only ever fetch finished objects.
export async function buildRoute(source: RouteSource, readFile: (file: string) => Promise<string>): Promise<RouteArtifacts> {
  if (!source.days.length) throw new Error('A route needs at least one day');

  // Read and parse in parallel; Promise.all keeps source order, which the
  // distance accumulation below depends on.
  const days: ParsedDay[] = await Promise.all(source.days.map(async (entry) => {
    const segments = parseGpx(await readFile(entry.file)).filter((points) => points.length >= 2);
    if (!segments.length) throw new Error(`No track points in ${entry.file}`);
    return { ...entry, kind: entry.kind ?? 'ride', segments };
  }));

  const files: Record<string, string> = {};
  const profiles: RouteElevationData = {};
  const features: RouteData['features'] = [];
  let currentDay = Number.NaN;
  let distance = 0;
  let segment = 0;

  for (const day of days) {
    // Distances continue across the files of one day so a split recording still
    // reads as a single ride.
    if (day.day !== currentDay) {
      currentDay = day.day;
      distance = 0;
      segment = 0;
    }
    for (const points of day.segments) {
      segment++;
      const coordinates = points.map((point) => point.coordinates);
      const kept = simplify(coordinates);
      const data = buildTelemetry(points, kept, distance);
      distance = data.vertices[data.vertices.length - 1];
      const payload = JSON.stringify(data);
      // Named after the day rather than the GPX file, whose name may hold
      // characters the object key cannot.
      const telemetry = `day-${day.day}-${segment}-${await sha256Hex(payload)}`;
      files[`telemetry/${telemetry}.json`] = payload;
      profiles[telemetry] = { vertices: data.vertices, elevation: buildElevationProfile(data.samples) };
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: kept.map((index) => roundCoordinates(coordinates[index])) },
        properties: { chapterId: day.chapter, kind: day.kind, day: day.day, telemetry }
      });
    }
  }

  const elevationPayload = JSON.stringify(profiles);
  const elevation = `elevation-${await sha256Hex(elevationPayload)}`;
  files[`telemetry/${elevation}.json`] = elevationPayload;

  // A gap joins the last point of one day to the first point of the next, which
  // is how a ferry crossing is drawn without inventing a track for it.
  for (const gap of source.gaps ?? []) {
    const departure = days.filter((day) => day.day === gap.afterDay).at(-1)?.segments.at(-1)?.at(-1)?.coordinates;
    const arrival = days.filter((day) => day.day > gap.afterDay).sort((a, b) => a.day - b.day)[0]
      ?.segments[0]?.[0]?.coordinates;
    if (!departure || !arrival) throw new Error(`Missing track for the ${gap.kind} after day ${gap.afterDay}`);
    features.push({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: [departure, arrival].map(roundCoordinates) },
      properties: { chapterId: null, kind: gap.kind }
    });
  }

  const route: RouteData = { type: 'FeatureCollection', features, elevationProfile: elevation };
  files['route.geojson'] = JSON.stringify(route);

  const build = await sha256Hex(Object.keys(files).sort().map((key) => `${key}\n${files[key]}`).join('\n'));
  const objects: Record<string, string> = {};
  for (const [key, content] of Object.entries(files)) objects[`route/${build}/${key}`] = content;
  return { path: `route/${build}/route.geojson`, objects };
}
