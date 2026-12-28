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
