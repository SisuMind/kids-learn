import { useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useApp } from '../state/AppContext';
import { createPalDock, type PalDock } from '../lib/pals';
import { applyCare, companion } from '../lib/companion';
import field from '../assets/field.svg';
import garden from '../assets/garden.svg';
import cabin from '../assets/cabin.svg';
import lights from '../assets/lights.svg';

const scenes = {meadow: field, garden, cabin, lights};

interface Props {
  view: string;
  controller?: {current: PalDock | null};
  onHome?: () => void;
}

// Only the active child has a controller. In the forest the same preferences
// remain reachable even after the floating control has been turned off.
export function Companion({view,onHome,controller}:Props) {
  const {profile,updateProfile,date} = useApp();
  const latest = useRef({profile,updateProfile,date,onHome});
  const settings = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { latest.current = {profile,updateProfile,date,onHome}; });
  useLayoutEffect(() => {
    const snapshot = companion(latest.current.profile);
    const owner = snapshot.id;
    const dock = createPalDock({
      storageKey: 'kids:pal-dock:v1:' + encodeURIComponent(owner),
      base: import.meta.env.BASE_URL + 'pals/',
      theme: 'kids-companion',
      scene: scenes[latest.current.profile.home ?? 'meadow'],
      soundEnabled: () => !latest.current.profile.mutePal,
      audioBusy: () => !!document.querySelector('video,iframe'),
      homeLabel: '去极光森林',
      day: () => latest.current.date,
      current: () => companion(latest.current.profile),
      careProfile: () => latest.current.profile,
      care(id,action,day) {
        const prior = latest.current;
        if (id !== owner || day !== prior.date || prior.profile.id !== id) return false;
        // The native dialog needs committed values before animating a spend.
        // Never maintain a second optimistic wallet outside the app store.
        flushSync(() => prior.updateProfile(p => applyCare(p,snapshot,action,day)));
        return latest.current.profile.id === id && latest.current.profile.pet !== prior.profile.pet;
      },
      insets() {
        const nav = document.querySelector('.tabbar');
        return {
          top: document.querySelector('.topbar')?.getBoundingClientRect().height ?? 0,
          bottom: nav && getComputedStyle(nav).position==='fixed' ? nav.getBoundingClientRect().height : 0,
        };
      },
    });
    if (controller) controller.current = dock;
    dock.sync({view,practice:view==='quiz',lang:'zh',hidden:view==='pet',refresh:()=>dock.refresh(),
      manage:()=>latest.current.onHome?.()});
    const host = settings.current;
    if (host) dock.settings(host);
    return () => {
      if (controller?.current === dock) controller.current = null;
      dock.destroy();
      host?.replaceChildren();
    };
  }, [profile.id,profile.pet.species,profile.home,profile.mutePal,view,date,controller]);
  return view==='pet' ? <div ref={settings} className="kids-companion" /> : null;
}
