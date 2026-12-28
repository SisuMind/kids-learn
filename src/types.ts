import type { PalProfile, ShopItem } from './vendor/pals/index.js';
export type { Species, Coat, PetState, PurchaseRecord, ShopItem } from './vendor/pals/index.js';
export type Provider = 'youtube' | 'bilibili' | 'mp4';
export type QuizType = 'single' | 'boolean';

export interface QuizQuestion {
  id: string;
  type: QuizType;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation?: string;
}

export interface VideoItem {
  id: string;
  provider: Provider;
  videoId: string;
  bilibiliPage?: number;
  title: string;
  categoryId: string;
  collectionIds: string[];
  durationSec?: number;
  note?: string;
  /** 'private' videos never enter the exported shared catalog or the repository. */
  visibility?: 'shared' | 'private';
  /** YouTube playlist ID: plays the full course starting from videoId. */
  playlistId?: string;
  /** 1-based episode number inside a sequential course. */
  episode?: number;
  quiz: QuizQuestion[];
}

export interface Category {
  id: string;
  name: string;
  icon: 'book' | 'globe' | 'math' | 'flask' | 'music' | 'star' | 'palette';
}

export interface Collection {
  id: string;
  title: string;
  description?: string;
  categoryId?: string;
  /** Ordered episode ids. Sequential courses unlock them one by one. */
  videoIds: string[];
  /** Source playlist for reference only; the kid player never exposes it. */
  playlistId?: string;
  /** When true, episodes unlock in order and the player offers 下一集. */
  sequential?: boolean;
}

export interface Catalog {
  version: number;
  categories: Category[];
  collections: Collection[];
  videos: VideoItem[];
  shop: ShopItem[];
}

export interface TaskSettings {
  videosPerDay: number;
  quizPerDay: number;
  dailyStarCap: number;
  dailyMinutes?: number;
}

export interface DailyRecord {
  date: string;
  watchedVideoIds: string[];
  quizVideoIds: string[];
  starsEarned: number;
  playerSeconds?: number;
  reviewReward?: boolean;
}

export interface PlaybackPoint {
  source: string;
  position: number;
  ranges: [number, number][];
}

export interface VideoProgress {
  lastDate: string;
  bestScore: number;
  scoreStars: number;
  times: number;
}

export interface WrongItem {
  videoId: string;
  questionId: string;
  misses: number;
  dueDate: string;
}

export interface ScheduleItem {
  key: string;
  name: string;
  start: string;
  end: string;
}

export interface Profile extends PalProfile {
  id: string;
  name: string;
  avatar: 'fox' | 'bear' | 'owl' | 'cat' | 'rabbit';
  createdAt: string;
  settings: TaskSettings;
  days: Record<string, DailyRecord>;
  scheduleMode?: 'winter' | 'summer' | 'school';
  summerPlan?: string[][];
  schoolPlan?: string[][];
  schedules?: Partial<Record<'winter' | 'summer' | 'school', ScheduleItem[][]>>;
  weeklyPlan?: string[][];
  weekChecks?: Record<string, string>;
  videos: Record<string, VideoProgress>;
  playbackPoints?: Record<string, PlaybackPoint>;
  wrongQueue: WrongItem[];
  hidePal?: boolean;
  // Parent restrictions are independent of the child's dock preferences.
  blockPalDock?: boolean;
  mutePal?: boolean;
  studyDays: string[];
  badges: Record<string, string>;
}

export interface PlaybackPolicy {
  strict: boolean;
  bilibili: boolean;
  youtube: boolean;
  missing: 'notice' | 'quiz';
}

export interface AppState {
  playback?: PlaybackPolicy;
  version: number;
  parentPinHash: string;
  profiles: Profile[];
  activeProfileId: string;
  catalogOverride?: Catalog;
}

export interface DailyTasks {
  watch: string[];
  quiz: string[];
}

export interface QuizResult {
  score: number;
  correct: number;
  total: number;
  awardedStars: number;
}
