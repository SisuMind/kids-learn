import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { defaultCatalog } from '../data/defaultCatalog';
import { clearPals, creditGroup, EVENT_PREFIX, publishPals, readEvents } from '../lib/palBridge';
import { today } from '../lib/date';
import {
  addPlayerTime, createProfile,
  decayPet,
  evaluateBadges,
  hashPin, STORAGE_KEY,
} from '../lib/engine';
import { loadState, saveState, PREVIOUS_KEY } from '../lib/storage';
import type { AppState, Catalog, Profile } from '../types';

interface AppContextValue {
  state: AppState;
  profile: Profile;
  catalog: Catalog;
  date: string;
  recordTime: (id: string, date: string, seconds: number) => void;
  updateProfile: (fn: (p: Profile) => Profile) => void;
  updateCatalog: (next: Catalog) => void;
  setActiveProfile: (id: string) => void;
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
  const lastRaw = useRef(initial.raw);
  const blocked = useRef(Boolean(initial.warning));
  const restoring = useRef(false);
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
    if (initial.raw !== null && state === initial.state) {
      try {
        if (localStorage.getItem(STORAGE_KEY) === initial.raw) publishPals(state);
      } catch { setWarning('伙伴共享暂不可用'); }
      return;
    }
    const result = saveState(state, lastRaw.current, restoring.current);
    if (result.raw !== undefined) {
      lastRaw.current = result.raw;
      restoring.current = false;
      try { publishPals(state); } catch { setWarning('进度已保存，但伙伴共享暂不可用'); return; }
    }
    setWarning(result.warning);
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
    const catalog: Catalog = state.catalogOverride ?? defaultCatalog;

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
      profile: active,
      catalog,
      date,
      updateProfile,
      recordTime: (id, day, seconds) => setState(prev => ({
        ...prev,
        profiles: prev.profiles.map(p => p.id === id ? addPlayerTime(p, day, seconds) : p),
      })),
      updateCatalog: (next) => setState((prev) => ({ ...prev, catalogOverride: next })),
      setActiveProfile: (id) => setState((prev) => ({ ...prev, activeProfileId: id })),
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
      resetAll: () => {
        try {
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
  }, [state, date]);

  return <AppContext.Provider value={value}>{warning && <div className="storage-warning" role="alert">{warning}</div>}
    {children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
