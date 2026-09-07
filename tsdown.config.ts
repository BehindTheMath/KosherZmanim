import { defineConfig } from 'tsdown';

export default defineConfig([
  // Unbundled ESM: preserves the source module tree under dist/esm/, so a
  // consumer's bundler tree-shakes at file granularity. Same external deps.
  {
    entry: { 'kosher-zmanim': 'src/kosher-zmanim.ts' },
    format: ['es'],
    platform: 'neutral',
    unbundle: true,
    // outDir: 'dist/esm',
    tsconfig: 'src/tsconfig.json',
    dts: true,
    sourcemap: true,
    target: 'es2022',
  },
  // Self-contained bundle for a classic browser `<script>` tag (`KosherZmanim`
  // global). luxon & big.js are bundled in, matching the old webpack output.
  {
    entry: { 'kosher-zmanim.iife.min': 'src/kosher-zmanim.ts' },
    format: ['iife'],
    globalName: 'KosherZmanim',
    platform: 'browser',
    deps: { alwaysBundle: ['luxon', 'big.js'] },
    minify: true,
    sourcemap: true,
    target: 'es2017',
    // Emit `kosher-zmanim.iife.min.js` instead of tsdown's default `.min.umd.js`.
    outputOptions: { entryFileNames: '[name].js' },
  },
]);
