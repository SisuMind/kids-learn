import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { defaultCatalog } from '../data/defaultCatalog';
import { clearPals, creditGroup, EVENT_PREFIX, publishPals, readEvents } from '../lib/palBridge';
import { clearKidsHousehold, syncKidsHousehold } from '../lib/pals';
import { today } from '../lib/date';
import {
  addPlayerTime, createProfile,
  decayPet,
  evaluateBadges,
  hashPin, STORAGE_KEY,
} from '../lib/engine';
import { removeProfile, loadState, saveState, PREVIOUS_KEY } from '../lib/storage';
import { clearMedia, listMedia, withMedia, type MediaEntry } from '../lib/localMedia';
import { defaultPlayback } from '../lib/playback';
import type { PlaybackPoint, PlaybackPolicy, AppState, Catalog, Profile } from '../types';

interface AppContextValue {
  state: AppState;
  media: MediaEntry[];
  setMedia: (entries: MediaEntry[]) => void;
  mediaStatus: 'loading' | 'ready' | 'unavailable';
  playback: PlaybackPolicy;
  setPlayback: (playback: PlaybackPolicy) => void;
  profile: Profile;
  catalog: Catalog;
  date: string;
  recordPlayback: (owner: string, id: string, point: PlaybackPoint) => void;
  recordTime: (id: string, date: string, seconds: number) => void;
  updateProfile: (fn: (p: Profile) => Profile) => void;
  updateCatalog: (next: Catalog) => void;
  setActiveProfile: (id: string) => void;
  manageProfile: (id: string, change: Pick<Profile, 'name' | 'avatar'> | null) => void;
  addProfile: (name: string, avatar: Profile['avatar']) => void;
  verifyPin: (pin: string) => boolean;
  setPin: (pin: string) => void;
  replaceState: (next: AppState) => void;
  resetAll: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(loadState);
  const [state, setState] = useState(initial.state);
  const [warning, setWarning] = useState(initial.warning);
  const [palWarning, setPalWarning] = useState('');
  const lastRaw = useRef(initial.raw);
  const blocked = useRef(Boolean(initial.warning));
  const restoring = useRef(false);
  const [media, setMedia] = useState<MediaEntry[]>([]);
  const [mediaStatus, setMediaStatus] = useState<AppContextValue['mediaStatus']>('loading');
  useEffect(() => {
    let alive = true;
    listMedia().then(entries => {
      if (alive) { setMedia(entries); setMediaStatus('ready'); }
    }).catch(() => { if (alive) setMediaStatus('unavailable'); });
    return () => { alive = false; };
  }, []);
  const catalog = useMemo(() => withMedia(state.catalogOverride ?? defaultCatalog, media), [state.catalogOverride, media]);
  const [date, setDate] = useState(today);

