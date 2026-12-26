import type { AppState, Profile } from '../types';
import { createInitialState, STORAGE_KEY } from './engine';

function normalizeProfile(p: Profile): Profile {
  return {
    ...p,
    settings: {
      videosPerDay: p.settings?.videosPerDay ?? 2,
      quizPerDay: p.settings?.quizPerDay ?? 2,
      dailyStarCap: p.settings?.dailyStarCap ?? 12,
    },
    days: p.days ?? {},
    videos: p.videos ?? {},
    wrongQueue: p.wrongQueue ?? [],
    studyDays: p.studyDays ?? [],
    badges: p.badges ?? {},
    purchases: p.purchases ?? [],
  };
}

export function normalizeState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<AppState>;
  if (!Array.isArray(s.profiles) || s.profiles.length === 0) return null;
  const profiles = s.profiles.map(normalizeProfile);
  const activeProfileId = profiles.some((p) => p.id === s.activeProfileId)
    ? (s.activeProfileId as string)
    : (profiles[0]?.id as string);
  return {
    version: 1,
    parentPinHash: typeof s.parentPinHash === 'string' ? s.parentPinHash : createInitialState().parentPinHash,
    profiles,
    activeProfileId,
    catalogOverride: s.catalogOverride,
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return normalizeState(JSON.parse(raw)) ?? createInitialState();
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or disabled: app still works in memory for this session.
  }
}

export function serializeBackup(state: AppState): string {
  return JSON.stringify({ format: 'kids-learn-backup', ...state }, null, 2);
}

export function parseBackup(text: string): AppState | null {
  try {
    return normalizeState(JSON.parse(text));
  } catch {
    return null;
  }
}
