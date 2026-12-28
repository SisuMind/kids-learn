import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '../src/data/defaultCatalog';
import { bilibiliEmbedUrl, parseVideoUrl } from '../src/lib/urlParser';
import {
  availableStars,
  courseProgress,
  growthStats,
  isUnlocked,
  nextEpisode,
  chooseDailyTasks,
  completeWatch,
  createProfile,
  decayPet,
  feedPet,
  hashPin,
  petStage,
  settleQuiz,
  sharedCatalog,
  streakInfo,
} from '../src/lib/engine';

const D = '2026-12-26';
const video = defaultCatalog.videos[0]!;
const quizVideo = {
  ...video,
  id: 'v-quiz-fixture',
  quiz: [
    { id: 'q1', type: 'single' as const, prompt: '1+1=?', options: ['2', '3'], answerIndex: 0 },
    { id: 'q2', type: 'boolean' as const, prompt: '天空是蓝的', options: ['对', '错'], answerIndex: 0 },
    { id: 'q3', type: 'single' as const, prompt: '猫会喵', options: ['对', '错'], answerIndex: 0 },
  ],
};

describe('parseVideoUrl', () => {
  it('parses YouTube watch, short, embed and nocookie links', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=0kMUybkY3oc',
      'youtu.be/0kMUybkY3oc',
      'https://www.youtube.com/shorts/0kMUybkY3oc',
      'https://www.youtube.com/embed/0kMUybkY3oc',
      'https://www.youtube-nocookie.com/embed/0kMUybkY3oc',
    ]) {
      const r = parseVideoUrl(url);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.value.provider).toBe('youtube');
        expect(r.value.videoId).toBe('0kMUybkY3oc');
        expect(r.value.embedUrl).toContain('youtube-nocookie.com/embed/0kMUybkY3oc');
      }
    }
  });

  it('keeps YouTube playlist ID for full-course playback', () => {
    const r = parseVideoUrl('https://www.youtube.com/watch?v=EQ-FAk23sEA&list=PLTYeDakuqA39prNuchJBq9knaWEV6Kh1C');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.videoId).toBe('EQ-FAk23sEA');
      expect(r.value.playlistId).toBe('PLTYeDakuqA39prNuchJBq9knaWEV6Kh1C');
      expect(r.value.embedUrl).toContain('list=PLTYeDakuqA39prNuchJBq9knaWEV6Kh1C');
      expect(r.value.sourceUrl).toContain('list=PLTYeDakuqA39prNuchJBq9knaWEV6Kh1C');
    }
  });

  it('parses Bilibili BV and rejects b23.tv / unsupported hosts', () => {
    const ok = parseVideoUrl('https://www.bilibili.com/video/BV1cE411N7Hi');
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.value.embedUrl).toContain('danmaku=0');
    expect(parseVideoUrl('https://b23.tv/abc').ok).toBe(false);
    expect(parseVideoUrl('https://vimeo.com/12345').ok).toBe(false);
    expect(parseVideoUrl('javascript:alert(1)').ok).toBe(false);
  });
});

