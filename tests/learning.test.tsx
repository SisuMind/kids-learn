import { GrowthView } from '../src/components/GrowthView';
import { removeProfile } from '../src/lib/storage';
import { today } from '../src/lib/date';
import { Timetable, WeekEditor } from '../src/components/Timetable';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { defaultCatalog } from '../src/data/defaultCatalog';
import { addPlayerTime, completeWatch, createInitialState, createProfile, getDay, STORAGE_KEY, watchThreshold } from '../src/lib/engine';
import { loadState, mergeProfiles, parseBackup, previousState, saveState, serializeBackup } from '../src/lib/storage';
import { AppProvider } from '../src/state/AppContext';
import { VideoLibrary } from '../src/components/VideoLibrary';

const date = '2026-12-27';
function mockStorage(raw?: string) {
  const data = new Map<string, string>();
  if (raw) data.set(STORAGE_KEY, raw);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  return data;
}
afterEach(() => vi.unstubAllGlobals());

describe('backup and recovery', () => {
  it('round trips v1 data and restores practice to old built-in episodes', () => {
    const state = createInitialState();
    state.catalogOverride = structuredClone(defaultCatalog);
    state.catalogOverride.videos[0]!.quiz = [];
    const restored = parseBackup(serializeBackup(state));
    expect(restored?.catalogOverride?.videos[0]?.quiz).toHaveLength(3);
    expect(restored?.activeProfileId).toBe(state.activeProfileId);
  });

  it('rejects unsupported or incomplete archives', () => {
    const state = createInitialState();
    for (const bad of [{version: 2}, {profiles: [null]}, {catalogOverride: {}},
      {profiles: [{...state.profiles[0], days: {bad: {}}}]}, {profiles: [state.profiles[0], state.profiles[0]]}]) {
      expect(parseBackup(JSON.stringify({...state, ...bad}))).toBeNull();
    }
  });

  it('retains a previous snapshot and avoids overwriting an unreadable save', () => {
    const data = mockStorage();
    const first = createInitialState();
    const initial = saveState(first, null);
    saveState(createInitialState(), initial.raw!);
    expect(previousState()?.activeProfileId).toBe(first.activeProfileId);
    data.set(STORAGE_KEY, 'broken');
    const recovered = loadState();
    expect(recovered.warning).toBeTruthy();
    expect(recovered.state.activeProfileId).toBe(first.activeProfileId);
    expect(data.get(STORAGE_KEY)).toBe('broken');
  });

  it('reports write failures and conflicts', () => {
    mockStorage('different tab');
    expect(saveState(createInitialState(), null).warning).toBeTruthy();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('quota'); } });
    expect(saveState(createInitialState(), null).warning).toBeTruthy();
  });

  it('adds only new child IDs without replacing local settings', () => {
    const current = createInitialState();
    const incoming = createInitialState();
    incoming.parentPinHash = 'different';
    const merged = mergeProfiles(current, incoming);
    expect(merged.profiles).toHaveLength(2);
    expect(merged.parentPinHash).toBe(current.parentPinHash);
    expect(mergeProfiles(merged, incoming)).toBe(merged);
  });
});

describe('learning screens', () => {
  it('renders the home page and exposes the quiz after watching', () => {
    const state = createInitialState();
    mockStorage(JSON.stringify(state));
    const home = renderToStaticMarkup(<App/>);
    expect(home).toContain('今日任务');
    expect(home).toContain('直接做小测');
    expect(home).toContain('3 道练习题');
    expect(home).not.toContain('存档异常');
    const profile = state.profiles[0]!;
    state.profiles[0] = completeWatch(profile, defaultCatalog.videos[0]!, profile.createdAt).profile;
    mockStorage(JSON.stringify(state));
    expect(renderToStaticMarkup(<App/>)).toContain('看完啦，来试试小测');
  });

  it('lists imported videos with no collection', () => {
    const state = createInitialState();
    state.catalogOverride = {...defaultCatalog, collections: [], videos: [{...defaultCatalog.videos[0]!, collectionIds: [], title: '单集测试'}]};
    mockStorage(JSON.stringify(state));
    const page = renderToStaticMarkup(<AppProvider><VideoLibrary onOpenVideo={() => {}}/></AppProvider>);
    expect(page).toContain('单集测试');
  });

  it('provides three valid questions per episode with no duplicate prompts', () => {
    for (const v of defaultCatalog.videos) {
      expect(v.quiz).toHaveLength(3);
      expect(new Set(v.quiz.map(q => q.prompt)).size).toBe(3);
      for (const q of v.quiz) {
        expect(q.options[q.answerIndex]).toBeTruthy();
        expect(new Set(q.options).size).toBe(3);
      }
    }
  });

  it('limits player time per date and leaves stars unchanged', () => {
    const child = createProfile('小宝','fox',date);
    expect(addPlayerTime(child, date, 60)).toBe(child);
    child.settings.dailyMinutes = 10;
    const timed = addPlayerTime(addPlayerTime(child,date,500),date,150);
    expect(getDay(timed,date).playerSeconds).toBe(600);
    expect(getDay(timed,date).starsEarned).toBe(0);
    expect(getDay(timed,'2026-12-28').playerSeconds).toBeUndefined();
    expect(watchThreshold(120)).toBe(96);
    expect(watchThreshold()).toBe(15);
  });
});

