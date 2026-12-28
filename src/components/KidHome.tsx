import { useMemo } from 'react';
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
  const { profile, catalog, date } = useApp();
  const day = getDay(profile, date);
  const tasks = useMemo(() => chooseDailyTasks(profile, catalog, date), [profile, catalog, date]);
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
            {streak.current ? `连续学习 ${streak.current} 天` : '今天也来学习吧'}</button>
          <h1>{finished ? '视频任务完成啦！' : `你好，${profile.name}！`}</h1>
          <p>{finished ? `去极光森林看看${pet.name}吧！` : '做小测攒星星，也可以先看视频！'}</p>
          <div className="journey">
            <div><b>视频与小测</b><strong>{done} / {total}</strong></div>
            <progress value={done} max={total || 1} aria-label="视频与小测完成进度" />
          </div>
        </div>
      </section>

      <Timetable onOpenWeek={onOpenWeek} />

      {finished && <button className="forest-finish" onClick={onGoPet}>
        <PetArt pet={pet} size={64} /><b>视频任务完成！和{pet.name}一起庆祝吧</b>
      </button>}
      <div className="mission-title">
        <h2><span aria-hidden="true">🎯</span> 今日任务</h2>
        <span>今天已收集 <Icon name="star" size={18}/> {day.starsEarned}</span>
      </div>
      {review && <section className="card warm review">
        <b>还有 {due.length} 道错题，来复习吧！</b>
        <button className="btn outline" onClick={() => onOpenQuiz(review)}>复习这集</button>
      </section>}
      {!total && <p className="card">请家长先添加视频。</p>}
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
      <div className="shortcuts">
        <button onClick={onGoPet}>
          <PetArt pet={pet}/>
          <span><b>照顾{pet.name}</b><small>已照顾 {pet.careCount} 次</small></span><i>›</i>
        </button>
        <button onClick={onGoGrowth}>
          <span className="trophy" aria-hidden="true">🏆</span>
          <span><b>我的成长</b><small>学习 {profile.studyDays.length} 天 · {Object.keys(profile.badges).length} 枚勋章</small></span><i>›</i>
        </button>
      </div>
    </div>
  );
}
