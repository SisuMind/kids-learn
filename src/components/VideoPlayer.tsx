import { useEffect, useState } from 'react';
import type { VideoItem } from '../types';
import { sourceUrlFor } from '../lib/urlParser';
import { Icon } from './Icons';

interface VideoPlayerProps {
  video: VideoItem;
  watched: boolean;
  hasQuiz: boolean;
  quizDone: boolean;
  onBack: () => void;
  onWatched: () => void;
  onQuiz: () => void;
}

const MIN_DWELL = 15;

export function VideoPlayer({ video, watched, hasQuiz, quizDone, onBack, onWatched, onQuiz }: VideoPlayerProps) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [video.id]);

  const sourceUrl = sourceUrlFor(video.provider, video.videoId);
  const isYouTube = video.provider === 'youtube';
  const iframeSrc = isYouTube
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.videoId)}?rel=0&playsinline=1&cc_load_policy=1`
    : `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(video.videoId)}&page=1&danmaku=0&high_quality=1`;

  return (
    <section className="focus-view" aria-label="视频播放">
      <div className="focus-bar">
        <button type="button" className="btn ghost" onClick={onBack}>
          <Icon name="back" /> 返回
        </button>
        <span className="focus-title">{video.title}</span>
        <span className="pill">{isYouTube ? 'YouTube' : video.provider === 'bilibili' ? 'B 站' : '本站视频'}</span>
      </div>

      <div className="player-shell">
        <div className="player-frame">
          {video.provider === 'mp4' ? (
            <video controls playsInline src={video.videoId} title={video.title} />
          ) : (
            <iframe
              key={video.id}
              src={iframeSrc}
              title={video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              referrerPolicy={isYouTube ? 'strict-origin-when-cross-origin' : 'no-referrer'}
              allowFullScreen
            />
          )}
        </div>

        <div className="player-actions">
          <div className="player-note">
            <Icon name="warning" size={18} />
            <span>
              视频由原平台直接提供。若这里无法播放（UP 主关闭嵌入、地区或网络受限），请点右侧「在源站打开」。
            </span>
          </div>
          <a className="btn outline" href={sourceUrl} target="_blank" rel="noopener noreferrer">
            在源站打开 ↗
          </a>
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
              <button type="button" className="btn ghost" onClick={onBack}>回到今日任务</button>
            </>
          ) : (
            <>
              <p className="complete-head">看完之后，点一下「我看完了」领取 1 颗星</p>
              <p className="muted small">小测全部答对，最多再得 2 颗星（同一视频每天只计一次）</p>
              <button
                type="button"
                className="btn primary big"
                disabled={seconds < MIN_DWELL}
                onClick={onWatched}
              >
                <Icon name="check" /> {seconds < MIN_DWELL ? `再看一会儿（${MIN_DWELL - seconds} 秒）` : '我看完了 · 领 1 星'}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