describe('stars and anti-farming', () => {
  it('records viewing once without a monetary reward', () => {
    let p = createProfile('测试', 'fox', D);
    const first = completeWatch(p, video, D);
    expect(first.awardedStars).toBe(0);
    expect(availableStars(first.profile)).toBe(0);
    const second = completeWatch(first.profile, video, D);
    expect(second.awardedStars).toBe(0);
    expect(availableStars(second.profile)).toBe(0);
    expect(second.profile.videos[video.id]?.times).toBe(1);
  });

  it('awards quiz bonus only on improvement, max 3 stars per video', () => {
    let p = completeWatch(createProfile('测试', 'fox', D), video, D).profile;
    const allWrong = Array(quizVideo.quiz.length).fill(99);
    const r1 = settleQuiz(p, quizVideo, allWrong, D)!;
    expect(r1.result.score).toBe(0);
    expect(r1.result.awardedStars).toBe(0);
    expect(r1.profile.wrongQueue.length).toBe(quizVideo.quiz.length);

    const allRight = quizVideo.quiz.map((q) => q.answerIndex);
    const r2 = settleQuiz(r1.profile, quizVideo, allRight, D)!;
    expect(r2.result.score).toBe(100);
    expect(r2.result.awardedStars).toBe(3);
    expect(availableStars(r2.profile)).toBe(3);
    expect(r2.profile.wrongQueue.length).toBe(0);

    const again = settleQuiz(r2.profile, quizVideo, allRight, D)!;
    expect(again.result.awardedStars).toBe(0);
    expect(availableStars(again.profile)).toBe(3);
  });

  it('respects daily star cap', () => {
    let p = createProfile('测试', 'fox', D);
    p = { ...p, settings: { ...p.settings, dailyStarCap: 1 } };
    const w = completeWatch(p, quizVideo, D);
    expect(w.awardedStars).toBe(0);
    const q = settleQuiz(w.profile, quizVideo, quizVideo.quiz.map((x) => x.answerIndex), D)!;
    expect(q.result.awardedStars).toBe(1);
    expect(availableStars(q.profile)).toBe(1);
  });

  it('chooses deterministic daily tasks respecting settings', () => {
    const p = createProfile('测试', 'fox', D);
    expect(chooseDailyTasks(p, defaultCatalog, D)).toEqual(chooseDailyTasks(p, defaultCatalog, D));
    expect(chooseDailyTasks(p, defaultCatalog, D).watch.length).toBe(2);
  });
});

describe('pet and growth', () => {
  it('decays once per calendar day with a floor and never dies', () => {
    const p = createProfile('测试', 'fox', D);
    const after = decayPet(p.pet, '2027-02-01');
    expect(after.water).toBeGreaterThanOrEqual(5);
    expect(after.food).toBeGreaterThanOrEqual(5);
    expect(after.mood).toBeGreaterThanOrEqual(10);
    expect(after.lastDecayDate).toBe('2027-02-01');
  });

  it('spends stars on food and advances stage', () => {
    let p = createProfile('测试', 'fox', D);
    p = settleQuiz(p,quizVideo,[0,1,1],D)!.profile;
    const water = defaultCatalog.shop.find((s) => s.id === 'water')!;
    const fed = feedPet(p, water, D);
    expect(fed.ok).toBe(true);
    expect(availableStars(fed.profile)).toBe(0);
    expect(fed.profile.pet.careCount).toBe(1);
    const failed = feedPet(fed.profile, water, D);
    expect(failed.ok).toBe(false);
    expect(petStage(25).name).toBe('守护兽');
  });

  it('computes streaks and PIN hash', () => {
    expect(streakInfo(['2026-12-24', '2026-12-25', '2026-12-26'], D)).toEqual({ current: 3, longest: 3 });
    expect(hashPin('1234')).toBe(hashPin('1234'));
    expect(hashPin('1234')).not.toBe(hashPin('4321'));
  });

  it('keeps private videos out of the shared catalog export', () => {
    const courseId = defaultCatalog.collections[0]!.id;
    const withPrivate = {
      ...defaultCatalog,
      videos: [...defaultCatalog.videos, { ...video, id: 'v-secret', visibility: 'private' as const, collectionIds: [courseId] }],
      collections: defaultCatalog.collections.map((c) => c.id === courseId ? { ...c, videoIds: [...c.videoIds, 'v-secret'] } : c),
    };
    const shared = sharedCatalog(withPrivate);
    expect(shared.videos.some((v) => v.id === 'v-secret')).toBe(false);
    expect(shared.collections.find((c) => c.id === courseId)?.videoIds).not.toContain('v-secret');
    expect(shared.videos.length).toBe(defaultCatalog.videos.length);
  });

  it('keeps catalog collections consistent and courses sequential', () => {
    const ids = new Set(defaultCatalog.videos.map((v) => v.id));
    const catIds = new Set(defaultCatalog.categories.map((c) => c.id));
    for (const v of defaultCatalog.videos) {
      expect(catIds.has(v.categoryId)).toBe(true);
      for (const cId of v.collectionIds) {
        expect(defaultCatalog.collections.some((c) => c.id === cId)).toBe(true);
      }
    }
    for (const c of defaultCatalog.collections) {
      expect(c.sequential).toBe(true);
      for (const id of c.videoIds) expect(ids.has(id)).toBe(true);
    }
    const sizes = defaultCatalog.collections.map((c) => c.videoIds.length);
    expect(sizes[0]).toBe(43);
    expect(sizes[1]).toBe(7);
    expect(sizes[2]).toBeGreaterThanOrEqual(15);
    for (const course of defaultCatalog.collections) {
      const first = defaultCatalog.videos.find(v => v.id === course.videoIds[0])!;
      if (first.provider === 'youtube') expect(course.playlistId).toBeTruthy();
      else expect(course.playlistId).toBeUndefined();
    }
    expect(defaultCatalog.videos.some((v) => v.playlistId)).toBe(false);
  });

  it('unlocks sequential episodes one at a time', () => {
    const course = defaultCatalog.collections[0]!;
    const first = defaultCatalog.videos.find((v) => v.id === course.videoIds[0])!;
    const second = defaultCatalog.videos.find((v) => v.id === course.videoIds[1])!;
    const profile = createProfile('测试', 'fox', D);
    expect(isUnlocked(profile, defaultCatalog, first)).toBe(true);
    expect(isUnlocked(profile, defaultCatalog, second)).toBe(false);
    expect(courseProgress(profile, course)).toEqual({ completed: 0, total: course.videoIds.length });

    const afterFirst = completeWatch(profile, first, D).profile;
    expect(isUnlocked(afterFirst, defaultCatalog, second)).toBe(true);
    expect(nextEpisode(defaultCatalog, first)?.id).toBe(second.id);
    expect(courseProgress(afterFirst, course).completed).toBe(1);

    expect(chooseDailyTasks(afterFirst, defaultCatalog, D)).toEqual(chooseDailyTasks(profile, defaultCatalog, D));
    afterFirst.settings.videosPerDay = defaultCatalog.collections.length;
    const tasks = chooseDailyTasks(afterFirst, defaultCatalog, '2026-12-27');
    expect(tasks.watch).toContain(second.id);
    expect(tasks.watch).not.toContain(course.videoIds[2]);
  });
});

