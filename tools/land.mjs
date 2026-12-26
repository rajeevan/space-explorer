// Writes the outlines of the continents (Natural Earth, public domain) to src/land.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
const at = (p) => new URL(p, import.meta.url);
const topo = JSON.parse(readFileSync(at('../node_modules/world-atlas/land-110m.json')));
const rings = feature(topo, topo.objects.land).features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)).map((p) => p[0].flatMap(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]));
writeFileSync(at('../src/land.json'), JSON.stringify(rings));
console.log(rings.length, 'pieces of land');
