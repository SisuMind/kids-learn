import { addDays, toUTC, weekdayLabel } from '../lib/date';
import type { Profile, ScheduleItem } from '../types';
const slots = [
  ['📖', '晨间读经', '09:00–09:15'],
  ['✏️', '专心学习', '09:30–10:00'],
  ['🎨', '午后休闲', '14:30–14:50'],
  ['🌲', '户外活动', '15:30–16:30'],
];
export const defaults = [
  ['读经一小段', '练写五个字', '看动画片', '公园散步'],
  ['跟读新段落', '口算十道题', '折纸飞机', '去放飞机'],
  ['读经找生字', '英语听说', '看动画片', '跳绳游戏'],
  ['复读前三段', '绘本阅读', '画冬天的树', '寻找常青树'],
  ['读经一小段', '数学拼图', '看动画片', '和家人踢球'],
  ['亲子轮流读经', '讲一个故事', '做小手工', '自然探险'],
  ['温习本周经文', '分享本周所学', '看动画片', '全家去散步'],
];

export const modes = { winter: '寒假', summer: '暑假', school: '上学期间' };
export type Mode = keyof typeof modes;
export const modeKeys = Object.keys(modes) as Mode[];
const summerSlots = [...slots.slice(0, 3), ['🌳', '傍晚活动', '17:30–18:30']];
const schoolSlots = [
  ['📖', '晨间读经', '07:00–07:10'],
  ['🎒', '放学复习', '16:30–17:00'],
  ['⚽', '运动时间', '17:10–17:50'],
  ['🌙', '睡前时光', '20:00–20:20'],
];
export const schedules = {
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

export function activeMode(profile: Profile): Mode {
  return modeKeys.find(key => key === profile.scheduleMode) ?? 'winter';
}

const clock = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
export function dayError(row: ScheduleItem[]) {
  const sorted = [...row].sort((a, b) => a.start.localeCompare(b.start));
  for (const [i, item] of sorted.entries()) {
    if (!item.name.trim()) return '请填写任务名';
    if (!clock.test(item.start) || !clock.test(item.end) || item.start >= item.end) return '结束时间必须晚于开始时间';
    if (i && item.start < sorted[i - 1]!.end) return '任务时间有重叠';
  }
  return '';
}

export function validSchedules(data: Profile['schedules']) {
  if (data === undefined) return true;
  return !!data && typeof data === 'object' && !Array.isArray(data) &&
    Object.entries(data).every(([key, rows]) => modeKeys.includes(key as Mode) &&
      Array.isArray(rows) && rows.length === 7 && rows.every(row =>
        Array.isArray(row) && row.every(item => item && typeof item.key === 'string' &&
          /^[a-zA-Z0-9_-]+$/.test(item.key) && typeof item.name === 'string' &&
          typeof item.start === 'string' && typeof item.end === 'string') &&
        new Set(row.map(item => item.key)).size === row.length && !dayError(row)));
}

export function recommend(items: (ScheduleItem & { done: boolean })[], time: string) {
  const pending = items.filter(item => !item.done);
  const current = pending.find(item => item.start <= time && time < item.end);
  if (current) return { item: current, label: '现在' };
  const next = pending.find(item => item.start > time);
  if (next) return { item: next, label: '接下来' };
  if (pending[0]) return { item: pending[0], label: '待完成' };
}

export function tasks(profile: Profile, mode: Mode, day: number) {
  const custom = profile.schedules?.[mode]?.[day];
  if (custom) return [...custom].sort((a, b) => a.start.localeCompare(b.start));
  const { defaults, field } = schedules[mode];
  const plan = profile[field];
  return defaults[day]!.map((fallback, i) => {
    const value = plan?.[day]?.[i];
    const name = typeof value === 'string' && value.trim() ? value : fallback;
    const [start, end] = schedules[mode].slots[i]![2]!.split('–');
    return { name, key: String(i), start: start!, end: end! };
  });
}

export const dayIndex = (date: string) => (new Date(toUTC(date)).getUTCDay() + 6) % 7;

export function scheduleWeek(profile: Profile, date: string) {
  const mode = activeMode(profile);
  const { defaults } = schedules[mode];
  const today = dayIndex(date);
  const days = defaults.map((_, day) => {
    const key = addDays(date, day - today);
    const items = tasks(profile, mode, day).map(item => {
      // Preserve the original winter check keys from existing profiles.
      const id = (mode === 'winter' ? '' : mode + ':') + key + ':' + item.key;
      return { ...item, id, done: profile.weekChecks?.[id] === item.name };
    });
    return { key, items, label: weekdayLabel(key), count: items.filter(item => item.done).length };
  });
  return { days, mode, today };
}
