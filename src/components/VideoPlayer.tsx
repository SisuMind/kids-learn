import { NativeVideo } from './NativeVideo';
import { clockText } from '../lib/playback';
import { readMedia } from '../lib/localMedia';
import { localEntry, sourceFor } from '../lib/playback';
import { bilibiliEmbedUrl } from '../lib/urlParser';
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
  previousEpisode?: VideoItem;
  onPrevious: () => void;
  nextEpisode?: VideoItem;
  onBack: () => void;
  onWatched: () => void;
  onQuiz: () => void;
  onNext: () => void;
}

interface YTPlayer {
  destroy: () => void;
  getDuration?: () => number;
  getCurrentTime?: () => number;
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

export function VideoPlayer(props: VideoPlayerProps) {
  const { playback, media, mediaStatus } = useApp();
  const local = localEntry(props.video, media);
  const [file, setFile] = useState<{ revision: string; url?: string }>();
  useEffect(() => {
    if (!local) return;
    let active = true;
    let url: string | undefined;
    readMedia(local.id).then(blob => {
      if (!active) return;
      if (blob) url = URL.createObjectURL(blob);
      setFile({ revision: local.revision, url });
    }).catch(() => { if (active) setFile({ revision: local.revision }); });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [local]);
  if (mediaStatus === 'loading' || (local && local.revision !== file?.revision)) {
    return <button className="btn outline" onClick={props.onBack}>正在读取本机视频 · 返回</button>;
  }
  if (!sourceFor(props.video, playback, media) || (local && !file?.url)) return (
    <section className="card page-stack">
      <h2>{props.video.title}</h2>
      <p>这集还没有可用的视频，请家长在课程管理里添加片源。</p>
      {props.hasQuiz && <button className="btn primary" onClick={props.onQuiz}>直接做小测</button>}
      <button className="btn outline" onClick={props.onBack}>返回课程</button>
    </section>
  );
  return <Player {...props} source={local?.revision ?? props.video.provider + ':' + props.video.videoId} video={local && file?.url
    ? { ...props.video, provider: 'mp4', videoId: file.url } : props.video} />;
}

function Player({ video, watched, hasQuiz, quizDone, previousEpisode, onPrevious, nextEpisode, onBack, onWatched, onQuiz, onNext, source }: VideoPlayerProps & { source: string }) {
  const [retryMuted, setRetryMuted] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [replay, setReplay] = useState(0);
  const native = video.provider === 'mp4';
  const [seconds, setSeconds] = useState(0);
  const [ended, setEnded] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const { profile, date, recordTime, recordPlayback } = useApp();
  const checkpoint = useRef(recordPlayback);
  checkpoint.current = recordPlayback;
  const saved = useRef(profile.playbackPoints?.[video.id]).current;
  const resume = !replay && saved?.source === source ? Math.floor(saved.position) : 0;
  const [duration, setDuration] = useState(native ? undefined : video.durationSec);
  const [playing, setPlaying] = useState(false);
  const fallback = video.provider === 'bilibili';
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(!document.hidden);
  const limit = (profile.settings.dailyMinutes ?? 0) * 60;
  const left = limit - (profile.days[date]?.playerSeconds ?? 0);
  const expired = limit > 0 && left <= 0;
  const threshold = watchThreshold(fallback ? undefined : duration);
  const waitingForFrame = fallback && !frameReady;
  const counting = !waitingForFrame && !native && visible && !expired && !error && !ended && !watched && (playing || fallback) && seconds < threshold;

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
    if (waitingForFrame || !limit || expired || error || ended || !visible) return;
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
  }, [profile.id, date, limit, left, expired, error, ended, visible, waitingForFrame]);

  // Release the official player before showing the in-app completion or error state.
  useEffect(() => {
    if (expired || ended || error || video.provider !== 'youtube' || !iframeRef.current) return;
    let player: YTPlayer | undefined;
    let finished = false;
    let last = resume;
    function persist() {
      const position = finished ? 0 : player?.getCurrentTime?.();
      if (position === undefined || !Number.isFinite(position) || position < 0 || last === position) return;
      last = position;
      checkpoint.current(profile.id, video.id, { source, position, ranges: [] });
    }
    const poll = window.setInterval(persist, 5000);
    let cancelled = false;
    function fail(code?: number) {
      if (cancelled) return;
      setPlaying(false);
      setError(code === 101 || code === 150 ? '这集不允许在这里播放。'
        : code === 153 ? '播放器无法验证本站来源。'
        : code === 100 ? '这集已下架或不公开。' : '这集暂时无法播放。');
    }
    const grace = window.setTimeout(() => fail(), 15000);
    loadYouTubeApi().then(YT => {
      if (cancelled || !iframeRef.current) return;
      player = new YT.Player(iframeRef.current, {
        events: {
          onReady: () => window.clearTimeout(grace),
          onError: (event: { data: number }) => fail(event.data),
          onStateChange: (event: { data: number }) => {
            if (cancelled) return;
            if (event.data === 1) {
              window.clearTimeout(grace);
              const length = player?.getDuration?.();
              if (length) setDuration(length);
            }
            setPlaying(event.data === 1);
            if (event.data === 2) persist();
            if (event.data === YT.PlayerState.ENDED) {
              finished = true;
              persist();
              setEnded(true);
            }
          },
        },
      });
    }).catch(() => fail());
    return () => {
      window.clearTimeout(grace);
      window.clearInterval(poll);
      cancelled = true;
      persist();
      player?.destroy();
    };
  }, [video.id, video.videoId, video.provider, expired, error, ended, replay, resume, source, profile.id]);

