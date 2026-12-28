import { availableStars, spentStars, totalStarsEarned } from '../vendor/pals/index.js';
export { availableStars, spentStars, totalStarsEarned, petStage, decayPet, feedPet, wearCoat } from '../vendor/pals/index.js';
import type {
  AppState,
  Catalog,
  Collection,
  DailyRecord,
  DailyTasks,
  Profile,
  QuizResult,
  VideoItem,
} from '../types';
import { addDays, daysBetween, recentDays, today } from './date';

export const STORAGE_KEY = 'kids-learn:v1';
export const DEFAULT_PIN = '1234';

export function hashPin(pin: string): string {
  let h = 2166136261;
  const text = `kids-learn-pin:${pin}`;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

/** Strip private videos before exporting the shareable catalog to the repository. */
export function sharedCatalog(catalog: Catalog): Catalog {
  const sharedIds = new Set(
    catalog.videos.filter((v) => v.visibility !== 'private').map((v) => v.id),
  );
  return {
    ...catalog,
    videos: catalog.videos.filter((v) => sharedIds.has(v.id)),
    collections: catalog.collections.map((c) => ({
      ...c,
      videoIds: c.videoIds.filter((id) => sharedIds.has(id)),
    })),
  };
}

export function emptyDay(date: string): DailyRecord {
  return { date, watchedVideoIds: [], quizVideoIds: [], starsEarned: 0 };
}

export function getDay(profile: Profile, date: string): DailyRecord {
  return profile.days[date] ?? emptyDay(date);
}

export function createProfile(name: string, avatar: Profile['avatar'], date: string): Profile {
  return {
    id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    avatar,
    createdAt: date,
    settings: { videosPerDay: 2, quizPerDay: 2, dailyStarCap: 12 },
    days: {},
    videos: {},
    wrongQueue: [],
    pet: {
      species: 'fox', name: '小星',
      water: 80,
      food: 80,
      mood: 85,
      careCount: 0,
      lastDecayDate: date,
      bornDate: date,
    },
    studyDays: [],
    badges: {},
    purchases: [],
  };
}

export function createInitialState(): AppState {
  const date = today();
  const first = createProfile('小宝贝', 'fox', date);
  return {
    version: 1,
    parentPinHash: hashPin(DEFAULT_PIN),
    profiles: [first],
    activeProfileId: first.id,
  };
}

export function courseOf(catalog: Catalog, video: VideoItem): Collection | undefined {
  return catalog.collections.find((c) => c.videoIds.includes(video.id));
}

export function isCompleted(profile: Profile, videoId: string): boolean {
  return (profile.videos[videoId]?.times ?? 0) > 0;
}

/**
 * Sequential courses unlock one episode at a time: completed episodes stay
 * replayable, plus the first episode that is not finished yet.
 */
export function isUnlocked(profile: Profile, catalog: Catalog, video: VideoItem): boolean {
  const course = courseOf(catalog, video);
  if (!course?.sequential) return true;
  const idx = course.videoIds.indexOf(video.id);
  if (idx < 0) return true;
  const firstUnfinished = course.videoIds.findIndex((id) => !isCompleted(profile, id));
  const boundary = firstUnfinished === -1 ? course.videoIds.length - 1 : firstUnfinished;
  return idx <= boundary;
}

export function nextEpisode(catalog: Catalog, video: VideoItem): VideoItem | undefined {
  const course = courseOf(catalog, video);
  if (!course) return undefined;
  const nextId = course.videoIds[course.videoIds.indexOf(video.id) + 1];
  return nextId ? catalog.videos.find((v) => v.id === nextId) : undefined;
}

export function courseProgress(profile: Profile, course: Collection): { completed: number; total: number } {
  return { completed: course.videoIds.filter((id) => isCompleted(profile, id)).length, total: course.videoIds.length };
}

/** Deterministic daily recommendation. No randomness so refresh never changes today's tasks. */
export function chooseDailyTasks(profile: Profile, catalog: Catalog, date: string, playable: (video: VideoItem) => boolean = () => true): DailyTasks {
  const watchedToday = new Set(getDay(profile, date).watchedVideoIds);

  // completeWatch increments times at most once per local day. Reconstruct
  // the morning plan without storing a second copy of it in every backup.
  const priorViews = (id: string) =>
    Math.max(0, (profile.videos[id]?.times ?? 0) - Number(watchedToday.has(id)));
  const byId = new Map(catalog.videos.map((video) => [video.id, video]));
  const count = Math.max(1, Math.min(5, Math.round(profile.settings.videosPerDay)));
  const selected = new Set<string>();
  const candidates: { id: string; watched: number }[] = [];
  const seen = new Set<string>();
  const fallback: string[] = [];

  // As in courseOf, the first collection containing a video defines its lock.
  for (const course of catalog.collections) {
    let watched = 0;
    let locked = false;
    for (const id of course.videoIds) {
      if (!byId.has(id)) continue;
      const firstInOrder = !seen.has(id);
      seen.add(id);
      if (locked) continue;
      if (course.sequential && priorViews(id) === 0) {
        locked = true;
        if (firstInOrder) candidates.push({ id, watched });
      } else if (firstInOrder) {
        watched++;
        fallback.push(id);
      }
    }
  }
  // Give less explored courses a turn, preserving catalog order for ties.
  for (const candidate of candidates.sort((a, b) => a.watched - b.watched)) {
    if (!playable(byId.get(candidate.id)!)) continue;
    selected.add(candidate.id);
    if (selected.size === count) break;
  }

  if (selected.size < count) {
    for (const id of byId.keys()) {
      if (!seen.has(id)) fallback.push(id);
    }
    // Stable sort preserves catalog order for equal view counts.
    fallback.sort((a, b) => priorViews(a) - priorViews(b));
    for (const id of fallback) {
      if (!playable(byId.get(id)!)) continue;
      selected.add(id);
      if (selected.size === count) break;
    }
  }

  const watch = [...selected];
  const quiz = watch
    .filter((id) => byId.get(id)?.quiz.length)
    .slice(0, Math.max(0, Math.round(profile.settings.quizPerDay)));
  return { watch, quiz };
}

export interface WatchOutcome {
  profile: Profile;
  awardedStars: number;
  alreadyDone: boolean;
}

export function completeWatch(profile: Profile, video: VideoItem, date: string): WatchOutcome {
  const day = getDay(profile, date);
  if (day.watchedVideoIds.includes(video.id)) {
    return { profile, awardedStars: 0, alreadyDone: true };
  }
  const awardedStars = 0;
  const nextDay: DailyRecord = {
    ...day,
    watchedVideoIds: [...day.watchedVideoIds, video.id],
    starsEarned: day.starsEarned + awardedStars,
  };
  const prev = profile.videos[video.id];
  return {
    awardedStars,
    alreadyDone: false,
    profile: {
      ...profile,
      days: { ...profile.days, [date]: nextDay },
      videos: {
        ...profile.videos,
        [video.id]: {
          lastDate: date,
          bestScore: prev?.bestScore ?? -1,
          scoreStars: prev?.scoreStars ?? 0,
          times: (prev?.times ?? 0) + 1,
        },
      },
      studyDays: Array.from(new Set([...profile.studyDays, date])).sort(),
    },
  };
}

export function quizBonus(score: number): number {
  if (score === 100) return 3;
  if (score >= 67) return 2;
  if (score > 0) return 1;
  return 0;
}

export function settleQuiz(
  profile: Profile,
  video: VideoItem,
  answers: number[],
  date: string,
): { profile: Profile; result: QuizResult } | null {
  const total = video.quiz.length;
  if (total === 0) return null;
  let correct = 0;
  const wrongIds: string[] = [];
  video.quiz.forEach((q, i) => {
    if (answers[i] === q.answerIndex) correct++;
    else wrongIds.push(q.id);
  });
  const score = Math.round((correct / total) * 100);
  const bonus = quizBonus(score);
  const prev = profile.videos[video.id];
  const prevBest = prev?.bestScore ?? -1;
  const prevBonus = prev?.scoreStars ?? 0;
  const improved = score > prevBest;
  const rawAward = improved ? Math.max(0, bonus - prevBonus) : 0;
  const day = getDay(profile, date);
  const review = !day.reviewReward && profile.wrongQueue.some(w =>
    w.videoId === video.id && w.dueDate <= date &&
    video.quiz.some(q => q.id === w.questionId) && !wrongIds.includes(w.questionId));
  const awardedStars = Math.min(rawAward + Number(review), Math.max(0, profile.settings.dailyStarCap - day.starsEarned));

  // Clear resolved wrong items, bump misses for still-wrong questions.
  const activeWrong = profile.wrongQueue
    .filter((w) => w.videoId !== video.id || wrongIds.includes(w.questionId))
    .map((w) =>
      w.videoId === video.id && wrongIds.includes(w.questionId)
        ? { ...w, misses: w.misses + 1, dueDate: addDays(date, 1) }
        : w,
    );
  for (const qid of wrongIds) {
    if (!activeWrong.some((w) => w.videoId === video.id && w.questionId === qid)) {
      activeWrong.push({ videoId: video.id, questionId: qid, misses: 1, dueDate: addDays(date, 1) });
    }
  }

  const nextDay: DailyRecord = {
    ...day,
    reviewReward: day.reviewReward || review,
    quizVideoIds: Array.from(new Set([...day.quizVideoIds, video.id])),
    starsEarned: day.starsEarned + awardedStars,
  };
  return {
    result: { score, correct, total, awardedStars },
    profile: {
      ...profile,
      days: { ...profile.days, [date]: nextDay },
      videos: {
        ...profile.videos,
        [video.id]: {
          lastDate: date,
          bestScore: improved ? score : prevBest,
          scoreStars: improved ? Math.max(prevBonus, bonus) : prevBonus,
          times: prev?.times ?? 0,
        },
      },
      wrongQueue: activeWrong,
      studyDays: Array.from(new Set([...profile.studyDays, date])).sort(),
    },
  };
}

export function streakInfo(studyDays: string[], date: string): { current: number; longest: number } {
  const set = new Set(studyDays);
  let current = 0;
  let cursor = set.has(date) ? date : addDays(date, -1);
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  let longest = 0;
  let run = 0;
  let prev = '';
  for (const d of [...studyDays].sort()) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = d;
  }
  return { current, longest };
}