  useEffect(() => {
    let timer: number;
    function refreshDate() {
      window.clearTimeout(timer);
      setDate(today());
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refreshDate, Math.max(1, midnight.getTime() - Date.now()));
    }
    refreshDate();
    window.addEventListener('pageshow', refreshDate);
    document.addEventListener('visibilitychange', refreshDate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pageshow', refreshDate);
      document.removeEventListener('visibilitychange', refreshDate);
    };
  }, []);

  useEffect(() => {
    if (blocked.current) return;
    // Only mirror a successfully persisted snapshot. Reload retries interrupted
    // transactions, including the first migration of an existing v1 archive.
    let expected = initial.raw;
    if (expected === null || state !== initial.state) {
      const result = saveState(state, lastRaw.current, restoring.current);
      setWarning(result.warning);
      if (result.raw === undefined) return;
      expected = result.raw;
      lastRaw.current = expected;
      restoring.current = false;
    }
    const isCurrent = () => localStorage.getItem(STORAGE_KEY) === expected;
    try {
      if (!isCurrent()) return;
      publishPals(state);
    } catch { setWarning('伙伴共享暂不可用'); }
    let cancelled = false;
    syncKidsHousehold(state.profiles, isCurrent).then(status => {
      if (!cancelled && status !== 'stale') setPalWarning('');
    }).catch(() => {
      if (!cancelled) setPalWarning('伙伴库暂不可用，进度已保存在原存档，下次打开会重试。');
    });
    return () => { cancelled = true; };
  }, [state, initial]);

  useEffect(() => {
    function receive(event?: StorageEvent) {
      if (blocked.current || (event && !event.key?.startsWith(EVENT_PREFIX))) return;
      const pending = readEvents();
      if (!pending.length) return;
      setState(prev => {
        const profiles = prev.profiles.map(p => pending.reduce((current, e) => creditGroup(current, e, date), p));
        return profiles.some((p, i) => p !== prev.profiles[i]) ? { ...prev, profiles } : prev;
      });
    }
    const resume = () => receive();
    receive();
    window.addEventListener('storage', receive);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.removeEventListener('storage', receive);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [date]);

  // Apply once-per-day pet decay for all profiles.
  useEffect(() => {
    setState((prev) => {
      let changed = false;
      const profiles = prev.profiles.map((p) => {
        const pet = decayPet(p.pet, date);
        if (pet !== p.pet) {
          changed = true;
          return { ...p, pet };
        }
        return p;
      });
      return changed ? { ...prev, profiles } : prev;
    });
  }, [date]);

  const value = useMemo<AppContextValue>(() => {
    const active = state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0];
    if (!active) throw new Error('No profile available');


    const updateProfile = (fn: (p: Profile) => Profile) => {
      setState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => {
          if (p.id !== prev.activeProfileId) return p;
          const updated = fn(p);
          const met = evaluateBadges(updated, catalog, date);
          let badges = updated.badges;
          for (const b of met) {
            if (b.met && !badges[b.id]) {
              badges = { ...badges, [b.id]: date };
            }
          }
          return badges === updated.badges ? updated : { ...updated, badges };
        }),
      }));
    };

    return {
      state,
      media, setMedia, mediaStatus,
      playback: state.playback ?? defaultPlayback,
      setPlayback: playback => setState(prev => ({ ...prev, playback })),
      profile: active,
      catalog,
      date,
      updateProfile,
      recordPlayback: (owner, id, point) => setState(prev => ({
        ...prev, profiles: prev.profiles.map(p => p.id === owner
          ? { ...p, playbackPoints: { ...p.playbackPoints, [id]: point } } : p),
      })),
      recordTime: (id, day, seconds) => setState(prev => ({
        ...prev,
        profiles: prev.profiles.map(p => p.id === id ? addPlayerTime(p, day, seconds) : p),
      })),
      updateCatalog: (next) => setState((prev) => ({ ...prev, catalogOverride: next })),
      setActiveProfile: (id) => setState((prev) => ({ ...prev, activeProfileId: id })),
      manageProfile: (id, change) => setState(prev => change ? {
        ...prev, profiles: prev.profiles.map(p => p.id === id ? { ...p, ...change } : p),
      } : removeProfile(prev, id)),
      addProfile: (name, avatar) => {
        const p = createProfile(name, avatar, date);
        setState((prev) => ({ ...prev, profiles: [...prev.profiles, p], activeProfileId: p.id }));
      },
      verifyPin: (pin) => hashPin(pin) === state.parentPinHash,
      setPin: (pin) => setState((prev) => ({ ...prev, parentPinHash: hashPin(pin) })),
      replaceState: (next) => {
        blocked.current = false;
        restoring.current = true;
        setState(next);
      },
      resetAll: async () => {
        try {
          // Keep the original intact if erasing the companion store fails.
          const expected = lastRaw.current;
          const isCurrent = () => localStorage.getItem(STORAGE_KEY) === expected;
          if (typeof indexedDB !== 'undefined' && !await clearKidsHousehold(isCurrent)) {
            setWarning('其他页面已更新进度，请刷新后再清除。');
            return;
          }
          if (!isCurrent()) {
            setWarning('其他页面已更新进度，请刷新后再清除。');
            return;
          }
          if (typeof indexedDB !== 'undefined') await clearMedia();
          clearPals();
          localStorage.removeItem(PREVIOUS_KEY);
          localStorage.removeItem(STORAGE_KEY);
        } catch {
          setWarning('无法清除本机数据，请检查浏览器存储设置。');
          return;
        }
        // Re-init via reload to avoid stale derived state.
        window.location.reload();
      },
    };
  }, [state, date, catalog, media, mediaStatus]);

  return <AppContext.Provider value={value}>{(warning || palWarning) && <div className="storage-warning" role="alert">{warning || palWarning}</div>}
    {children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