describe('daily plan stability', () => {
  it('retains the planned quiz and both completed steps after reload', () => {
    const catalog = { ...defaultCatalog, collections: [], videos: [quizVideo] };
    const initial = createProfile('测试', 'fox', D);
    const plan = { watch: [quizVideo.id], quiz: [quizVideo.id] };
    const watched = completeWatch(initial, quizVideo, D).profile;
    expect(chooseDailyTasks(watched, catalog, D)).toEqual(plan);
    const finished = settleQuiz(watched, quizVideo, [0, 0, 0], D)!.profile;
    expect(chooseDailyTasks(JSON.parse(JSON.stringify(finished)), catalog, D)).toEqual(plan);
    expect(finished.days[D]?.watchedVideoIds).toEqual(plan.watch);
    expect(finished.days[D]?.quizVideoIds).toEqual(plan.quiz);
  });

  it('keeps the same plan through extra episodes and advances past them tomorrow', () => {
    const initial = createProfile('测试', 'fox', D);
    const plan = chooseDailyTasks(initial, defaultCatalog, D);
    let p = initial;
    for (const id of [...plan.watch, nextEpisode(defaultCatalog, video)!.id]) {
      p = completeWatch(p, defaultCatalog.videos.find((v) => v.id === id)!, D).profile;
    }
    expect(chooseDailyTasks(p, defaultCatalog, D)).toEqual(plan);
    const tomorrow = chooseDailyTasks(p, defaultCatalog, '2026-12-27');
    expect(tomorrow.watch[0]).toBe(defaultCatalog.collections[2]!.videoIds[0]);
    p.settings.videosPerDay = defaultCatalog.collections.length;
    expect(chooseDailyTasks(p, defaultCatalog, '2026-12-27').watch)
      .toContain(defaultCatalog.collections[0]!.videoIds[2]);
  });

  it('preserves replay order today and prioritizes fewer views tomorrow', () => {
    const catalog = { ...defaultCatalog, collections: [], videos: [video, quizVideo] };
    let p = createProfile('测试', 'fox', D);
    p.settings.videosPerDay = 1;
    for (const v of catalog.videos) p = completeWatch(p, v, '2026-12-25').profile;
    p = completeWatch(p, video, D).profile;
    expect(chooseDailyTasks(p, catalog, D).watch).toEqual([video.id]);
    expect(chooseDailyTasks(p, catalog, '2026-12-27').watch).toEqual([quizVideo.id]);
  });
});

