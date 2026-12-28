import { scheduleWeek, modes } from '../lib/schedule';
import { useApp } from '../state/AppContext';
import { evaluateBadges, growthStats } from '../lib/engine';
import { stageLabel } from '../lib/pals';
import { weekdayLabel } from '../lib/date';
import { Icon } from './Icons';

function exportPoster(name: string, stats: ReturnType<typeof growthStats>, stageName: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#f7f7f2';
  ctx.fillRect(0, 0, 900, 1200);
  ctx.fillStyle = '#0c3f8c';
  ctx.fillRect(0, 0, 900, 240);
  ctx.fillStyle = '#9af387';
  ctx.font = 'bold 60px sans-serif';
  ctx.fillText('我的成长画像', 60, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = '34px sans-serif';
  ctx.fillText(`${name} · 和「${stageName}」一起长大`, 60, 185);

  const cards: Array<[string, string]> = [
    ['学习天数', `${stats.studyDays} 天`],
    ['连续学习', `${stats.streak.current} 天`],
    ['累计星星', `${stats.totalStars} 颗`],
    ['看过的视频', `${stats.watchedUnique} 个`],
    ['完成小测', `${stats.quizDone} 次`],
    ['平均答对', stats.avgScore === null ? '—' : `${stats.avgScore}%`],
  ];
  cards.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 60 + col * 405;
    const y = 290 + row * 190;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, 375, 160);
    ctx.strokeStyle = '#d9e2d5';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 375, 160);
    ctx.fillStyle = '#52606d';
    ctx.font = '26px sans-serif';
    ctx.fillText(label, x + 30, y + 55);
    ctx.fillStyle = '#0c3f8c';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(value, x + 30, y + 125);
  });

  ctx.fillStyle = '#52606d';
  ctx.font = '24px sans-serif';
  ctx.fillText('星星学堂 · 每天一点点，慢慢长大', 60, 1140);
  const link = document.createElement('a');
  link.download = `${name}-成长画像.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function GrowthView() {
  const { profile, catalog, date } = useApp();
  const plan = scheduleWeek(profile, date);
  const stats = growthStats(profile, catalog, date);
  const badges = evaluateBadges(profile, catalog, date);
  const stage = { name: stageLabel(profile.pet) };
  const week = stats.recent7.map(d => profile.days[d.date]);
  const maxActivities = Math.max(1, ...stats.recent7.map((d) => d.activities));

  return (
    <div className="page-stack">
      <section className="card">
        <div className="section-head">
          <h2><Icon name="growth" /> 我的成长画像</h2>
          <button type="button" className="btn outline" onClick={() => exportPoster(profile.name, stats, stage.name)}>
            <Icon name="download" size={17} /> 保存成长海报
          </button>
        </div>
        <p className="muted">这里记录的都是你真实完成的事：看过的视频、答对的题目、坚持的日子，还有和伙伴一起长大的足迹。</p>
        <div className="mini-stats">
          <div><b>{stats.studyDays}</b><span>学习天数</span></div>
          <div><b>{stats.streak.current}</b><span>当前连续</span></div>
          <div><b>{stats.streak.longest}</b><span>最长连续</span></div>
          <div><b>{stats.totalStars}</b><span>累计获得</span></div>
          <div><b>{stats.spentStars}</b><span>已兑换</span></div>
          <div><b>{stats.availableStars}</b><span>可用星星</span></div>
          <div><b>{stats.watchedUnique}</b><span>看过视频</span></div>
          <div><b>{stats.avgScore === null ? '—' : `${stats.avgScore}%`}</b><span>平均小测</span></div>
        </div>
      </section>

      <section className="card">
        <h2>本周打卡 · {modes[plan.mode]}</h2>
        <div className="habit-week">
          {plan.days.map(day => <div key={day.key} className={day.key === date ? 'current' : ''}>
            <b>{day.label}</b>
            {day.items.map(item => <span key={item.id} title={item.name}
              aria-label={item.name + (item.done ? '已完成' : '未完成')}>{item.done ? '✓' : '·'}</span>)}
            <small>{day.items.length ? day.count + '/' + day.items.length : '休'}</small>
          </div>)}
        </div>
        <p className="muted small">每列按当天课表顺序排列。打卡不增加星星或连续学习天数。</p>
      </section>
      <section className="card">
        <h2>最近 7 天</h2>
        <div className="mini-stats">
          <div><b>{stats.recent7.filter(d => d.activities > 0).length}</b><span>学习天数</span></div>
          <div><b>{week.reduce((n,d) => n + (d?.watchedVideoIds.length ?? 0), 0)}</b><span>观看集次</span></div>
          <div><b>{week.reduce((n,d) => n + (d?.quizVideoIds.length ?? 0), 0)}</b><span>小测次数</span></div>
          <div><b>{stats.recent7.reduce((n,d) => n + d.stars, 0)}</b><span>收集星星</span></div>
        </div>
        <p className="muted small">同一集每天观看和小测各记一次。下图显示每天的合计次数。</p>
        <div className="week-bars">
          {stats.recent7.map((d) => (
            <div key={d.date} className="week-col">
              <div className="week-bar-wrap">
                <div className="week-bar" style={{ height: `${(d.activities / maxActivities) * 100}%` }} />
              </div>
              <span>{weekdayLabel(d.date)}</span>
              <small>{d.stars > 0 ? `${d.stars}★` : ''}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>学了些什么</h2>
        <div className="mastery-list">
          {stats.categories.map((c) => (
            <div key={c.id} className="mastery-row">
              <span className="mastery-label">{c.name}</span>
              <div className="bar"><i style={{ width: `${c.mastery ?? 0}%` }} /></div>
              <span className="muted small">{c.watched} 个视频{c.mastery === null ? ' · 待小测' : ` · 掌握 ${c.mastery}%`}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="section-head"><h2><Icon name="star" /> 勋章墙</h2><span className="pill">{Object.keys(profile.badges).length} / {badges.length}</span></div>
        <div className="badge-grid">
          {badges.map((b) => (
            <div key={b.id} className={`badge ${b.unlockedDate ? 'unlocked' : ''}`}>
              <Icon name="star" size={24} />
              <b>{b.name}</b>
              <span className="muted small">{b.desc}</span>
              {b.unlockedDate && <small className="badge-date">{b.unlockedDate} 获得</small>}
            </div>
          ))}
        </div>
      </section>

      <section className="card warm">
        <h2><Icon name="paw" /> 学习伙伴</h2>
        <p className="muted">「{profile.pet.name}」现在是 <b>{stage.name}</b>，你们一起照顾了 {profile.pet.careCount} 次。继续学习，陪它慢慢长大。</p>
      </section>
    </div>
  );
}
