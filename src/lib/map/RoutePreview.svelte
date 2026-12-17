<script lang="ts">
  import type { Coordinates, RouteData } from './route-data.js';

  interface Props {
    data: RouteData;
    label: string;
  }

  let { data, label }: Props = $props();

  // Fits the route into a plain viewBox so the page still shows the shape of the
  // journey when the browser cannot render a vector map.
  const width = 1000;
  const height = 640;
  const padding = 32;

  const paths = $derived.by(() => {
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const feature of data.features) {
      for (const [lon, lat] of feature.geometry.coordinates) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
    if (!Number.isFinite(minLon)) return [];

    const lonScale = Math.cos((minLat + maxLat) * Math.PI / 360);
    const spanX = Math.max(1e-6, (maxLon - minLon) * lonScale);
    const spanY = Math.max(1e-6, maxLat - minLat);
    const scale = Math.min((width - padding * 2) / spanX, (height - padding * 2) / spanY);
    const left = (width - spanX * scale) / 2;
    const top = (height - spanY * scale) / 2;
    const point = ([lon, lat]: Coordinates) =>
      `${(left + (lon - minLon) * lonScale * scale).toFixed(1)} ${(top + (maxLat - lat) * scale).toFixed(1)}`;

    return (['ride', 'official', 'ferry'] as const)
      .map((kind) => ({
        kind,
        d: data.features
          .filter((feature) => feature.properties.kind === kind)
          .map(({ geometry }) => geometry.coordinates
            .map((coordinate, index) => `${index ? 'L' : 'M'}${point(coordinate)}`)
            .join(' '))
          .join(' ')
      }))
      .filter(({ d }) => d);
  });
</script>

<svg class="route-preview" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={label}>
  <rect width={width} height={height} fill="var(--color-map-water)" />
  {#each paths as { kind, d } (kind)}
    <path class={kind} {d} />
  {/each}
</svg>

<style>
  .route-preview { display: block; width: 100%; height: 100%; }
  path {
    fill: none;
    stroke: #75627b;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  path.official { stroke-width: 2.2; stroke-dasharray: 8 6; }
  path.ferry { stroke-width: 2.2; stroke-dasharray: 2 7; }
</style>
