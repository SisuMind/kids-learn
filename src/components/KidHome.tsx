import { sourceFor } from '../lib/playback';
import { modes, scheduleWeek } from '../lib/schedule';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { chooseDailyTasks, getDay, streakInfo } from '../lib/engine';
import { Icon } from './Icons';
import { Timetable } from './Timetable';
import { PetArt } from './PetArt';
import type { VideoItem } from '../types';

interface KidHomeProps {
  onOpenVideo: (video: VideoItem) => void;
  onOpenQuiz: (video: VideoItem) => void;
  onOpenWeek: () => void;
  onGoPet: () => void;
  onGoGrowth: () => void;
}

const stickers: Record<string, string> = {
  english: '🐰', drawing: '🎨', finnish: '🦌', math: '🧮', science: '🔭', music: '🎵',
};

export function KidHome({ onOpenWeek, onOpenVideo, onOpenQuiz, onGoPet, onGoGrowth }: KidHomeProps) {
  const { media, profile, catalog, date, playback } = useApp();
  const [now, setNow] = useState(() => new Date());
  const hour = now.getHours();
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const greeting = hour < 6 ? '夜深了' : hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好';
  const { days, today, mode } = scheduleWeek(profile, date);
  const plan = days[today]!;
  const day = getDay(profile, date);
  const tasks = useMemo(() => chooseDailyTasks(profile, catalog, date, video => !!sourceFor(video, playback, media)), [profile, catalog, date, playback, media]);
  const byId = useMemo(() => new Map(catalog.videos.map(v => [v.id, v])), [catalog]);
  const streak = streakInfo(profile.studyDays, date);
  const { pet } = profile;
  const due = profile.wrongQueue.filter(w => w.dueDate <= date &&
    byId.get(w.videoId)?.quiz.some(q => q.id === w.questionId));
  const review = due[0] && byId.get(due[0].videoId);
  const total = tasks.watch.length + tasks.quiz.length;
  const done = tasks.watch.filter(id => day.watchedVideoIds.includes(id)).length +
    tasks.quiz.filter(id => day.quizVideoIds.includes(id)).length;
  const finished = total > 0 && done === total;

  return (
    <div className="meadow-page">
      <section className="meadow">
        <div className="welcome">
          <button className="streak" onClick={onGoGrowth}><span aria-hidden="true">🔥</span>
            {streak.current ? `连续 ${streak.current} 天 · ` : ''}我的成长 ›</button>
          <h1>{greeting}，{profile.name}！</h1>
          <p>{Number(date.slice(5, 7))}月{Number(date.slice(8))}日 {plan.label} · {modes[mode]}</p>
          <div className="journey">
            <div><b>今日安排</b><strong>{plan.items.length ? plan.count + ' / ' + plan.items.length : '休息日'}</strong></div>
            <progress value={plan.count} max={plan.items.length || 1} aria-label="今日安排完成进度" />
          </div>
        </div>
      </section>

      <Timetable time={now.toTimeString().slice(0, 5)} onOpenWeek={onOpenWeek} />

      {finished && <button className="forest-finish" onClick={onGoPet}>
        <PetArt pet={pet} size={64} /><b>视频任务完成！和{pet.name}一起庆祝吧</b>
      </button>}
      <div className="mission-title">
        <h2><span aria-hidden="true">🎯</span> 今日任务 <small>{done}/{total}</small></h2>
        <span>今天已收集 <Icon name="star" size={18}/> {day.starsEarned}</span>
      </div>
      {review && <section className="card warm review">
        <b>还有 {due.length} 道错题，来复习吧！</b>
        <button className="btn outline" onClick={() => onOpenQuiz(review)}>复习这集</button>
      </section>}
      {!total && <p className="card">暂无可播放的任务。可以去视频库做独立小测，或请家长添加视频。</p>}
      <div className="missions">
        {tasks.watch.map(id => {
          const v = byId.get(id);
          if (!v) return null;
          const watched = day.watchedVideoIds.includes(id);
          const quiz = tasks.quiz.includes(id);
          const answered = day.quizVideoIds.includes(id);
          const ready = watched && quiz && !answered;
          const complete = watched && !ready;
          const category = catalog.categories.find(c => c.id === v.categoryId);
          const title = v.title.replace(/^\d+ · (?:\d+ )?/, '').split(/How to Draw|【|\|/)[0] || v.title;
          return <article className={`mission ${complete ? 'complete' : ''}`} key={id}>
            <div className={`sticker ${v.categoryId === 'drawing' ? 'art' : ''}`} aria-hidden="true">
              <span>{stickers[v.categoryId] ?? '📚'}</span>
            </div>
            <div className="lesson">
              <div className="lesson-meta">{category?.name ?? '学习'}{v.episode ? ` · 第 ${v.episode} 集` : ''}
                {complete && <b> ✓ 已完成</b>}</div>
              <h3 title={v.title}>{title}</h3>
              <small>{ready ? '看完啦，来试试小测！' : quiz ? `1 个视频 · ${v.quiz.length} 道练习题` : '1 个视频'}</small>
              <div className="actions">
                <button className={`btn ${complete ? 'outline' : 'primary'}`} onClick={() => ready ? onOpenQuiz(v) : onOpenVideo(v)}>
                  <Icon name={ready ? 'star' : 'play'} size={18}/>{ready ? '做小测' : complete ? '再看一次' : '看视频'}
                </button>
                {v.quiz.length > 0 && <button className="again" onClick={() => ready ? onOpenVideo(v) : onOpenQuiz(v)}>
                  {ready ? '再看一次' : answered ? '再练习' : '直接做小测'}
                </button>}
              </div>
            </div>
          </article>;
        })}
      </div>
    </div>
  );
}
