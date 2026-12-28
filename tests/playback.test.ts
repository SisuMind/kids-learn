import { mergePlayed } from '../src/lib/playback';
import { mediaKey, matchFiles, withMedia } from '../src/lib/localMedia';
import { expect, it } from 'vitest';
import { defaultCatalog } from '../src/data/defaultCatalog';
import { chooseDailyTasks, createInitialState } from '../src/lib/engine';
import { defaultPlayback, sourceFor } from '../src/lib/playback';
import { parseBackup, serializeBackup } from '../src/lib/storage';

const yt = defaultCatalog.videos[0]!;
const bili = defaultCatalog.videos.find(v => v.provider === 'bilibili')!;
const strict = { ...defaultPlayback, youtube: true, strict: true };
it('requires parent opt-in for YouTube and gives strict mode precedence over both flags', () => {
  expect(sourceFor(yt, defaultPlayback)).toBeNull();
  expect(sourceFor(bili, defaultPlayback)).toBe('bilibili');
  expect(sourceFor(yt, strict)).toBeNull();
  expect(sourceFor(bili, strict)).toBeNull();
  expect(sourceFor({ ...yt, provider:'mp4', videoId:'media/story.mp4' }, strict)).toBe('mp4');
  expect(sourceFor({ ...yt, provider:'mp4', videoId:'https://example.org/a.mp4' }, strict)).toBeNull();
  const state = createInitialState();
  state.playback = strict;
  expect(parseBackup(serializeBackup(state))?.playback).toEqual(strict);
  expect(chooseDailyTasks(state.profiles[0]!, defaultCatalog, '2026-12-28',
    video => !!sourceFor(video, strict)).watch).toEqual([]);
});

it('matches files in natural order and keeps replacements independent of catalog exports', () => {
  const batch = matchFiles([new File([], '10.mp4'), new File([], '2.mp4')], [yt, bili], 1);
  expect(batch[0]?.file.name).toBe('2.mp4');
  expect(batch[0]?.video).toBe(bili);
  expect(batch[1]?.video).toBeUndefined();
  const file = { id: 'local-one', category: 'english', name: 'story.mp4', size: 15, revision: '1' };
  const replacement = { ...file, target: mediaKey(yt) };
  expect(sourceFor(yt, strict, [replacement])).toBe('local');
  expect(sourceFor({ ...yt, videoId: 'different' }, strict, [replacement])).toBeNull();
  const merged = withMedia(defaultCatalog, [file, replacement]);
  expect(merged.videos).toHaveLength(defaultCatalog.videos.length + 1);
  expect(merged.videos.at(-1)?.visibility).toBe('private');
});

it('counts watched ranges only once and excludes seek gaps', () => {
  const played = { length: 2, start: (i: number) => i ? 90 : 5, end: (i: number) => i ? 101 : 20 };
  const previous: [number, number][] = [[0, 12]];
  const merged = mergePlayed(previous, played, 100);
  expect(merged).toEqual([[0,20],[90,100]]);
  expect(mergePlayed(merged, played, 100)).toEqual(merged);
  expect(previous).toEqual([[0,12]]);
});

it('keeps resume markers per child and rejects invalid playback ranges', () => {
  const state = createInitialState();
  const child = state.profiles[0]!;
  child.playbackPoints = { lesson: { source: 'file-1', position: 9.8, ranges: [[1, 9.8]] } };
  expect(parseBackup(serializeBackup(state))?.profiles[0]?.playbackPoints).toEqual(child.playbackPoints);
  child.playbackPoints.lesson!.ranges = [[10, 1]];
  expect(parseBackup(serializeBackup(state))).toBeNull();
});
