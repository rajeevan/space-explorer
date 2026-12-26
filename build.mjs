// Bundles the game into one self-contained page: dist/index.html.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const r = await build({
  entryPoints: [at('src/main.js')], bundle: true, minify: true, write: false, outdir: 'out', format: 'iife',
  target: ['chrome90', 'safari15'], loader: { '.woff2': 'dataurl' },
});
const pick = (ext) => r.outputFiles.find((f) => f.path.endsWith(ext)).text;
const html = readFileSync(at('src/index.html'), 'utf8')
  .replace('/*CSS*/', () => pick('.css')).replace('/*JS*/', () => pick('.js').replaceAll('</script', '<\\/script'));
mkdirSync(at('dist'), { recursive: true });
writeFileSync(at('dist/index.html'), html);
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`);
