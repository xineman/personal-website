import type { Coordinates } from '../map/route-data.js';

// Douglas–Peucker over an index range: the endpoints are always kept, then the
// point with the largest error splits its range until every range is within
// tolerance. `measure` builds the error function for one range, so per-range
// setup (a chord, say) is computed once rather than per point.
export function douglasPeucker(length: number, tolerance: number, measure: (first: number, last: number) => (index: number) => number): number[] {
  if (length < 2) return length ? [0] : [];
  const keep = new Uint8Array(length);
  keep[0] = keep[length - 1] = 1;
  const ranges: [number, number][] = [[0, length - 1]];

  while (ranges.length) {
    const [first, last] = ranges.pop()!;
    const errorAt = measure(first, last);
    let maxError = tolerance;
    let split = first;

    for (let index = first + 1; index < last; index++) {
      const error = errorAt(index);
      if (error > maxError) {
        maxError = error;
        split = index;
      }
    }

    if (split !== first) {
      keep[split] = 1;
      ranges.push([first, split], [split, last]);
    }
  }

  const kept: number[] = [];
  for (let index = 0; index < length; index++) if (keep[index]) kept.push(index);
  return kept;
}

// Geographic simplification with a fixed tolerance of roughly six metres at the
// equator, which keeps the published route small without losing its shape.
export function simplify(points: Coordinates[]): number[] {
  return douglasPeucker(points.length, 0.000055 ** 2, (first, last) => {
    const [startLon, startLat] = points[first];
    const [endLon, endLat] = points[last];
    const lonScale = Math.cos((startLat + endLat) * Math.PI / 360);
    const dx = (endLon - startLon) * lonScale;
    const dy = endLat - startLat;
    const length = dx * dx + dy * dy;
    return (index) => {
      const [lon, lat] = points[index];
      const x = (lon - startLon) * lonScale;
      const y = lat - startLat;
      const fraction = length ? Math.max(0, Math.min(1, (x * dx + y * dy) / length)) : 0;
      return (x - dx * fraction) ** 2 + (y - dy * fraction) ** 2;
    };
  });
}

export function roundCoordinates([lon, lat]: Coordinates): Coordinates {
  return [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5];
}
