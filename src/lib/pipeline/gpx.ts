import { SaxesParser } from 'saxes';
import type { Coordinates } from '../map/route-data.js';

export interface GpxPoint {
  coordinates: Coordinates;
  elevation: number | null;
  timestamp: number | null;
  heartRate: number | null;
}

// GPX files from a watch, a phone or an export hold recorded tracks, while
// planned routes use `rte`/`rtept`. Both arrive as one segment list.
export function parseGpx(xml: string): GpxPoint[][] {
  const segments: GpxPoint[][] = [];
  let points: GpxPoint[] = [];
  let point: GpxPoint | undefined;
  let field: string | undefined;
  let value = '';
  const parser = new SaxesParser();

  parser.on('opentag', ({ name, attributes }) => {
    const tag = name.split(':').at(-1);
    if (tag === 'trkseg' || tag === 'rte') points = [];
    if (tag === 'trkpt' || tag === 'rtept') {
      point = undefined;
      const lon = Number(attributes.lon);
      const lat = Number(attributes.lat);
      if (Number.isFinite(lon) && Number.isFinite(lat)) {
        point = { coordinates: [lon, lat], elevation: null, timestamp: null, heartRate: null };
      }
    }
    if (point && (tag === 'ele' || tag === 'time' || tag === 'hr')) {
      field = tag;
      value = '';
    }
  });
  parser.on('text', (chunk) => { if (field) value += chunk; });

  parser.on('closetag', ({ name }) => {
    const tag = name.split(':').at(-1);
    if (point && field && tag === field) {
      const parsed = tag === 'time' ? Date.parse(value) / 1000 : Number.parseFloat(value);
      if (Number.isFinite(parsed)) {
        if (tag === 'ele') point.elevation = parsed;
        if (tag === 'time') point.timestamp = parsed;
        if (tag === 'hr') point.heartRate = parsed;
      }
      field = undefined;
    }
    if (tag === 'trkpt' || tag === 'rtept') {
      if (point) points.push(point);
      point = undefined;
    }
    if ((tag === 'trkseg' || tag === 'rte') && points.length >= 2) segments.push(points);
  });

  parser.write(xml).close();
  return segments;
}
