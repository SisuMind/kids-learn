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
