import { dress, feedPet, garden, isPlant, provisions, spendTime, stageIndex } from './pals';
import type { DockHost, Summary } from './pals';
import type { Profile } from '../types';

export function companion(profile: Profile): Summary {
  const {pet,id} = profile;
  return {id, name:pet.name, species:pet.species ?? 'fox', level:stageIndex(pet.careCount),
    coat:pet.coat ?? 'classic', outfit:pet.outfit};
}

// Keep this transaction pure. React may replay an updater, and the active
// child, outfit quote or wallet may have changed since the sheet was drawn.
export function applyCare(profile:Profile, expected:Summary, action:Parameters<DockHost['care']>[1], date:string):Profile {
  const current = companion(profile);
  if (profile.hidePal || profile.blockPalDock || expected.id !== current.id || expected.species !== current.species ||
      date < profile.pet.lastDecayDate) return profile;
  if (typeof action === 'object') return dress(profile,action.ids,date,action.quote);
  if (action === 'play') return spendTime(profile,date);
  const inventory = isPlant(current.species) ? garden : provisions;
  const item = inventory.find(entry => entry.id === action);
  return item ? feedPet(profile,item,date).profile : profile;
}
