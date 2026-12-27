import { earthRadius, greatCircleAngle } from '../map/route-data.js';
import { isRecordingGap, type ElevationPoint, type RideData, type RideSample } from '../map/ride-data.js';
import type { GpxPoint } from './gpx.js';
import { douglasPeucker } from './simplify.js';

const maxInterval = 4;
const maxSpeed = 95;
const speedSmoothingRadius = 15; // seconds on either side of a reading

export function buildTelemetry(points: GpxPoint[], kept: number[], offset: number): RideData {
  let distance = offset;
  const distances = [distance];
  const steps: (number | null)[] = [];
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    const meters = earthRadius * greatCircleAngle(a.coordinates, b.coordinates);
    const seconds = a.timestamp === null || b.timestamp === null ? 0 : b.timestamp - a.timestamp;
    distance += meters;
    distances.push(distance);
    const speed = seconds > 0 ? meters / seconds * 3.6 : Infinity;
    steps.push(seconds <= maxInterval && speed <= maxSpeed ? speed : null);
  }

  function estimateSpeed(index: number) {
    // Stay on one side of a pause or rejected GPS jump and require several nearby measurements.
    if (steps[index - 1] === null || steps[index] === null) return null;
    const window: number[] = [];
    for (let i = index - 1; i >= Math.max(0, index - 4) && steps[i] !== null; i--) window.push(steps[i]!);
    for (let i = index; i < Math.min(steps.length, index + 5) && steps[i] !== null; i++) window.push(steps[i]!);
    if (window.length < 4) return null;
    window.sort((a, b) => a - b);
    return window[Math.floor(window.length / 2)];
  }

  const speeds = points.map((_, index) => estimateSpeed(index));

  function smoothSpeed(index: number) {
    const speed = speeds[index];
    const timestamp = points[index].timestamp;
    if (speed === null || timestamp === null) return null;
    let total = speed;
    let weight = 1;
    // Taper the influence of nearby estimates without crossing a recording gap.
    for (const direction of [-1, 1]) {
      for (let i = index + direction; i >= 0 && i < speeds.length; i += direction) {
        const nearbySpeed = speeds[i];
        const nearbyTime = points[i].timestamp;
        if (nearbySpeed === null || nearbyTime === null) break;
        const influence = 1 - Math.abs(nearbyTime - timestamp) / speedSmoothingRadius;
        if (influence <= 0) break;
        total += nearbySpeed * influence;
        weight += influence;
      }
    }
    return Math.round(total / weight * 10) / 10;
  }

  const samples: RideSample[] = [];
  let previous: RideSample | undefined;
  for (let index = 0; index < points.length; index++) {
    const { elevation, timestamp, heartRate } = points[index];
    const current: RideSample = [Math.round(distances[index]), elevation, timestamp, smoothSpeed(index), heartRate];
    const last = samples.at(-1);
    const availabilityChanged = previous && (previous[3] === null) !== (current[3] === null);
    if (!last || index === points.length - 1 || availabilityChanged || current[0] - last[0] >= 20 ||
      (timestamp !== null && last[2] !== null && timestamp - last[2] >= 12)) {
      if (availabilityChanged && previous !== last) samples.push(previous!);
      samples.push(current);
    }
    previous = current;
  }

  return { vertices: kept.map((index) => Math.round(distances[index])), samples };
}

export function buildElevationProfile(samples: RideSample[]): ElevationPoint[] {
  const profile: ElevationPoint[] = [];
  let points: [number, number][] = [];

  function appendSection() {
    if (!points.length) return;
    const section = points;
    points = [];
    for (const kept of douglasPeucker(section.length, 1, (first, last) => {
      const [start, low] = section[first];
      const [end, high] = section[last];
      return (index) => {
        const [distance, elevation] = section[index];
        const expected = end === start ? low : low + (high - low) * (distance - start) / (end - start);
        return Math.abs(elevation - expected);
      };
    })) {
      profile.push(section[kept]);
    }
  }

  for (const [index, sample] of samples.entries()) {
    const [meters, elevation] = sample;
    const previous = samples[index - 1];
    if (previous && isRecordingGap(previous, sample)) {
      appendSection();
      profile.push([Math.round((previous[0] + meters) / 2), null]);
    }
    if (elevation === null) {
      appendSection();
      profile.push([meters, null]);
    } else {
      points.push([meters, elevation]);
    }
  }
  appendSection();
  return profile;
}
