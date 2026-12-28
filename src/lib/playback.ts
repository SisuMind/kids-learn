import type { PlaybackPolicy, VideoItem } from '../types';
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

export function sourceFor(video: VideoItem, policy: PlaybackPolicy) {
  if (video.provider === 'mp4') {
    const result = parseVideoUrl(video.videoId);
    return result.ok && result.value.provider === 'mp4' ? 'mp4' : null;
  }
  return !policy.strict && policy[video.provider] ? video.provider : null;
}
