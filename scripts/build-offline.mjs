import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Cache only the published app shell. Never collect videos, API requests or local backups.
const files = ['index.html', 'manifest.webmanifest', 'star.svg', 'star-192.png', 'star-512.png',
  ...(await readdir('dist/pals')).sort().map(name => 'pals/' + name),
  ...(await readdir('dist/assets')).sort().map(name => 'assets/' + name)];
const digest = createHash('sha256');
for (const file of files) digest.update(await readFile('dist/' + file));
const worker = await readFile('scripts/offline-worker.js', 'utf8');
const version = digest.update(worker).digest('hex').slice(0, 16);
await writeFile('dist/sw.js', `const version = '${version}';\nconst files = ${JSON.stringify(files)};\n` + worker);
