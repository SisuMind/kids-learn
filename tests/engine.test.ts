import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '../src/data/defaultCatalog';
import { parseVideoUrl } from '../src/lib/urlParser';
import {
  availableStars,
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
  it('awards 1 star for first watch and repeats give 0', () => {
    let p = createProfile('测试', 'fox', D);
    const first = completeWatch(p, video, D);
    expect(first.awardedStars).toBe(1);
    expect(availableStars(first.profile)).toBe(1);
    const second = completeWatch(first.profile, video, D);
    expect(second.awardedStars).toBe(0);
    expect(availableStars(second.profile)).toBe(1);
  });

  it('awards quiz bonus only on improvement, max 3 stars per video', () => {
    let p = completeWatch(createProfile('测试', 'fox', D), video, D).profile;
    const allWrong = Array(video.quiz.length).fill(99);
    const r1 = settleQuiz(p, video, allWrong, D)!;
    expect(r1.result.score).toBe(0);
    expect(r1.result.awardedStars).toBe(0);
    expect(r1.profile.wrongQueue.length).toBe(video.quiz.length);

    const allRight = video.quiz.map((q) => q.answerIndex);
    const r2 = settleQuiz(r1.profile, video, allRight, D)!;
    expect(r2.result.score).toBe(100);
    expect(r2.result.awardedStars).toBe(2);
    expect(availableStars(r2.profile)).toBe(3);
    expect(r2.profile.wrongQueue.length).toBe(0);

    const again = settleQuiz(r2.profile, video, allRight, D)!;
    expect(again.result.awardedStars).toBe(0);
    expect(availableStars(again.profile)).toBe(3);
  });

  it('respects daily star cap', () => {
    let p = createProfile('测试', 'fox', D);
    p = { ...p, settings: { ...p.settings, dailyStarCap: 1 } };
    const w = completeWatch(p, video, D);
    expect(w.awardedStars).toBe(1);
    const q = settleQuiz(w.profile, video, video.quiz.map((x) => x.answerIndex), D)!;
    expect(q.result.awardedStars).toBe(0);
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
    p = completeWatch(p, video, D).profile;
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
    const withPrivate = {
      ...defaultCatalog,
      videos: [...defaultCatalog.videos, { ...video, id: 'v-secret', visibility: 'private' as const, collectionIds: ['greetings'] }],
      collections: defaultCatalog.collections.map((c) => c.id === 'greetings' ? { ...c, videoIds: [...c.videoIds, 'v-secret'] } : c),
    };
    const shared = sharedCatalog(withPrivate);
    expect(shared.videos.some((v) => v.id === 'v-secret')).toBe(false);
    expect(shared.collections.find((c) => c.id === 'greetings')?.videoIds).not.toContain('v-secret');
    expect(shared.videos.length).toBe(defaultCatalog.videos.length);
  });

  it('keeps catalog collections and quizzes internally consistent', () => {
    const ids = new Set(defaultCatalog.videos.map((v) => v.id));
    const catIds = new Set(defaultCatalog.categories.map((c) => c.id));
    for (const v of defaultCatalog.videos) {
      expect(catIds.has(v.categoryId)).toBe(true);
      expect(v.quiz.length).toBeGreaterThan(0);
      for (const cId of v.collectionIds) {
        expect(defaultCatalog.collections.some((c) => c.id === cId)).toBe(true);
      }
    }
    for (const c of defaultCatalog.collections) {
      for (const id of c.videoIds) expect(ids.has(id)).toBe(true);
    }
    expect(defaultCatalog.videos.filter((v) => v.playlistId).length).toBe(4);
  });
});