describe('绿色大森林', () => {
  it('maps all 24 ordered episodes to distinct Bilibili pages and progress IDs', () => {
    const course = defaultCatalog.collections.find(c => c.id === 'course-green-forest')!;
    expect(course.categoryId).toBe('english');
    expect(new Set(course.videoIds).size).toBe(24);
    expect(course.videoIds).toHaveLength(24);
    let child = createProfile('测试', 'fox', D);
    for (const [index, id] of course.videoIds.entries()) {
      const page = index + 1;
      const video = defaultCatalog.videos.find(v => v.id === id)!;
      expect(video).toMatchObject({ provider: 'bilibili', videoId: 'BV1VxSszKEVR', bilibiliPage: page, episode: page, categoryId: 'english' });
      expect(video.quiz[0]!.prompt).toContain('英语');
      const url = 'https://www.bilibili.com/video/BV1VxSszKEVR';
      const parsed = parseVideoUrl(url + '/?vd_source=test' + (index ? '&p=' + page : ''));
      if (!parsed.ok) throw new Error(parsed.error);
      expect(parsed.value.sourceUrl).toBe(url + (index ? '?p=' + page : ''));
      expect(parsed.value.embedUrl).toBe(bilibiliEmbedUrl(video.videoId, video.bilibiliPage));
      const params = new URL(parsed.value.embedUrl).searchParams;
      expect(params.get('p')).toBe(String(page));
      expect(params.get('autoplay')).toBe('0');
      expect(params.get('muted')).toBe('0');
      expect(params.get('poster')).toBe('1');
      const retry = new URL(bilibiliEmbedUrl(video.videoId, page, true));
      expect(retry.origin).toBe('https://player.bilibili.com');
      expect(retry.searchParams.get('p')).toBe(String(page));
      expect(retry.searchParams.get('autoplay')).toBe('1');
      expect(retry.searchParams.get('muted')).toBe('1');
      expect(retry.searchParams.get('poster')).toBe('0');
      expect(params.has('page')).toBe(false);
      expect(isUnlocked(child, defaultCatalog, video)).toBe(true);
      const next = nextEpisode(defaultCatalog, video);
      expect(next?.id).toBe(course.videoIds[index + 1]);
      if (next) expect(isUnlocked(child, defaultCatalog, next)).toBe(false);
      child = completeWatch(child, video, D).profile;
    }
  });

  it('rejects invalid Bilibili page numbers', () => {
    for (const page of ['0', '-1', '2.5', 'abc', '9007199254740992']) {
      expect(parseVideoUrl('https://www.bilibili.com/video/BV1VxSszKEVR/?p=' + page).ok).toBe(false);
    }
  });
});

it('separates quiz scores from viewing locks and rewards a due correction once a day', () => {
  const initial = createProfile('A','fox',D);
  const test = {...quizVideo,id:video.id};
  const first = settleQuiz(initial,test,[0,0,1],D)!;
  expect(first.result.awardedStars).toBe(2);
  expect(first.profile.videos[video.id]!.times).toBe(0);
  const stats = growthStats(first.profile, defaultCatalog, D);
  expect(stats.watchedUnique).toBe(0);
  expect(stats.categories.find(c=>c.id===video.categoryId)?.watched).toBe(0);
  expect(isUnlocked(first.profile,defaultCatalog,nextEpisode(defaultCatalog,video)!)).toBe(false);
  expect(chooseDailyTasks(first.profile,defaultCatalog,D).watch).toContain(video.id);
  const wrong = settleQuiz(first.profile,quizVideo,[1,1,1],D)!;
  const tomorrow='2026-12-27';
  const fixed=settleQuiz(wrong.profile,test,[0,0,0],tomorrow)!;
  expect(fixed.result.awardedStars).toBe(2);
  expect(settleQuiz(fixed.profile,test,[0,0,0],tomorrow)!.result.awardedStars).toBe(0);
  expect(settleQuiz(fixed.profile,quizVideo,[0,0,0],tomorrow)!.result.awardedStars).toBe(3);
  expect(completeWatch(fixed.profile,video,tomorrow).profile.videos[video.id]!.times).toBe(1);
});
