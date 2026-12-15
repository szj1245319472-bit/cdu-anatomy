import { build } from 'esbuild';
await build({
  entryPoints: ['viewer.mjs'], outfile: 'viewer.js',
  bundle: true, format: 'esm', minify: true, legalComments: 'inline'
});
console.log('Built viewer.js');
