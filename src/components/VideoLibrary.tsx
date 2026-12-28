import { sourceFor } from '../lib/playback';
import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import type { VideoItem } from '../types';
import { courseProgress, isCompleted, isUnlocked } from '../lib/engine';
import { Icon } from './Icons';

interface VideoLibraryProps {
  onOpenQuiz?: (video: VideoItem) => void;
  onOpenVideo: (video: VideoItem) => void;
}

const PAGE_SIZE = 24;

export function VideoLibrary({ onOpenVideo, onOpenQuiz }: VideoLibraryProps) {
  const { media, catalog, profile, playback } = useApp();
  const [practice, setPractice] = useState(false);
  const [categoryId, setCategoryId] = useState<string>('all');
  const byId = useMemo(() => new Map(catalog.videos.map(v => [v.id, v])), [catalog.videos]);
  const courses = useMemo(() => {
    const listed = new Set(catalog.collections.flatMap(c => c.videoIds));
    const loose = catalog.videos.filter(v => !listed.has(v.id) && (categoryId === 'all' || v.categoryId === categoryId));
    const filtered = catalog.collections.filter(c => categoryId === 'all' || c.categoryId === categoryId);
    if (loose.length) filtered.push({ id: 'loose', title: '单独添加的视频', videoIds: loose.map(v => v.id) });
    return filtered;
  }, [catalog, categoryId]);
  const [courseId, setCourseId] = useState<string>(courses[0]?.id ?? '');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const course = courses.find((c) => c.id === courseId) ?? courses[0];
  const episodes = useMemo(() => {
    if (!course) return [];
    return course.videoIds
      .map((id) => byId.get(id))
      .filter((v): v is VideoItem => Boolean(v));
  }, [course, byId]);

  return (
    <div className="page-stack">
      <section className="card">
        <div className="section-head"><h2><Icon name="library" /> 我的课程</h2></div>
        <p className="muted small">带锁的课程，看完一集就能解锁下一集。</p>
        <div className="chip-row" role="group" aria-label="按分类筛选">
          <button type="button" className={`chip ${categoryId === 'all' ? 'active' : ''}`} onClick={() => { setCategoryId('all'); setVisibleCount(PAGE_SIZE); }}>全部</button>
          {catalog.categories.map((c) => (
            <button key={c.id} type="button" className={`chip ${categoryId === c.id ? 'active' : ''}`} onClick={() => { setCategoryId(c.id); setVisibleCount(PAGE_SIZE); }}>
              <Icon name={c.icon} size={16} /> {c.name}
            </button>
          ))}
        </div>
        <div className="collection-row">
          {courses.map((c) => {
            const progress = courseProgress(profile, c);
            const pct = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0;
            return (
              <button key={c.id} type="button" className={`collection-card ${course?.id === c.id ? 'active' : ''}`} onClick={() => { setCourseId(c.id); setVisibleCount(PAGE_SIZE); }}>
                <b>{c.title}</b>
                <span className="muted small">{progress.completed} / {progress.total} 集</span>
                <div className="bar"><i style={{ width: `${pct}%` }} /></div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="section-head">
          <h2>{course?.title ?? '这个分类还没有课程'}</h2>
          {course && <span className="pill">{courseProgress(profile, course).completed} / {course.videoIds.length}</span>}
        </div>
        {course?.description && <p className="muted small">{course.description}</p>}
        {onOpenQuiz && <div className="row gap wrap" role="group" aria-label="学习方式">
          <button className={practice ? 'chip' : 'chip active'} aria-pressed={!practice} onClick={() => setPractice(false)}>看视频</button>
          <button className={practice ? 'chip active' : 'chip'} aria-pressed={practice} onClick={() => setPractice(true)}>独立小测</button>
        </div>}
        {practice && <p className="small muted">可以直接答题，视频进度保持不变。提高成绩可补领星星，每组最多 3 颗。</p>}
        <div className="video-grid">
          {episodes.slice(0, visibleCount).map((v) => {
            if (practice && onOpenQuiz) return (
              <button key={v.id} className="video-card" disabled={!v.quiz.length} onClick={() => onOpenQuiz(v)}>
                <span className="pill">{v.quiz.length ? v.quiz.length + ' 道练习题' : '暂无小测'}</span>
                <h3>{v.title}</h3>
                {v.quiz.length > 0 && <span>{(profile.videos[v.id]?.bestScore ?? -1) >= 0 ?
                  '最高 ' + profile.videos[v.id]!.bestScore + ' 分 · 再练习' : '开始答题'}</span>}
              </button>
            );
            const done = isCompleted(profile, v.id);
            const unlocked = isUnlocked(profile, catalog, v);
            return (
              <button
                key={v.id}
                type="button"
                className={`video-card ${done ? 'done' : ''} ${unlocked ? '' : 'locked'}`}
                disabled={!unlocked}
                onClick={() => onOpenVideo(v)}
                aria-label={unlocked ? v.title : `${v.title}（看完前面的集后解锁）`}
              >
                <div className="video-thumb">
                  {sourceFor(v, playback, media) === 'youtube' && (
                    <img
                      src={`https://i.ytimg.com/vi/${encodeURIComponent(v.videoId)}/hqdefault.jpg`}
                      alt=""
                      width="480"
                      height="360"
                      loading="lazy"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  )}
                  <span className="thumb-play"><Icon name={unlocked ? 'play' : 'lock'} size={24} /></span>
                  {v.episode && <span className="thumb-platform">第 {v.episode} 集</span>}
                </div>
                <div className="video-meta">
                  {sourceFor(v, playback, media) === 'local' && <span className="pill">本机</span>}
                  {!sourceFor(v, playback, media) && <span className="pill">待补片源</span>}
                  {done && <span className="pill done-pill"><Icon name="check" size={13} /> 学过</span>}
                  {!unlocked && <span className="pill">未解锁</span>}
                </div>
                <h3>{v.title}</h3>
              </button>
            );
          })}
        </div>
        {episodes.length > visibleCount && (
          <div className="row gap end">
            <button type="button" className="btn outline" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>
              再看更多集数（还剩 {episodes.length - visibleCount}）
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
