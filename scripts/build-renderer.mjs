import { build } from 'esbuild';
await build({
  entryPoints: ['src/renderer/app.js'],
  bundle: true, format: 'iife', platform: 'browser', target: 'chrome130',
  outfile: 'out/renderer.js', sourcemap: true, minify: true, logLevel: 'info',
});
