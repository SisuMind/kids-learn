import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('keeps app illustrations in WebP or SVG format', () => {
  const installIcons = new Set(['public/star-192.png', 'public/star-512.png']);
  const unsupported = ['src', 'public'].flatMap(root =>
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile() && /\.(?:jpe?g|jfif|png|apng|gif|bmp|avif|tiff?|heic|ico)$/i.test(entry.name))
      .map(entry => join(entry.parentPath, entry.name).replaceAll('\\', '/'))
      .filter(path => !installIcons.has(path))
  );
  expect(unsupported).toEqual([]);
});
