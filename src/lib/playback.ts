import type { PlaybackPolicy, VideoItem } from '../types';
import { mediaKey, type MediaEntry } from './localMedia';
import { parseVideoUrl } from './urlParser';

export const defaultPlayback: PlaybackPolicy = {
  strict: false, bilibili: true, youtube: false, missing: 'notice',
};

export function normalizePlayback(value?: PlaybackPolicy): PlaybackPolicy {
  if (!value) return defaultPlayback;
  return {
    strict: value.strict !== false,
    bilibili: value.bilibili === true,
    youtube: value.youtube === true,
    missing: value.missing === 'quiz' ? 'quiz' : 'notice',
  };
}

export function localEntry(video: VideoItem, entries: MediaEntry[]) {
  const key = mediaKey(video);
  return entries.find(entry => entry.target ? entry.target === key : entry.id === video.id);
}

export function sourceFor(video: VideoItem, policy: PlaybackPolicy, entries: MediaEntry[] = []) {
  if (localEntry(video, entries)) return 'local';
  if (video.provider === 'mp4') {
    const result = parseVideoUrl(video.videoId);
    return result.ok && result.value.provider === 'mp4' ? 'mp4' : null;
  }
  return !policy.strict && policy[video.provider] ? video.provider : null;
}

export type Interval = [number, number];

export function mergePlayed(previous: Interval[], played: TimeRanges, duration: number) {
  const intervals: Interval[] = [...previous];
  for (let i = 0; i < played.length; i++) intervals.push([played.start(i), played.end(i)]);
  const result: Interval[] = [];
  for (const [from, to] of intervals.sort((a, b) => a[0] - b[0])) {
    const end = Math.min(to, duration);
    if (end <= from) continue;
    const last = result.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], end);
    else result.push([from, end]);
  }
  return result;
}

export function clockText(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
}
