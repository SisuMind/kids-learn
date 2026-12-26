import { useEffect, useRef, useState } from 'react';
import type { VideoItem } from '../types';
import { Icon } from './Icons';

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

const MIN_DWELL = 15;

interface YTPlayer {
  destroy: () => void;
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
  return apiPromise;
}

export function VideoPlayer({ video, watched, hasQuiz, quizDone, nextEpisode, onBack, onWatched, onQuiz, onNext }: VideoPlayerProps) {
  const [seconds, setSeconds] = useState(0);
  const [ended, setEnded] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setSeconds(0);
    setEnded(false);
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [video.id]);

  // Kid-safe playback: plain nocookie iframe first (works even if the YouTube
  // script is blocked), then attach the IFrame API to that same iframe so we can
  // take over the screen when the episode ends and hide the YouTube end screen.
  useEffect(() => {
    if (video.provider !== 'youtube' || !iframeRef.current) return;
    let player: YTPlayer | undefined;
    let cancelled = false;
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !iframeRef.current) return;
        player = new YT.Player(iframeRef.current, {
          events: {
            onStateChange: (event: { data: number }) => {
              if (event.data === YT.PlayerState.ENDED) {
                player?.pauseVideo?.();
                setEnded(true);
              }
            },
          },
        });
      })
      .catch(() => {
        // Script blocked: the plain iframe still plays, we only lose the
        // automatic end-of-episode takeover.
      });
    return () => {
      cancelled = true;
      player?.destroy();
    };
  }, [video.id, video.videoId, video.provider]);

  const isYouTube = video.provider === 'youtube';
  const embedSrc = isYouTube
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.videoId)}?rel=0&playsinline=1&cc_load_policy=1&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`
    : `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(video.videoId)}&page=1&danmaku=0&high_quality=1`;
  const canConfirm = watched || ended || seconds >= MIN_DWELL;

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
          {video.provider === 'mp4' ? (
            <video controls playsInline src={video.videoId} title={video.title} />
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
          {ended && (
            <div className="player-takeover">
              <Icon name="checkCircle" size={34} />
              <b>这一集看完啦！</b>
              <span className="muted">继续下一集，或者先领星星</span>
            </div>
          )}
        </div>

        <div className="complete-card">
          {watched ? (
            <>
              <div className="complete-head"><Icon name="checkCircle" size={24} /> 今天已经看过啦</div>
              {hasQuiz && !quizDone && (
                <button type="button" className="btn primary big" onClick={onQuiz}>
                  <Icon name="star" /> 去做小测，再拿星星
                </button>
              )}
              {hasQuiz && quizDone && <p className="muted">小测也完成啦，去喂喂宠物吧！</p>}
              {nextEpisode && (
                <button type="button" className="btn primary big" onClick={onNext}>
                  <Icon name="play" /> 下一集：{nextEpisode.title}
                </button>
              )}
              <button type="button" className="btn ghost" onClick={onBack}>回到今日任务</button>
            </>
          ) : (
            <>
              <p className="complete-head">看完之后，点一下「我看完了」领取 1 颗星</p>
              <p className="muted small">看完会自动提示下一集；同一视频每天只计一次星星</p>
              <button type="button" className="btn primary big" disabled={!canConfirm} onClick={onWatched}>
                <Icon name="check" /> {canConfirm ? '我看完了 · 领 1 星' : `再看一会儿（${MIN_DWELL - seconds} 秒）`}
              </button>
            </>
          )}
        </div>

        <p className="muted small">
          如果这一集没有画面，说明原平台不允许嵌入播放。请告诉家长换一集，不用点开别的网站。
        </p>
      </div>
    </section>
  );
}