  const isYouTube = video.provider === 'youtube';
  const embedSrc = isYouTube
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.videoId)}?rel=0&start=${resume}&playsinline=1&cc_load_policy=1&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`
    : bilibiliEmbedUrl(video.videoId, video.bilibiliPage, retryMuted);
  const canConfirm = watched || (native ? !!duration && seconds >= duration * 0.8 : ended || seconds >= threshold);
  function restart(muted = false) {
    setRetryMuted(muted);
    setFrameReady(false);
    setReplay(n => n + 1);
    setPlaying(false);
    setError('');
    setEnded(false);
    setSeconds(0);
  }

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
          {expired ? <div className="player-takeover"><b>今天的观看时间用完啦</b><span>休息一下，明天再来吧！</span></div> : error ? (
            <div className="player-takeover" role="alert"><b>{error}</b><span>请家长检查片源，或返回课程。</span></div>
          ) : ended ? null : video.provider === 'mp4' ? (
            <NativeVideo key={replay} video={video} source={source} restart={replay > 0}
              onProgress={(length, covered) => { setDuration(length); setSeconds(covered); }}
              onPlaying={setPlaying} onEnd={() => { setPlaying(false); setEnded(true); }}
              onError={() => setError('文件不存在或格式不支持。')} />
          ) : (
            <iframe
              key={video.id + replay}
              ref={iframeRef}
              src={embedSrc}
              title={video.title}
              sandbox={isYouTube ? undefined : 'allow-scripts allow-same-origin'}
              onLoad={() => setFrameReady(true)}
              // On iPhone the official embed redirects to www.bilibili.com/blackboard/.
              allow={isYouTube ? 'encrypted-media; fullscreen' :
                "autoplay 'src' https://www.bilibili.com; encrypted-media 'src' https://www.bilibili.com; fullscreen 'src' https://www.bilibili.com"}
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          )}
          {ended && !expired && (
            <div className="player-takeover">
              <Icon name="checkCircle" size={34} />
              <b>{canConfirm ? '这一集看完啦！' : '已到片尾，还有一部分没看哦'}</b>
              <span className="muted">可以重播或返回课程</span>
            </div>
          )}
        </div>

        {fallback && !ended && !expired && (
          <div className="bili-help">
            <span role="status">{!frameReady ? '正在载入视频…' : retryMuted
              ? '请点画面中的播放键。如没有声音，请点喇叭。'
              : '请点画面中的播放键。黑屏时可以换一种方式加载。'}</span>
            <button type="button" className="btn outline" onClick={() => restart(!retryMuted)}>
              {retryMuted ? '切回普通点播' : '黑屏？兼容重试'}
            </button>
          </div>
        )}
        <div className="video-tools">
          {previousEpisode && <button className="btn outline" onClick={onPrevious}>上一集</button>}
          {!expired && <button className="btn outline" onClick={() => restart()}>{error ? '重试' : '从头播放'}</button>}
          {native && !!duration && !error && <span>已看 {clockText(seconds)} / {clockText(duration)} · {Math.floor(seconds * 100 / duration)}%</span>}
          <button className="btn ghost" onClick={onBack}>返回课程</button>
        </div>
        <div className="complete-card">
          {limit > 0 && <span className="pill">今日播放器剩余约 {Math.max(0, Math.ceil(left / 60))} 分钟</span>}
          {fallback && !expired && !watched && <p className="muted small">无法读取播放进度，请看完后自己确认。</p>}
          {(!watched || error) && hasQuiz && <button className="btn outline" onClick={onQuiz}>直接做小测</button>}
          {error ? null : watched ? (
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
            </>
          ) : expired && !canConfirm ? null : (
            <>
              <p className="complete-head">看完后，点一下「我看完了」记录进度</p>
              <button type="button" className="btn primary big" disabled={!canConfirm} onClick={() => { onWatched(); setEnded(true); }}>
                <Icon name="check" /> {canConfirm ? '我看完了' : native ? '看满 80% 后可确认' : !playing && !fallback ? '请先播放视频' : `再看一会儿（${threshold - seconds} 秒）`}
              </button>
            </>
          )}
        </div>

        {!native && <p className="muted small">遇到登录提示，请返回课程并告诉家长。</p>}
      </div>
    </section>
  );
}
