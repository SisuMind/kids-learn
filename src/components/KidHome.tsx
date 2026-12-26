import { useApp } from '../state/AppContext';
import { availableStars, chooseDailyTasks, getDay, petStage, streakInfo } from '../lib/engine';
import { Icon } from './Icons';
import { PetArt } from './PetArt';
import type { VideoItem } from '../types';

interface KidHomeProps {
  onOpenVideo: (video: VideoItem) => void;
  onOpenQuiz: (video: VideoItem) => void;
  onGoPet: () => void;
  onGoGrowth: () => void;
}

export function KidHome({ onOpenVideo, onOpenQuiz, onGoPet, onGoGrowth }: KidHomeProps) {
  const { profile, catalog, date } = useApp();
  const day = getDay(profile, date);
  const tasks = chooseDailyTasks(profile, catalog, date);
  const stars = availableStars(profile);
  const streak = streakInfo(profile.studyDays, date);
  const stage = petStage(profile.pet.careCount);
  const mood = profile.pet.mood >= 65 ? 'happy' : profile.pet.mood >= 35 ? 'ok' : 'sad';
  const watchVideos = tasks.watch
    .map((id) => catalog.videos.find((v) => v.id === id))
    .filter((v): v is VideoItem => Boolean(v));
  const quizVideos = tasks.quiz
    .map((id) => catalog.videos.find((v) => v.id === id))
    .filter((v): v is VideoItem => Boolean(v));
  const dueWrong = profile.wrongQueue.filter((w) => w.dueDate <= date);
  const totalSteps = Math.max(1, watchVideos.length + quizVideos.length);
  const doneSteps =
    watchVideos.filter((v) => day.watchedVideoIds.includes(v.id)).length +
    quizVideos.filter((v) => day.quizVideoIds.includes(v.id)).length;
  const pct = Math.round((doneSteps / totalSteps) * 100);

  return (
    <div className="page-stack">
      <section className="hero-card">
        <div className="hero-copy">
          <p className="eyebrow">今天也要慢慢长大</p>
          <h1>你好，{profile.name}！</h1>
          <p className="muted">完成今天的小任务，攒星星照顾「{profile.pet.name}」。</p>
          <div className="hero-metrics">
            <span className="metric"><Icon name="star" /> {stars} 颗可用星</span>
            <span className="metric"><Icon name="growth" /> 连续 {streak.current} 天</span>
          </div>
        </div>
        <button type="button" className="hero-pet" onClick={onGoPet} aria-label="去看看宠物">
          <PetArt stage={stage.key} mood={mood} size={150} />
          <span>{profile.pet.name} · {stage.name}</span>
        </button>
      </section>

      <section className="card">
        <div className="section-head">
          <h2><Icon name="checkCircle" /> 今日任务</h2>
          <span className="pill">{doneSteps} / {totalSteps} 已完成</span>
        </div>
        <div className="progress-track"><span style={{ width: `${pct}%` }} /></div>
        <p className="muted small">{doneSteps >= totalSteps ? '太棒了，今天的任务全部完成！还可以去视频库继续探索。' : '先看视频，再做小测，最多每个视频拿 3 颗星。'}</p>
      </section>

      <section className="card">
        <h2><Icon name="play" /> 看视频 · 得 1 星</h2>
        {watchVideos.length === 0 ? (
          <p className="muted">今天的推荐已看完，去「视频库」挑一个喜欢的吧。</p>
        ) : (
          <div className="task-grid">
            {watchVideos.map((v) => {
              const done = day.watchedVideoIds.includes(v.id);
              const cat = catalog.categories.find((c) => c.id === v.categoryId);
              return (
                <div key={v.id} className={`task-card ${done ? 'done' : ''}`}>
                  <div className="task-top">
                    <span className="pill soft">{cat?.name ?? '学习'}</span>
                    <span className="pill soft">{v.provider === 'youtube' ? 'YouTube' : v.provider === 'bilibili' ? 'B 站' : '本地'}</span>
                  </div>
                  <h3>{v.title}</h3>
                  {v.note && <p className="muted small">{v.note}</p>}
                  <div className="row gap">
                    <button type="button" className={`btn ${done ? 'outline' : 'primary'}`} onClick={() => onOpenVideo(v)}>
                      <Icon name={done ? 'check' : 'play'} /> {done ? '再看一次' : '去观看'}
                    </button>
                    {done && v.quiz.length > 0 && (
                      <button type="button" className="btn soft-btn" onClick={() => onOpenQuiz(v)}>
                        <Icon name="star" /> {day.quizVideoIds.includes(v.id) ? '再做小测' : '做小测'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <h2><Icon name="star" /> 知识点小测 · 再得 0–2 星</h2>
        {quizVideos.length === 0 ? <p className="muted">今天没有安排小测，家长可在家长中心调整。</p> : (
          <div className="quiz-task-list">
            {quizVideos.map((v) => {
              const watched = day.watchedVideoIds.includes(v.id);
              const done = day.quizVideoIds.includes(v.id);
              return (
                <div key={v.id} className="quiz-task">
                  <span className="quiz-task-title">{v.title}</span>
                  <span className="muted small">{v.quiz.length} 道题</span>
                  <button
                    type="button"
                    className={`btn ${done ? 'outline' : watched ? 'primary' : 'disabled-look'}`}
                    disabled={!watched}
                    onClick={() => onOpenQuiz(v)}
                  >
                    {done ? '再练一次' : watched ? '开始小测' : '先看完视频'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {dueWrong.length > 0 && (
        <section className="card warm">
          <h2><Icon name="refresh" /> 错题回来找你啦（{dueWrong.length}）</h2>
          <p className="muted small">答错的知识点会在第二天回来，答对就会从复习队列里离开。</p>
          <button type="button" className="btn outline" onClick={() => {
            const first = catalog.videos.find((v) => v.id === dueWrong[0]?.videoId);
            if (first) onOpenQuiz(first);
          }}>复习一道错题 →</button>
        </section>
      )}

      <section className="card">
        <div className="section-head">
          <h2><Icon name="growth" /> 我的成长</h2>
          <button type="button" className="btn tiny ghost" onClick={onGoGrowth}>查看详情 →</button>
        </div>
        <div className="mini-stats">
          <div><b>{profile.studyDays.length}</b><span>学习天数</span></div>
          <div><b>{Object.keys(profile.videos).length}</b><span>看过的视频</span></div>
          <div><b>{Object.keys(profile.badges).length}</b><span>获得勋章</span></div>
          <div><b>{profile.pet.careCount}</b><span>照顾宠物</span></div>
        </div>
      </section>
    </div>
  );
}
