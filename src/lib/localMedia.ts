import type { Catalog, VideoItem } from '../types';

// File bytes and the searchable index are committed together. Listing reads no blobs.
export interface MediaEntry {
  id: string;
  name: string;
  size: number;
  target?: string;
  category: string;
  revision: string;
}

export function mediaKey(video: VideoItem) {
  return JSON.stringify([video.id, video.provider, video.videoId, video.bilibiliPage ?? 1]);
}

export function withMedia(base: Catalog, entries: MediaEntry[]): Catalog {
  if (!entries.length) return base;
  const videos = [...base.videos];
  for (const file of entries) {
    if (!file.target) videos.push({
      id: file.id, provider: 'mp4', videoId: file.id, title: file.name.replace(/\.[^.]+$/, ''),
      categoryId: file.category, collectionIds: [], visibility: 'private', quiz: [],
    });
  }
  return { ...base, videos };
}

export function matchFiles(files: File[], targets: VideoItem[], start: number) {
  return [...files].sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(
    b.webkitRelativePath || b.name, 'zh', { numeric: true })).map((file, i) => ({
      file, video: targets[start + i],
    }));
}

function openLibrary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('kids-learn:local-video', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('index', { keyPath: 'id' });
      req.result.createObjectStore('files');
    };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}

async function transaction<T>(mode: IDBTransactionMode,
  run: (index: IDBObjectStore, files: IDBObjectStore) => IDBRequest<T>) {
  const db = await openLibrary();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['index', 'files'], mode);
      tx.onabort = () => reject(tx.error);
      try {
        const req = run(tx.objectStore('index'), tx.objectStore('files'));
        tx.oncomplete = () => resolve(req.result);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}

export const listMedia = (): Promise<MediaEntry[]> =>
  transaction('readonly', index => index.getAll());

export const readMedia = (id: string): Promise<File | undefined> =>
  transaction('readonly', (_, files) => files.get(id));

export function saveMedia(batch: ReturnType<typeof matchFiles>, category: string): Promise<MediaEntry[]> {
  return transaction('readwrite', (index, files) => {
    for (const { file, video } of batch) {
      const revision = crypto.randomUUID();
      const target = video && mediaKey(video);
      const id = target ?? 'local-' + revision;
      const row: MediaEntry = { id, target, revision, category, name: file.name, size: file.size };
      files.put(file, id);
      index.put(row);
    }
    return index.getAll();
  });
}

export function removeMedia(ids: string[]): Promise<MediaEntry[]> {
  return transaction('readwrite', (index, files) => {
    for (const id of ids) {
      index.delete(id);
      files.delete(id);
    }
    return index.getAll();
  });
}

export function clearMedia() {
  return transaction('readwrite', (index, files) => {
    files.clear();
    return index.clear();
  });
}
