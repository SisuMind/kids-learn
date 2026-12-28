import { useLayoutEffect, useRef, useState } from 'react';
import { clockText, mergePlayed } from '../lib/playback';
import { useApp } from '../state/AppContext';
import type { VideoItem } from '../types';

interface Props {
  video: VideoItem;
  source: string;
  restart: boolean;
  onProgress: (duration: number, covered: number) => void;
  onPlaying: (playing: boolean) => void;
  onEnd: () => void;
  onError: () => void;
}

export function NativeVideo({ video, source, restart, onProgress, onPlaying, onEnd, onError }: Props) {
  const { profile, recordPlayback } = useApp();
  const ref = useRef<HTMLVideoElement>(null);
  const saved = useRef(profile.playbackPoints?.[video.id]).current;
  const initial = saved?.source === source ? saved : undefined;
  const start = restart ? 0 : initial?.position ?? 0;
  const [showResume, setShowResume] = useState(start > 0);
  const latest = useRef({ onProgress, recordPlayback });
  latest.current = { onProgress, recordPlayback };

  useLayoutEffect(() => {
    const player = ref.current!;
    const previous = initial?.ranges ?? [];
    let last = '';
    let finished = false;
    function sample(save: boolean) {
      if (!Number.isFinite(player.duration) || player.duration <= 0 || player.error) return;
      const ranges = mergePlayed(previous, player.played, player.duration);
      if (!save) {
        latest.current.onProgress(player.duration, ranges.reduce((sum, [a, b]) => sum + b - a, 0));
        return;
      }
      const point = { source, position: finished || player.ended ? 0 : player.currentTime, ranges };
      const key = JSON.stringify(point);
      if (last === key) return;
      last = key;
      latest.current.recordPlayback(profile.id, video.id, point);
    }
    function metadata() {
      if (start > 0 && start < player.duration) player.currentTime = start;
      sample(false);
    }
    function update() { sample(false); }
    function flush() { sample(true); }
    function finish() { finished = true; update(); flush(); }
    function hide() {
      if (document.hidden) { player.pause(); flush(); }
    }
    player.addEventListener('loadedmetadata', metadata);
    player.addEventListener('timeupdate', update);
    player.addEventListener('ended', finish);
    player.addEventListener('pause', flush);
    player.addEventListener('seeked', flush);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', flush);
    const timer = window.setInterval(flush, 5000);
    return () => {
      flush();
      window.clearInterval(timer);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hide);
      player.removeEventListener('loadedmetadata', metadata);
      player.removeEventListener('timeupdate', update);
      player.removeEventListener('ended', finish);
      player.removeEventListener('pause', flush);
      player.removeEventListener('seeked', flush);
    };
  }, [source, profile.id, video.id, initial, start]);

  return <>
    <video ref={ref} controls playsInline preload="metadata" src={video.videoId} title={video.title}
      onPlaying={() => { setShowResume(false); onPlaying(true); }} onWaiting={() => onPlaying(false)}
      onPause={() => onPlaying(false)} onEnded={onEnd} onError={onError} />
    {showResume && <span className="resume-note">从 {clockText(start)} 继续</span>}
  </>;
}