export interface BadgeDef {
  id: string;
  name: string;
  desc: string;
  met: boolean;
  unlockedDate?: string;
}

export function evaluateBadges(profile: Profile, catalog: Catalog, date: string): BadgeDef[] {
  const uniqueWatched = Object.keys(profile.videos).filter(id => isCompleted(profile,id));
  const cats = new Set(
    uniqueWatched.map((id) => catalog.videos.find((v) => v.id === id)?.categoryId).filter(Boolean),
  );
  const hasPerfect = Object.values(profile.videos).some((v) => v.bestScore === 100);
  const quizDone = Object.values(profile.days).reduce((sum, d) => sum + d.quizVideoIds.length, 0);
  const streak = streakInfo(profile.studyDays, date);
  const defs: Array<Omit<BadgeDef, 'unlockedDate'>> = [
    { id: 'first', name: '启程之星', desc: '完成第一天的学习', met: profile.studyDays.length >= 1 },
    { id: 'watch10', name: '小小研究员', desc: '看完 10 个不同的视频', met: uniqueWatched.length >= 10 },
    { id: 'perfect', name: '满分小达人', desc: '一次小测全部答对', met: hasPerfect },
    { id: 'feed10', name: '贴心伙伴', desc: '照顾伙伴 10 次', met: profile.pet.careCount >= 10 },
    { id: 'guardian', name: '守护之友', desc: '和伙伴一起成长到守护阶段', met: profile.pet.careCount >= 25 },
    { id: 'streak7', name: '七日微光', desc: '连续学习 7 天', met: streak.current >= 7 || streak.longest >= 7 },
    { id: 'days30', name: '月度探险家', desc: '累计学习 30 天', met: profile.studyDays.length >= 30 },
    { id: 'star50', name: '集星者', desc: '累计获得 50 颗星', met: totalStarsEarned(profile) >= 50 },
    { id: 'quiz20', name: '知识收集家', desc: '完成 20 次知识点小测', met: quizDone >= 20 },
    { id: 'explorer', name: '跨界好奇家', desc: '在 3 个不同分类里学习过', met: cats.size >= 3 },
  ];
  return defs.map((d) => ({ ...d, unlockedDate: profile.badges[d.id] }));
}

