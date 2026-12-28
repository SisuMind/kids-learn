import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { addDays, toUTC, weekdayLabel } from '../lib/date';
import type { Profile } from '../types';
import { Icon } from './Icons';
import '../styles/week.css';

const slots = [
  ['📖', '晨间读经', '09:00–09:15'],
  ['✏️', '专心学习', '09:30–10:00'],
  ['🎨', '午后休闲', '14:30–14:50'],
  ['🌲', '户外活动', '15:30–16:30'],
];
const defaults = [
  ['读经一小段', '练写五个字', '看动画片', '公园散步'],
  ['跟读新段落', '口算十道题', '折纸飞机', '去放飞机'],
  ['读经找生字', '英语听说', '看动画片', '跳绳游戏'],
  ['复读前三段', '绘本阅读', '画冬天的树', '寻找常青树'],
  ['读经一小段', '数学拼图', '看动画片', '和家人踢球'],
  ['亲子轮流读经', '讲一个故事', '做小手工', '自然探险'],
  ['温习本周经文', '分享本周所学', '看动画片', '全家去散步'],
];

const modes = { winter: '寒假', summer: '暑假', school: '上学期间' };
type Mode = keyof typeof modes;
const modeKeys = Object.keys(modes) as Mode[];
const summerSlots = [...slots.slice(0, 3), ['🌳', '傍晚活动', '17:30–18:30']];
const schoolSlots = [
  ['📖', '晨间读经', '07:00–07:10'],
  ['🎒', '放学复习', '16:30–17:00'],
  ['⚽', '运动时间', '17:10–17:50'],
  ['🌙', '睡前时光', '20:00–20:20'],
];
const schedules = {
  winter: { slots, defaults, field: 'weeklyPlan' },
  summer: {
    slots: summerSlots, field: 'summerPlan',
    defaults: defaults.map(([read, study], i) => [
      read!, study!,
      ['看动画片', '做水果沙拉', '看动画片', '画夏日荷塘', '看动画片', '折小纸船', '看动画片'][i]!,
      ['树荫下散步', '骑自行车', '亲子游泳', '观察小虫', '玩飞盘', '公园探险', '全家散步'][i]!,
    ]),
  },
  school: {
    slots: schoolSlots, field: 'schoolPlan',
    defaults: [
      ['读经一小段', '复习生字', '跳绳', '亲子阅读'],
      ['跟读新段落', '数学练习', '踢球', '听故事'],
      ['读经找生字', '英语跟读', '散步', '看绘本'],
      ['复读前三段', '整理错题', '拍球', '讲故事'],
      ['读经一小段', '整理书包', '骑自行车', '自由阅读'],
      ['亲子轮流读经', '趣味拼图', '亲子运动', '看绘本'],
      ['温习本周经文', '准备新一周', '全家散步', '分享本周趣事'],
    ],
  },
} as const;

function activeMode(profile: Profile): Mode {
  return modeKeys.find(key => key === profile.scheduleMode) ?? 'winter';
}

function tasks(profile: Profile, mode: Mode, day: number) {
  const { defaults, field } = schedules[mode];
  const plan = profile[field];
  return defaults[day]!.map((fallback, i) => {
    const value = plan?.[day]?.[i];
    return typeof value === 'string' && value.trim() ? value : fallback;
  });
}

const dayIndex = (date: string) => (new Date(toUTC(date)).getUTCDay() + 6) % 7;
const shortDate = (date: string) => date.slice(5).replace('-', '/');

export function Timetable({ onOpenWeek }: { onOpenWeek?: () => void }) {
  const { date, profile, updateProfile } = useApp();
  const mode = activeMode(profile);
  const { slots, defaults } = schedules[mode];
  const today = dayIndex(date);
  const [selected, select] = useState(today);
  const days = defaults.map((_, day) => {
    const key = addDays(date, day - today);
    const items = tasks(profile, mode, day).map((name, i) => {
      // Preserve the original winter check keys from existing profiles.
      const id = (mode === 'winter' ? '' : mode + ':') + key + ':' + i;
      return { name, id, done: profile.weekChecks?.[id] === name };
    });
    return { key, items, label: weekdayLabel(key), count: items.filter(item => item.done).length };
  });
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
      <p className="muted small">家长可在「家长 → 孩子与任务」修改每周安排。</p>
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
