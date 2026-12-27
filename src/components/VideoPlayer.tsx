import { useEffect, useRef, useState } from 'react';
import type { VideoItem } from '../types';
import { Icon } from './Icons';
import { watchThreshold } from '../lib/engine';
import { useApp } from '../state/AppContext';

interface VideoPlayerProps {
  video: VideoItem;
  watched: boolean;
  hasQuiz: boolean;
  quizDone: boolean;
  nextEpisode?: VideoItem;
  onBack: () => void;
  onWatched: () => void;
  onQuiz: () => void;
  onNext: () => void;
}

interface YTPlayer {
  destroy: () => void;
  getDuration?: () => number;
  pauseVideo?: () => void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, options: Record<string, unknown>) => YTPlayer;
  PlayerState: { ENDED: number };
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('yt api timeout')), 8000);
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('yt api missing'));
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.onerror = () => {
      window.clearTimeout(timeout);
      reject(new Error('yt api blocked'));
    };
    document.head.appendChild(tag);
  });
  apiPromise.catch(() => { apiPromise = null; });
  return apiPromise;
}

export function VideoPlayer({ video, watched, hasQuiz, quizDone, nextEpisode, onBack, onWatched, onQuiz, onNext }: VideoPlayerProps) {
  const [seconds, setSeconds] = useState(0);
  const [ended, setEnded] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const { profile, date, recordTime } = useApp();
  const capped = (profile.days[date]?.starsEarned ?? 0) >= profile.settings.dailyStarCap;
  const [duration, setDuration] = useState(video.durationSec);
  const [playing, setPlaying] = useState(false);
  const [fallback, setFallback] = useState(video.provider === 'bilibili');
  const [visible, setVisible] = useState(!document.hidden);
  const limit = (profile.settings.dailyMinutes ?? 0) * 60;
  const left = limit - (profile.days[date]?.playerSeconds ?? 0);
  const expired = limit > 0 && left <= 0;
  const threshold = watchThreshold(fallback ? undefined : duration);
  const counting = visible && !expired && !ended && !watched && (playing || fallback) && seconds < threshold;

  useEffect(() => {
    function change() { setVisible(!document.hidden); }
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);

  useEffect(() => {
    if (!counting) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [counting]);

  // Checkpoint in batches and charge the original child when leaving the player.
  const saveTime = useRef(recordTime);
  saveTime.current = recordTime;
  useEffect(() => {
    if (!limit || expired || ended || !visible) return;
    let start = performance.now();
    function flush() {
      const elapsed = Math.floor((performance.now() - start) / 1000);
      if (!elapsed) return;
      start += elapsed * 1000;
      saveTime.current(profile.id, date, elapsed);
    }
    const timer = window.setInterval(flush, Math.min(5, left) * 1000);
    return () => {
      window.clearInterval(timer);
      flush();
    };
  }, [profile.id, date, limit, left, expired, ended, visible]);

  // Kid-safe playback: plain nocookie iframe first (works even if the YouTube
  // script is blocked), then attach the IFrame API to that same iframe so we can
  // take over the screen when the episode ends and hide the YouTube end screen.
  useEffect(() => {
    if (expired || video.provider !== 'youtube' || !iframeRef.current) return;
    let player: YTPlayer | undefined;
    let cancelled = false;
    const grace = window.setTimeout(() => setFallback(true), 10000);
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !iframeRef.current) return;
        player = new YT.Player(iframeRef.current, {
          events: {
            onReady: () => {
              window.clearTimeout(grace);
              if (!cancelled) setFallback(false);
            },
            onStateChange: (event: { data: number }) => {
              if (cancelled) return;
              if (event.data === 1) {
                window.clearTimeout(grace);
                setFallback(false);
                const length = player?.getDuration?.();
                if (length) setDuration(length);
              }
              setPlaying(event.data === 1);
              if (event.data === YT.PlayerState.ENDED) {
                player?.pauseVideo?.();
                setEnded(true);
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setFallback(true);
        // Script blocked: the plain iframe still plays, we only lose the
        // automatic end-of-episode takeover.
      });
    return () => {
      window.clearTimeout(grace);
      cancelled = true;
      player?.destroy();
    };
  }, [video.id, video.videoId, video.provider, expired]);

  const isYouTube = video.provider === 'youtube';
  const embedSrc = isYouTube
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.videoId)}?rel=0&playsinline=1&cc_load_policy=1&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`
    : `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(video.videoId)}&page=1&danmaku=0&high_quality=1`;
  const canConfirm = watched || ended || seconds >= threshold;

  return (
    <section className="focus-view" aria-label="视频播放" onContextMenu={(e) => e.preventDefault()}>
      <div className="focus-bar">
        <button type="button" className="btn ghost" onClick={onBack}>
          <Icon name="back" /> 返回
        </button>
        <span className="focus-title">{video.title}</span>
        {video.episode && <span className="pill soft">第 {video.episode} 集</span>}
      </div>

      <div className="player-shell">
        <div className="player-frame">
          {expired ? <div className="player-takeover"><b>今天的观看时间用完啦</b><span>休息一下，明天再来吧！</span></div> : video.provider === 'mp4' ? (
            <video controls playsInline onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
              onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onWaiting={() => setPlaying(false)} onEnded={() => setEnded(true)} src={video.videoId} title={video.title} />
          ) : (
            <iframe
              key={video.id}
              ref={iframeRef}
              src={embedSrc}
              title={video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              referrerPolicy={isYouTube ? 'strict-origin-when-cross-origin' : 'no-referrer'}
              allowFullScreen
            />
          )}
          {ended && !expired && (
            <div className="player-takeover">
              <Icon name="checkCircle" size={34} />
              <b>这一集看完啦！</b>
              <span className="muted">继续下一集，或者先领星星</span>
            </div>
          )}
        </div>

        <div className="complete-card">
          {limit > 0 && <span className="pill">今日播放器剩余约 {Math.max(0, Math.ceil(left / 60))} 分钟</span>}
          {fallback && !expired && !watched && <p className="muted small">无法读取播放进度，请看完后自己确认。</p>}
          {watched ? (
            <>
              <div className="complete-head"><Icon name="checkCircle" size={24} /> 今天已经看过啦</div>
              {hasQuiz && !quizDone && (
                <button type="button" className="btn primary big" onClick={onQuiz}>
                  <Icon name="star" /> 去做主题小测
                </button>
              )}
              {hasQuiz && quizDone && <p className="muted">小测也完成啦，去看看伙伴吧！</p>}
              {nextEpisode && !expired && (
                <button type="button" className="btn primary big" onClick={onNext}>
                  <Icon name="play" /> 下一集：{nextEpisode.title}
                </button>
              )}
              <button type="button" className="btn ghost" onClick={onBack}>返回课程</button>
            </>
          ) : expired && !canConfirm ? (
            <button className="btn outline" onClick={onBack}>返回</button>
          ) : (
            <>
              <p className="complete-head">{capped ? '今天的星星已领满，仍可记录进度' : '看完之后，点一下「我看完了」领取 1 颗星'}</p>
              <p className="muted small">看完会自动提示下一集；同一视频每天只计一次星星</p>
              <button type="button" className="btn primary big" disabled={!canConfirm} onClick={onWatched}>
                <Icon name="check" /> {canConfirm ? (capped ? '我看完了' : '我看完了 · 领 1 星') : !playing && !fallback ? '请先播放视频' : `再看一会儿（${threshold - seconds} 秒）`}
              </button>
            </>
          )}
        </div>

        <p className="muted small">
          没有画面时，请家长检查网络或视频是否允许播放。
        </p>
      </div>
    </section>
  );
}