export interface CategoryStat {
  id: string;
  name: string;
  watched: number;
  mastery: number | null;
}

export interface GrowthStats {
  studyDays: number;
  streak: { current: number; longest: number };
  totalStars: number;
  spentStars: number;
  availableStars: number;
  watchedUnique: number;
  quizDone: number;
  avgScore: number | null;
  categories: CategoryStat[];
  recent7: Array<{ date: string; activities: number; stars: number }>;
}

export function growthStats(profile: Profile, catalog: Catalog, date: string): GrowthStats {
  const quizScores = Object.values(profile.videos)
    .map((v) => v.bestScore)
    .filter((s) => s >= 0);
  const categories: CategoryStat[] = catalog.categories.map((cat) => {
    const vids = catalog.videos.filter((v) => v.categoryId === cat.id);
    const watched = vids.filter((v) => isCompleted(profile,v.id)).length;
    const scores = vids
      .filter((v) => v.quiz.length > 0 && (profile.videos[v.id]?.bestScore ?? -1) >= 0)
      .map((v) => profile.videos[v.id]?.bestScore ?? 0);
    return {
      id: cat.id,
      name: cat.name,
      watched,
      mastery: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    };
  });
  return {
    studyDays: profile.studyDays.length,
    streak: streakInfo(profile.studyDays, date),
    totalStars: totalStarsEarned(profile),
    spentStars: spentStars(profile),
    availableStars: availableStars(profile),
    watchedUnique: Object.keys(profile.videos).filter(id => isCompleted(profile,id)).length,
    quizDone: Object.values(profile.days).reduce((sum, d) => sum + d.quizVideoIds.length, 0),
    avgScore: quizScores.length
      ? Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length)
      : null,
    categories,
    recent7: recentDays(date, 7).map((d) => {
      const day = getDay(profile, d);
      return { date: d, activities: day.watchedVideoIds.length + day.quizVideoIds.length, stars: day.starsEarned };
    }),
  };
}

export function addPlayerTime(profile: Profile, date: string, seconds: number): Profile {
  const day = getDay(profile, date);
  const limit = (profile.settings.dailyMinutes ?? 0) * 60;
  if (!limit || seconds <= 0) return profile;
  const playerSeconds = Math.min(limit, (day.playerSeconds ?? 0) + seconds);
  return { ...profile, days: { ...profile.days, [date]: { ...day, playerSeconds } } };
}

export function watchThreshold(duration?: number) {
  return duration && duration > 0 ? Math.ceil(duration * 0.8) : 15;
}
