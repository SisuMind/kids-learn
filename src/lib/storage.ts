import { normalizePlayback } from './playback';
import { validSchedules } from './schedule';
import type { AppState, Profile, Catalog } from '../types';
import { createInitialState, STORAGE_KEY } from './engine';
import { parseVideoUrl } from './urlParser';
import { animalName, validOutfit, validWardrobe, ownsAccessory, species, coatIds, homeIds } from './pals';
import type { PetState } from '../types';
import { defaultCatalog } from '../data/defaultCatalog';

export const PREVIOUS_KEY = STORAGE_KEY + ':previous';
const record = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
const strings = (v: unknown) => Array.isArray(v) && v.every(x => typeof x === 'string');
const amount = (v: number) => Number.isFinite(v) && v >= 0;

function validCatalog(c: Catalog) {
  return Array.isArray(c.categories) && Array.isArray(c.shop) && Array.isArray(c.collections) &&
    Array.isArray(c.videos) && c.categories.every(x => x.id && typeof x.name === 'string') &&
    c.shop.every(x => typeof x.id === 'string' && !!x.id && !x.id.startsWith('wear-') && Number.isSafeInteger(x.price) && x.price > 0 &&
      [x.water,x.food,x.mood].every(amount) && typeof x.name === 'string') &&
    c.collections.every(x => x.id && typeof x.title === 'string' && strings(x.videoIds)) &&
    c.videos.every(v => typeof v.id === 'string' && typeof v.videoId === 'string' &&
      (v.bilibiliPage === undefined || (Number.isSafeInteger(v.bilibiliPage) && v.bilibiliPage > 0)) &&
      (v.provider === 'youtube' || v.provider === 'bilibili' ||
        (v.provider === 'mp4' && v.videoId.startsWith('media/') && parseVideoUrl(v.videoId).ok)) &&
      typeof v.title === 'string' && strings(v.collectionIds) && Array.isArray(v.quiz) &&
      v.quiz.every(q => typeof q.prompt === 'string' && strings(q.options) &&
        Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.options.length));
}

function normalizeProfile(p: Profile): Profile {
  const rename = (pet: PetState): PetState => ({ ...pet, name: animalName(pet.species, pet.name) });
  return {
    ...p,
    pet: rename(p.pet),
    resting: p.resting && Object.fromEntries(Object.entries(p.resting).map(([id, pet]) => [id, rename(pet)])),
    settings: {
      videosPerDay: p.settings?.videosPerDay ?? 2,
      quizPerDay: p.settings?.quizPerDay ?? 2,
      dailyStarCap: p.settings?.dailyStarCap ?? 12,
      dailyMinutes: p.settings?.dailyMinutes ?? 0,
    },
    days: p.days ?? {}, videos: p.videos ?? {}, wrongQueue: p.wrongQueue ?? [],
    studyDays: p.studyDays ?? [], badges: p.badges ?? {}, purchases: p.purchases ?? [],
  };
}

function validPet(pet: PetState, rows: Profile['purchases']) {
  return (pet.bond === undefined || (amount(pet.bond) && pet.bond <= 100)) &&
    (pet.lastPlayDate === undefined || (typeof pet.lastPlayDate === 'string' && /^\d{4}-\d\d-\d\d$/.test(pet.lastPlayDate))) &&
    typeof pet?.name === 'string' && typeof pet.lastDecayDate === 'string' &&
    (pet.species === undefined || species.includes(pet.species)) &&
    (pet.outfit === undefined || (validOutfit(pet.species,pet.outfit) && pet.outfit.every(id=>ownsAccessory(rows,id)))) &&
    (pet.coat === undefined || coatIds.includes(pet.coat)) &&
    [pet.food,pet.water,pet.mood,pet.careCount].every(amount);
}

function validProfile(p: Profile) {
  return typeof p.id === 'string' && !!p.id && typeof p.name === 'string' &&
    ['fox','bear','owl','cat','rabbit'].includes(p.avatar) && validPet(p.pet,p.purchases) &&
    validSchedules(p.schedules) &&
    (p.playbackPoints === undefined || (record(p.playbackPoints) && Object.values(p.playbackPoints).every(point =>
      typeof point.source === 'string' && amount(point.position) && Array.isArray(point.ranges) &&
      point.ranges.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(amount) && pair[1] >= pair[0])))) &&
    (p.home === undefined || homeIds.includes(p.home)) &&
    (p.goal === undefined || homeIds.includes(p.goal)) &&
    (p.resting === undefined || (record(p.resting) && Object.entries(p.resting).every(([key,pet]) =>
      key !== (p.pet.species ?? 'fox') && pet?.species === key && validPet(pet,p.purchases)))) &&
    [p.hidePal, p.blockPalDock, p.mutePal].every(flag => flag === undefined || typeof flag === 'boolean') &&
    (p.sharePal === undefined || typeof p.sharePal === 'boolean') &&
    (p.finnishGroups === undefined || strings(p.finnishGroups)) &&
    Object.values(p.settings).every(amount) && strings(p.studyDays) && record(p.badges) &&
    record(p.days) && Object.values(p.days).every(d => (d.reviewReward === undefined || typeof d.reviewReward === 'boolean') && amount(d.starsEarned) &&
      strings(d.watchedVideoIds) && strings(d.quizVideoIds) && amount(d.playerSeconds ?? 0)) &&
    record(p.videos) && Object.values(p.videos).every(v => amount(v.times) && Number.isFinite(v.bestScore)) &&
    Array.isArray(p.purchases) && validWardrobe(p.purchases) && p.purchases.every(x => amount(x.price)) &&
    Array.isArray(p.wrongQueue) && p.wrongQueue.every(x => typeof x.dueDate === 'string' && typeof x.videoId === 'string');
}

