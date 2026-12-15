import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const manifest = JSON.parse(readFileSync('model/manifest.json', 'utf8'));
const sha256 = data => createHash('sha256').update(data).digest('hex');
const parts = manifest.parts.map(part => {
  const content = readFileSync('model/' + part.name);
  if (content.length !== part.bytes || sha256(content) !== part.sha256) throw Error('Invalid model part: ' + part.name);
  return content;
});
const compressed = Buffer.concat(parts);
if (compressed.length !== manifest.compressed.bytes || sha256(compressed) !== manifest.compressed.sha256) throw Error('Invalid compressed model');
const model = gunzipSync(compressed);
if (model.length !== manifest.original.bytes || sha256(model) !== manifest.original.sha256) throw Error('Model verification failed');
mkdirSync('_site', { recursive: true });
const index = readFileSync('index.html', 'utf8');
const sizeTag = /(<meta name="cdu-model-bytes" content=")\d+("\s*\/?>)/;
if (!sizeTag.test(index)) throw Error('Missing model size metadata');
writeFileSync('_site/index.html', index.replace(sizeTag, (_, before, after) => before + model.length + after));
for (const file of ['style.css', 'viewer.js']) copyFileSync(file, '_site/' + file);
writeFileSync('_site/overview.glb', model);
console.log('Built _site with verified original model, ' + model.length + ' bytes');
