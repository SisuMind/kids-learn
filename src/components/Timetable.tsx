import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { addDays, weekdayLabel } from '../lib/date';
import { activeMode, dayIndex, defaults, modeKeys, modes, schedules, scheduleWeek, tasks, type Mode } from '../lib/schedule';
import { Icon } from './Icons';
import '../styles/week.css';

const shortDate = (date: string) => date.slice(5).replace('-', '/');

export function Timetable({ onOpenWeek }: { onOpenWeek?: () => void }) {
  const { date, profile, updateProfile } = useApp();
  const { days, slots, mode, today } = scheduleWeek(profile, date);
  const [selected, select] = useState(today);
  function buttons(items: typeof days[number]['items'], label: string) {
    return items.map(({ name, id, done }, i) =>
      <button key={id} aria-pressed={done} aria-label={label + ' ' + slots[i]![1] + ' ' + name}
        onClick={() => updateProfile(p => ({
          ...p, weekChecks: { ...p.weekChecks, [id]: done ? '' : name },
        }))}>
        <span><small>{slots[i]!.join(' ')}</small>{name}</span>
        <i>{done && <Icon name="check" size={17} />}</i>
      </button>);
  }

  if (onOpenWeek) {
    const { items, label, count } = days[today]!;
    return (
      <section className="today-plan">
        <div className="plan-title">
          <h2>今日安排 · {label}</h2>
          <strong>{count === items.length ? '全部完成！' : count + ' / ' + items.length}</strong>
          <button onClick={onOpenWeek}>查看周课表 ›</button>
        </div>
        <div className="week-row chosen">{buttons(items, label)}</div>
      </section>
    );
  }
  const completed = days.reduce((sum, day) => sum + day.count, 0);
  const total = days.length * slots.length;
  return (
    <section className="timetable" data-mode={mode}>
      <header>
        <strong>{modes[mode]} · {shortDate(days[0]!.key)} — {shortDate(days[6]!.key)}</strong>
        <h1>我的课程表</h1>
        <div><progress value={completed} max={total} aria-label="本周进度" /> 本周完成 {completed} / {total}</div>
      </header>
      <div className="week-tools">
        <span>完成一项就点一下，打个勾吧！</span>
        <button type="button" onClick={() => window.print()}>打印课表</button>
      </div>
      <div className="week-switch">
        {days.map(({ key, label, count }, day) =>
          <button key={key} aria-pressed={day === selected} onClick={() => select(day)}>
            {day === today ? '今天' : label}<small>{count}/{slots.length}</small>
          </button>)}
      </div>
      <div className="week-board card">
        <div className="week-row week-head">
          <b>星期</b>
          {slots.map(([icon, name, time]) => <b key={name}>{icon} {name}<small>{time}</small></b>)}
        </div>
        {days.map(({ key, label, items }, day) =>
          <div key={key} className={`week-row ${day === today ? 'current' : ''} ${selected === day ? 'chosen' : ''}`}>
            <b>{label}<small>{day === today ? '今天' : shortDate(key)}</small></b>
            {buttons(items, label)}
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
  const invalid = modeKeys.find(key => plans[key].some(row => row.some(v => !v.trim())));
  const clean = (key: Mode) => plans[key].map(row => row.map(value => value.trim()));
  return (
    <form className="card week-editor" onSubmit={e => {
      e.preventDefault();
      if (invalid) return;
      updateProfile(p => ({
        ...p, scheduleMode: mode, weeklyPlan: clean('winter'),
        summerPlan: clean('summer'), schoolPlan: clean('school'),
      }));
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
      <div>
        {schedules[mode].slots.map(([icon, name, time], i) =>
          <label key={name}>{icon} {name} · {time}
            <input maxLength={16} value={plans[mode][day]![i]} onChange={e => {
              setSaved(false);
              const next = [...plans[mode]];
              next[day] = [...next[day]!];
              next[day]![i] = e.target.value;
              setPlans({ ...plans, [mode]: next });
            }} />
          </label>)}
      </div>
      <button className="btn primary" disabled={!!invalid}>保存并启用{modes[mode]}课表</button>
      <span role="status">{invalid
        ? ' 请填完' + modes[invalid] + weekday(plans[invalid].findIndex(row => row.some(v => !v.trim()))) + '的任务'
        : saved && ' 已保存'}</span>
    </form>
  );
}
