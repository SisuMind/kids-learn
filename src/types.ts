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

export interface ShopItem {
  id: string;
  name: string;
  price: number;
  water: number;
  food: number;
  mood: number;
  description: string;
  icon: 'water' | 'milk' | 'apple' | 'sandwich' | 'fish' | 'cake';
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
}

export interface DailyRecord {
  date: string;
  watchedVideoIds: string[];
  quizVideoIds: string[];
  starsEarned: number;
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

export interface PetState {
  name: string;
  water: number;
  food: number;
  mood: number;
  careCount: number;
  lastDecayDate: string;
  bornDate: string;
}

export interface PurchaseRecord {
  date: string;
  itemId: string;
  price: number;
}

export interface Profile {
  id: string;
  name: string;
  avatar: 'fox' | 'bear' | 'owl' | 'cat' | 'rabbit';
  createdAt: string;
  settings: TaskSettings;
  days: Record<string, DailyRecord>;
  videos: Record<string, VideoProgress>;
  wrongQueue: WrongItem[];
  pet: PetState;
  studyDays: string[];
  badges: Record<string, string>;
  purchases: PurchaseRecord[];
}

export interface AppState {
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
