import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { defaultCatalog } from '../data/defaultCatalog';
import { today } from '../lib/date';
import {
  createProfile,
  decayPet,
  evaluateBadges,
  hashPin,
} from '../lib/engine';
import { loadState, saveState } from '../lib/storage';
import type { AppState, Catalog, Profile } from '../types';

interface AppContextValue {
  state: AppState;
  profile: Profile;
  catalog: Catalog;
  date: string;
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
  const [state, setState] = useState<AppState>(loadState);
  const date = today();

  useEffect(() => {
    saveState(state);
  }, [state]);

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
      updateCatalog: (next) => setState((prev) => ({ ...prev, catalogOverride: next })),
      setActiveProfile: (id) => setState((prev) => ({ ...prev, activeProfileId: id })),
      addProfile: (name, avatar) => {
        const p = createProfile(name, avatar, date);
        setState((prev) => ({ ...prev, profiles: [...prev.profiles, p], activeProfileId: p.id }));
      },
      verifyPin: (pin) => hashPin(pin) === state.parentPinHash,
      setPin: (pin) => setState((prev) => ({ ...prev, parentPinHash: hashPin(pin) })),
      replaceState: (next) => setState(next),
      resetAll: () => {
        localStorage.removeItem('kids-learn:v1');
        // Re-init via reload to avoid stale derived state.
        window.location.reload();
      },
    };
  }, [state, date]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
