import { createElement } from 'react';
import { pals, stageIndex } from '../lib/pals';
import type { PetState } from '../types';

export const palImage = (id: keyof typeof pals | 'sisu') => import.meta.env.BASE_URL + 'pals/' + id + '.svg';

export function PetArt({ pet, size = 76, reaction }: { pet: PetState; size?: number; reaction?: string }) {
  const id = pet.species ?? 'fox';
  return createElement('sisu-pal', {
    class: 'pal-art', reaction, outfit: pet.outfit?.join(','), label: pet.name, species: id, coat: pet.coat ?? 'classic',
    base: import.meta.env.BASE_URL + 'pals/', level: stageIndex(pet.careCount),
    style: { width: size, height: size },
  });
}