export function normalizeState(raw: unknown): AppState | null {
  try {
    const s = raw as AppState;
    if (s.version !== 1 || typeof s.parentPinHash !== 'string' || !/^[0-9a-f]{1,8}$/.test(s.parentPinHash) ||
        !Array.isArray(s.profiles) || !s.profiles.length) return null;
    const profiles = s.profiles.map(normalizeProfile);
    if (!profiles.every(validProfile) || new Set(profiles.map(p => p.id)).size !== profiles.length) return null;
    const activeProfileId = profiles.find(p => p.id === s.activeProfileId)?.id ?? profiles[0]!.id;
    const catalogOverride = s.catalogOverride;
    if (catalogOverride !== undefined && !validCatalog(catalogOverride)) return null;
    if (catalogOverride) {
      // v2 snapshots include local additions and parental unlock settings.
      if (catalogOverride.version === 2 && catalogOverride.categories.some(c => c.id === 'english')) {
        const forest = defaultCatalog.collections.find(c => c.id === 'course-green-forest');
        if (forest && !catalogOverride.collections.some(c => c.id === forest.id) &&
            !catalogOverride.videos.some(v => forest.videoIds.includes(v.id))) {
          catalogOverride.collections.push(forest);
          catalogOverride.videos.push(...defaultCatalog.videos.filter(v => forest.videoIds.includes(v.id)));
        }
        catalogOverride.version = 3;
      }
      const defaults = new Map(defaultCatalog.videos.map(v => [v.id, v]));
      for (const v of catalogOverride.videos) {
        const original = defaults.get(v.id);
        if (!v.quiz.length && original?.videoId === v.videoId) v.quiz = original.quiz;
      }
    }
    return { version: 1, playback: normalizePlayback(s.playback), parentPinHash: s.parentPinHash, profiles, activeProfileId, catalogOverride };
  } catch {
    return null;
  }
}

export function serializeBackup(state: AppState): string {
  return JSON.stringify({ format: 'kids-learn-backup', ...state,
    profiles: state.profiles.map(p => ({ ...p, sharePal: undefined })) }, null, 2);
}

export function parseBackup(text: string): AppState | null {
  try {
    const data = JSON.parse(text);
    if (data?.format !== undefined && data.format !== 'kids-learn-backup') return null;
    return normalizeState(data);
  } catch {
    return null;
  }
}

export function previousState() {
  try { return parseBackup(localStorage.getItem(PREVIOUS_KEY) ?? ''); }
  catch { return null; }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { state: createInitialState(), raw, warning: '' };
    const state = parseBackup(raw);
    if (state) return { state, raw, warning: '' };
    const previous = previousState();
    return { state: previous ?? createInitialState(), raw,
      warning: previous ? '存档异常，已暂用上一份进度。请在家长中心确认恢复。' : '存档异常，原记录已保留。请家长导入有效备份。' };
  } catch {
    return { state: createInitialState(), raw: null, warning: '无法读取本机存储，请先导出进度再关闭页面。' };
  }
}

// Compare the last read value before writing so a stale tab cannot silently overwrite new progress.
export function saveState(state: AppState, expected: string | null, restoring = false) {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current !== expected) return { warning: '其他页面已更新进度。请先导出当前备份，再刷新页面。' };
    const raw = JSON.stringify(state);
    if (raw !== current) {
      if (current && (!restoring || parseBackup(current))) localStorage.setItem(PREVIOUS_KEY, current);
      localStorage.setItem(STORAGE_KEY, raw);
    }
    return { raw, warning: '' };
  } catch {
    return { warning: '本机存储已满或不可用，进度尚未保存。请在家长中心导出备份。' };
  }
}

export function mergeProfiles(current: AppState, incoming: AppState): AppState {
  const ids = new Set(current.profiles.map(p => p.id));
  const added = incoming.profiles.filter(p => !ids.has(p.id));
  if (!added.length) return current;
  return { ...current, profiles: [...current.profiles, ...added] };
}

export function removeProfile(state: AppState, id: string): AppState {
  const profiles = state.profiles.filter(p => p.id !== id);
  if (!profiles.length || profiles.length === state.profiles.length) return state;
  return { ...state, profiles, activeProfileId: state.activeProfileId === id ? profiles[0]!.id : state.activeProfileId };
}
