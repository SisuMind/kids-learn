import { createElement, useLayoutEffect, useRef } from 'react';
import { pals, stageIndex, createPalEffects, isPlant } from '../lib/pals';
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


// The forest preview uses a silent live actor. Petting or previewing another
// growth stage is cosmetic and never triggers a purchase or daily reward.
export function ForestActor({pet,size,reaction}: {pet:PetState; size:number; reaction?:string}) {
  const ref = useRef<HTMLButtonElement>(null);
  const species = pet.species ?? 'fox';
  const level = stageIndex(pet.careCount);
  const last = useRef(reaction);
  const pose = useRef<(kind:string)=>void>(()=>{});
  useLayoutEffect(() => {
    const host = ref.current!;
    const pal = {id:'preview', name:pet.name, species, level, coat:pet.coat ?? 'classic', outfit:pet.outfit};
    const effects = createPalEffects({base:import.meta.env.BASE_URL+'pals/',current:()=>pal});
    const actor = effects.draw(host,pal);
    if (!actor) return;
    pose.current = kind => effects.pose(actor,kind);
    return () => { actor.remove(); };
  },[species,level,pet.coat,pet.outfit,pet.name]);
  useLayoutEffect(() => {
    if (reaction && reaction !== last.current) pose.current(reaction.split(':')[0] || 'play');
    last.current = reaction;
  },[reaction]);
  return <button type="button" className="forest-actor" ref={ref} data-level={level} data-species={species}
    style={{width:size}} aria-label={'和'+pet.name+'打招呼'}
    onPointerMove={e=>{
      const rect=e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--gaze',((e.clientX-rect.left)/rect.width-.5)*9+'px');
    }}
    onPointerLeave={e=>e.currentTarget.style.removeProperty('--gaze')}
    onClick={e=>{
      const r=e.currentTarget.getBoundingClientRect();
      const wave=e.detail>0 && e.clientY>r.top+r.height*.68;
      pose.current(wave || isPlant(species) ? 'wave' : 'play');
    }} />;
}