it('adds the forest course once to v2 backups without resetting local settings', () => {
  const state = createInitialState();
  const old = structuredClone(defaultCatalog);
  old.version = 2;
  old.collections = old.collections.filter(c => c.id !== 'course-green-forest');
  old.videos = old.videos.filter(v => !v.collectionIds.includes('course-green-forest'));
  old.collections[0]!.sequential = false;
  old.videos.push({...old.videos[0]!, id: 'local', visibility: 'private', collectionIds: []});
  state.catalogOverride = old;
  const restored = parseBackup(serializeBackup(state))!;
  const catalog = parseBackup(serializeBackup(restored))!.catalogOverride!;
  expect(catalog.videos).toHaveLength(old.videos.length + 24);
  expect(catalog.collections.filter(c => c.id === 'course-green-forest')).toHaveLength(1);
  expect(catalog.collections[0]!.sequential).toBe(false);
  expect(catalog.videos.find(v => v.id === 'local')?.visibility).toBe('private');
});

describe('timetable', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('shows Monday through Sunday across New Year and starts with 28 activities', () => {
    vi.useFakeTimers().setSystemTime(new Date(2027, 0, 3, 12));
    mockStorage();
    const html = renderToStaticMarkup(<AppProvider><Timetable /></AppProvider>);
    expect(html).toContain('12/28 — 01/03');
    expect(html).toContain('本周完成 0 / 28');
    expect(html.match(/看动画片<\/span>/g)).toHaveLength(4);
  });

  it('loads parent edits but only counts matching activities in the current week', () => {
    vi.useFakeTimers().setSystemTime(new Date(2026, 11, 28, 12));
    const state = createInitialState();
    const child = state.profiles[0]!;
    child.weeklyPlan = [['亲子读经', '练习书法', '画画', '跳绳']];
    child.weekChecks = {
      '2026-12-21:0': '亲子读经',
      '2026-12-28:0': '亲子读经',
      '2026-12-28:1': '练写五个字',
    };
    mockStorage(serializeBackup(state));
    const html = renderToStaticMarkup(<AppProvider><Timetable /><WeekEditor /></AppProvider>);
    expect(html).toContain('本周完成 1 / 28');
    expect(html).toContain('练习书法</span>');
    expect(html).toContain('value="亲子读经"');
  });
});

it.each(['summer', 'school'] as const)('shares %s tasks between home and week, keeping winter checks separate', mode => {
  const state = createInitialState();
  const child = state.profiles[0]!;
  child.scheduleMode = mode;
  const date = today();
  child[mode === 'summer' ? 'summerPlan' : 'schoolPlan'] = Array.from({length: 7}, () => ['晨读', '拼图']);
  child.weekChecks = { [date + ':0']: '晨读', [mode + ':' + date + ':1']: '拼图' };
  mockStorage(serializeBackup(state));
  const home = renderToStaticMarkup(<App />);
  expect(home).toContain('今日安排');
  expect(home).toContain('拼图');
  expect(home).toContain('1 / 4');
  const growth = renderToStaticMarkup(<AppProvider><GrowthView /></AppProvider>);
  expect(growth).toContain('拼图已完成');
  expect(growth).toContain('晨读未完成');
  const week = renderToStaticMarkup(<AppProvider><Timetable /></AppProvider>);
  expect(week).toContain('本周完成 1 / 28');
  expect(week).toContain(mode === 'summer' ? '傍晚活动' : '睡前时光');
});

it('protects the last profile, preserves siblings and switches only when needed', () => {
  const state = createInitialState();
  const first = state.activeProfileId;
  expect(removeProfile(state, first)).toBe(state);
  const sibling = createProfile('妹妹', 'owl', date);
  state.profiles.push(sibling);
  expect(removeProfile(state, 'missing')).toBe(state);
  expect(removeProfile(state, sibling.id).activeProfileId).toBe(first);
  const next = removeProfile(state, first);
  expect(next.activeProfileId).toBe(sibling.id);
  expect(next.profiles).toEqual([sibling]);
  expect(parseBackup(serializeBackup(next))?.profiles.map(p => p.id)).toEqual([sibling.id]);
});

it('keeps three primary tabs and a growth shortcut', () => {
  mockStorage();
  const html = renderToStaticMarkup(<App />);
  expect(html.match(/class="tab[ "]/g)).toHaveLength(3);
  expect(html).toContain('我的成长');
});
