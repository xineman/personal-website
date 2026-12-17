import type { Coordinates } from '../map/route-data.js';

// Douglas–Peucker with a fixed tolerance of roughly six metres at the equator,
// which keeps the published route small without losing its shape.
export function simplify(points: Coordinates[]): number[] {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const ranges: [number, number][] = [[0, points.length - 1]];

  while (ranges.length) {
    const [first, last] = ranges.pop()!;
    const [startLon, startLat] = points[first];
    const [endLon, endLat] = points[last];
    const lonScale = Math.cos((startLat + endLat) * Math.PI / 360);
    const dx = (endLon - startLon) * lonScale;
    const dy = endLat - startLat;
    const length = dx * dx + dy * dy;
    let maxDistance = 0.000055 ** 2;
    let split = first;

    for (let index = first + 1; index < last; index++) {
      const [lon, lat] = points[index];
      const x = (lon - startLon) * lonScale;
      const y = lat - startLat;
      const fraction = length ? Math.max(0, Math.min(1, (x * dx + y * dy) / length)) : 0;
      const distance = (x - dx * fraction) ** 2 + (y - dy * fraction) ** 2;
      if (distance > maxDistance) {
        maxDistance = distance;
        split = index;
      }
    }

    if (split !== first) {
      keep[split] = 1;
      ranges.push([first, split], [split, last]);
    }
  }

  return points.flatMap((_, index) => keep[index] ? [index] : []);
}

export function roundCoordinates([lon, lat]: Coordinates): Coordinates {
  return [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5];
}
