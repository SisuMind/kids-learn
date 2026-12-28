import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { addDays, weekdayLabel } from '../lib/date';
import { activeMode, dayIndex, defaults, modeKeys, modes, recommend, dayError, scheduleWeek, tasks, type Mode } from '../lib/schedule';
import type { ScheduleItem } from '../types';
import { Icon } from './Icons';
import '../styles/week.css';

const shortDate = (date: string) => date.slice(5).replace('-', '/');

export function Timetable({ onOpenWeek, time }: { time?: string; onOpenWeek?: () => void }) {
  const { date, profile, updateProfile } = useApp();
  const { days, mode, today } = scheduleWeek(profile, date);
  const [selected, select] = useState(today);
  function buttons(items: typeof days[number]['items'], label: string) {
    if (!items.length) return <p className="rest-day">🌿 今天自由安排</p>;
    const hint = time && onOpenWeek ? recommend(items, time) : undefined;
    return items.map(({ name, id, key, done, start, end }) =>
      <button key={id} aria-pressed={done} aria-label={[label, start, end, name].join(' ')}
        className={hint?.item.key === key ? 'suggested' : ''}
        onClick={() => updateProfile(p => ({
          ...p, weekChecks: { ...p.weekChecks, [id]: done ? '' : name },
        }))}>
        <span><small>{hint?.item.key === key && <em>{hint.label}</em>}{start}–{end}</small>{name}</span>
        <i>{done && <Icon name="check" size={17} />}</i>
      </button>);
  }

  if (onOpenWeek) {
    const { items, label, count } = days[today]!;
    return (
      <section className="today-plan">
        <div className="plan-title">
          <h2>今日安排 · {label}</h2>
          <strong>{!items.length ? '休息日' : count === items.length ? '全部完成！' : count + ' / ' + items.length}</strong>
          <button onClick={onOpenWeek}>查看周课表 ›</button>
        </div>
        <div className="week-row chosen">{buttons(items, label)}</div>
      </section>
    );
  }
  const completed = days.reduce((sum, day) => sum + day.count, 0);
  const total = days.reduce((sum, day) => sum + day.items.length, 0);
  return (
    <section className="timetable" data-mode={mode}>
      <header>
        <strong>{modes[mode]} · {shortDate(days[0]!.key)} — {shortDate(days[6]!.key)}</strong>
        <h1>我的课程表</h1>
        <div><progress value={completed} max={total || 1} aria-label="本周进度" /> 本周完成 {completed} / {total}</div>
      </header>
      <div className="week-tools">
        <span>完成一项就点一下，打个勾吧！</span>
        <button type="button" onClick={() => window.print()}>打印课表</button>
      </div>
      <div className="week-switch">
        {days.map(({ key, label, count, items }, day) =>
          <button key={key} aria-pressed={day === selected} onClick={() => select(day)}>
            {day === today ? '今天' : label}<small>{items.length ? count + '/' + items.length : '休'}</small>
          </button>)}
      </div>
      <div className="week-board card">
        {days.map(({ key, label, items }, day) =>
          <div key={key} className={`week-row ${day === today ? 'current' : ''} ${selected === day ? 'chosen' : ''}`}>
            <b>{label}<small>{day === today ? '今天' : shortDate(key)}</small></b>
            <div className="day-items">{buttons(items, label)}</div>
          </div>)}
      </div>
      <p className="muted small">家长可在「头像 → 家长中心 → 课程安排」修改每周安排。</p>
    </section>
  );
}

export function WeekEditor() {
  const { profile, date, updateProfile } = useApp();
  const [day, setDay] = useState(dayIndex(date));
  const [mode, setMode] = useState(() => activeMode(profile));
  const [plans, setPlans] = useState(() => {
    const load = (key: Mode) => defaults.map((_, d) => tasks(profile, key, d));
    return { winter: load('winter'), summer: load('summer'), school: load('school') };
  });
  const [saved, setSaved] = useState(false);
  const weekday = (d: number) => weekdayLabel(addDays(date, d - dayIndex(date)));
  const row = plans[mode][day]!;
  const invalid = modeKeys.find(key => plans[key].some(dayError));
  const badDay = invalid ? plans[invalid].findIndex(dayError) : -1;
  function change(items: ScheduleItem[]) {
    setSaved(false);
    setPlans({ ...plans, [mode]: plans[mode].map((old, i) => i === day ? items : old) });
  }
  function update(index: number, patch: Partial<ScheduleItem>) {
    change(row.map((item, i) => i === index ? { ...item, ...patch } : item));
  }
  const clean = (key: Mode) => plans[key].map(items =>
    items.map(item => ({ ...item, name: item.name.trim() })).sort((a,b) => a.start.localeCompare(b.start)));
  return (
    <form className="card week-editor" onSubmit={e => {
      e.preventDefault();
      if (invalid) return;
      const schedules = { winter: clean('winter'), summer: clean('summer'), school: clean('school') };
      updateProfile(p => ({ ...p, scheduleMode: mode, schedules }));
      setPlans(schedules);
      setSaved(true);
    }}>
      <h2><Icon name="calendar" /> 我的课程表 · {profile.name}</h2>
      <p className="muted small">当前使用{modes[activeMode(profile)]}课表。三套安排分别保留，保存后启用所选课表，每周重复。</p>
      <select aria-label="选择课表" value={mode} onChange={e => {
        setMode(e.target.value as Mode);
        setSaved(false);
      }}>
        {modeKeys.map(key => <option key={key} value={key}>{modes[key]}</option>)}
      </select>
      <select aria-label="选择星期" value={day} onChange={e => setDay(Number(e.target.value))}>
        {defaults.map((_, d) => <option key={d} value={d}>{weekday(d)}</option>)}
      </select>
      <p className="small muted">保存时按开始时间排序。删完当天任务即为休息日，修改名称后需重新打勾。</p>
      <div className="edit-days">
        {row.map(({ key, name, start, end }, i) =>
          <div key={key} className="edit-task">
            <label>任务 {i + 1}
              <input maxLength={24} value={name} onChange={e => update(i, { name: e.target.value })} />
            </label>
            <label>开始<input type="time" value={start} onChange={e => update(i, { start: e.target.value })} /></label>
            <label>结束<input type="time" value={end} onChange={e => update(i, { end: e.target.value })} /></label>
            <button type="button" className="btn danger" aria-label={'移除任务 ' + (i + 1)}
              onClick={() => change(row.filter(item => item.key !== key))}>移除</button>
          </div>)}
        {!row.length && <p>🌿 休息日</p>}
      </div>
      <div className="row gap wrap">
        <button type="button" className="btn outline" onClick={() => change([...row, {
          key: 't' + Date.now().toString(36), name: '', start: '', end: '',
        }])}>＋ 添加任务</button>
        <button className="btn primary" disabled={!!invalid}>保存并启用{modes[mode]}课表</button>
      </div>
      <p role="status" className={invalid ? 'error-text' : 'muted'}>{invalid
        ? modes[invalid] + ' · ' + weekday(badDay) + ' ' + dayError(plans[invalid][badDay]!)
        : saved && '已保存'}</p>
    </form>
  );
}
