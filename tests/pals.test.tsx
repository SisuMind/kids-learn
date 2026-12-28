import { applyCare, companion } from '../src/lib/companion';
import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PetView } from '../src/components/PetView';
import { AppProvider } from '../src/state/AppContext';
import { availableStars, createInitialState, createProfile, emptyDay, feedPet, wearCoat } from '../src/lib/engine';
import { provisions, selectPal, species, stageLabel, useHome, ownsHome } from '../src/lib/pals';
import { clearPals, creditGroup, EVENT_PREFIX, PAL_KEY, publishPals, readEvents } from '../src/lib/palBridge';
import { parseBackup, serializeBackup } from '../src/lib/storage';

const day = '2026-12-27';
function profile() {
  const p = createProfile('学习者','fox',day);
  p.days[day] = { ...emptyDay(day), starsEarned: 10 };
  return p;
}
function storage() {
  const s = Object.assign(Object.create(null), {
    getItem(k: string) { return s[k] ?? null; },
    setItem(k: string, value: string) { s[k] = value; },
    removeItem(k: string) { delete s[k]; },
  });
  vi.stubGlobal('localStorage', s);
}
afterEach(() => vi.unstubAllGlobals());

it('renders all eight companions and the mascot', () => {
  storage();
  const html = renderToStaticMarkup(<AppProvider><PetView /></AppProvider>);
  for (const id of [...species, 'sisu']) expect(html).toContain('pals/' + id + '.svg');
});

it('retains legacy nicknames, growth and dates on switching without charging stars', () => {
  const p = profile();
  delete p.pet.species;
  p.pet.careCount = 10;
  const pine = selectPal(p, 'pine', day);
  expect(stageLabel(pine.pet)).toBe('初遇');
  const cared = feedPet(pine, provisions[0]!, day).profile;
  const returned = selectPal(cared, 'fox', '2027-01-02');
  expect(returned.pet).toMatchObject({ name:'小星',careCount:10,lastDecayDate:'2027-01-02' });
  expect(availableStars(returned)).toBe(9);
  expect(selectPal(returned, 'pine', '2027-01-03').pet.careCount).toBe(1);
});

it('charges once per child across all companions, never below zero', () => {
  const p = wearCoat(profile(), 'aurora', day);
  const next = wearCoat(selectPal(p,'rabbit',day), 'aurora', day);
  expect(availableStars(next)).toBe(6);
  expect(next.purchases).toHaveLength(1);
  const other = createProfile('其他','cat',day);
  expect(wearCoat(other,'aurora',day)).toBe(other);
});

it('preserves the wardrobe on import, drops consent and rejects unknown artwork', () => {
  const state = createInitialState();
  state.profiles = [{ ...selectPal(wearCoat(profile(),'berry',day), 'cat', day), sharePal: true }];
  const raw = serializeBackup(state);
  const restored = parseBackup(raw)!.profiles[0]!;
  expect(restored.resting?.fox?.coat).toBe('berry');
  expect(restored.sharePal).toBeUndefined();
  expect(parseBackup(raw.replace('"species": "cat"', '"species": "../unknown"'))).toBeNull();
});

it('credits only the chosen child, observes the cap and ignores duplicate awards', () => {
  const p = profile();
  const event = { id: p.id, group:'sample', date:day };
  expect(creditGroup(p,event,day)).toBe(p);
  p.sharePal = true;
  p.settings.dailyStarCap = 11;
  expect(creditGroup(p,{...event,id:'other'},day)).toBe(p);
  const earned = creditGroup(p,event,day);
  expect(availableStars(earned)).toBe(11);
  expect(creditGroup(earned,event,day)).toBe(earned);
  expect(availableStars(creditGroup(earned,{...event,group:'again'},day))).toBe(11);
});

it('publishes only opted-in summaries and acknowledges saved events', () => {
  storage();
  const state = createInitialState();
  const p = profile();
  p.sharePal = true;
  state.profiles.push(p);
  publishPals(state);
  const raw = localStorage.getItem(PAL_KEY)!;
  expect(JSON.parse(raw)).toHaveLength(1);
  expect(raw).not.toContain(p.name);
  const event = {id:p.id,group:'abc',date:day};
  localStorage.setItem(EVENT_PREFIX+p.id+':abc', JSON.stringify(event));
  expect(readEvents()).toEqual([event]);
  state.profiles[1] = creditGroup(p,event,day);
  publishPals(state);
  expect(readEvents()).toEqual([]);
  clearPals();
  expect(localStorage.getItem(PAL_KEY)).toBeNull();
});

it('restores a saved goal and never charges twice after a backup round trip', () => {
  const state = createInitialState();
  const p = state.profiles[0]!;
  p.goal = 'garden';
  p.days[day] = { ...emptyDay(day), starsEarned: 20 };
  const restored = parseBackup(serializeBackup(state))!.profiles[0]!;
  expect(restored.goal).toBe('garden');
  state.profiles[0] = useHome(restored, 'garden', day);
  const owned = parseBackup(serializeBackup(state))!.profiles[0]!;
  expect(owned.goal).toBeUndefined();
  expect(ownsHome(owned, 'garden')).toBe(true);
  expect(useHome(owned, 'garden', day).purchases).toHaveLength(1);
  expect(availableStars(owned)).toBe(0);
});

it('transfers an invited pal once and revokes persistent links without touching existing profiles', async () => {
  storage();
  const sdk = await import('../src/lib/pals');
  const fi = sdk.createConnection();
  expect(fi.adopt('pine','Mänty',day)).toBe(true);
  const id = fi.current()!.id;
  const state = createInitialState();
  const before = structuredClone(state.profiles[0]);
  const fresh = createProfile('Mänty','fox',day);
  expect(sdk.acceptOffer(fresh,id,day)).toBeUndefined();
  for (let i=0; i<8; i++) fi.complete('test-'+i,day);
  expect(fi.balance(day)).toBe(12);
  expect(fi.care(id,'apple',day)).toBe(true);
  expect(fi.care(id,'play',day)).toBe(true);
  fi.offer(id,true);
  const accepted = sdk.acceptOffer(fresh,id,day)!;
  expect(accepted.pet.species).toBe('pine');
  expect(availableStars(accepted)).toBe(10);
  expect(accepted.pet.bond).toBe(6);
  expect(accepted.pet.careCount).toBe(1);
  expect(sdk.offeredPal()?.id).toBe(id);
  state.profiles.push(accepted);
  publishPals(state);
  expect(sdk.localAdoption()).toBeUndefined();
  expect(sdk.acceptOffer(fresh,id,day)).toBeUndefined();
  expect(state.profiles[0]).toEqual(before);
  const restored=parseBackup(serializeBackup(state))!.profiles[1]!;
  expect(restored.id).toBe(id);
  expect(restored.pet.bond).toBe(6);
  expect(availableStars(restored)).toBe(10);
  const reload = sdk.createConnection();
  expect(reload.current()?.id).toBe(id);
  expect(reload.complete('another',day)).toBe(true);
  expect(readEvents()[0]!.id).toBe(id);
  accepted.sharePal=false;
  publishPals(state);
  expect(reload.current()).toBeUndefined();
  accepted.sharePal=true;
  publishPals(state);
  expect(reload.current()).toBeUndefined();
});

it('previews four shapes while selecting the correct saved stage and keeping the wallet intact',()=>{
  storage()
  const state=createInitialState()
  const child=state.profiles[0]!
  child.pet.species='cactus'
  child.pet.careCount=10
  localStorage.setItem('kids-learn:v1',JSON.stringify(state))
  const html=renderToStaticMarkup(<AppProvider><PetView /></AppProvider>)
  for (const n of [0,1,2,3]) expect(html).toContain('pals/cactus-'+n+'.svg')
  expect(html).toContain('data-level="2" data-species="cactus"')
  expect(html).toContain('aria-current="step"')
  expect(localStorage.getItem('kids-learn:v1')).toBe(JSON.stringify(state))
})

it('puts live growth and care ahead of the picker for a fully grown pal',()=>{
  storage()
  const state=createInitialState()
  state.profiles[0]!.pet.careCount=32
  localStorage.setItem('kids-learn:v1',JSON.stringify(state))
  const html=renderToStaticMarkup(<AppProvider><PetView /></AppProvider>)
  expect(html).toContain('已成为森林守护者')
  expect(html).toContain('aria-label="本阶段成长进度" value="1" max="1"')
  expect(html.indexOf('id="pal-care"')).toBeLessThan(html.indexOf('id="pal-picker"'))
  expect(html).not.toContain('再照顾')
})

it('restores equipped accessories and rejects unpaid or duplicate unlocks',async()=>{
  const sdk=await import('../src/lib/pals')
  const state=createInitialState()
  const p=profile()
  state.profiles=[sdk.dress(p,['cap','tie'],day,7)]
  const raw=serializeBackup(state)
  expect(parseBackup(raw)!.profiles[0]!.pet.outfit).toEqual(['cap','tie'])
  const child=state.profiles[0]!
  child.purchases.push(child.purchases[0]!)
  expect(parseBackup(serializeBackup(state))).toBeNull()
  child.purchases=[]
  expect(parseBackup(serializeBackup(state))).toBeNull()
})

it('guards floating care against profile switches, changed species and parent restrictions', () => {
  const child = profile();
  const actor = companion(child);
  const sibling = profile();
  const plant = selectPal(child,'pine',day);
  expect(applyCare(sibling,actor,'water',day)).toBe(sibling);
  expect(applyCare(plant,actor,'spray',day)).toBe(plant);
  const blocked = {...child,blockPalDock:true};
  expect(applyCare(blocked,actor,'water',day)).toBe(blocked);
  const fed = applyCare(child,actor,'water',day);
  expect(availableStars(fed)).toBe(9);
  expect(applyCare(fed,actor,'water',day)).toBe(fed);
  expect(fed.pet.careCount).toBe(1);
  const played = applyCare(fed,actor,'play',day);
  expect(applyCare(played,actor,'play',day)).toBe(played);
  expect(availableStars(played)).toBe(9);
});

it('preserves family controls on restore without granting sharing', () => {
  const state = createInitialState();
  const saved = {...profile(),blockPalDock:true,mutePal:true,sharePal:true};
  state.profiles=[saved];
  state.activeProfileId=saved.id;
  const child = parseBackup(serializeBackup(state))!.profiles[0]!;
  expect(child).toMatchObject({blockPalDock:true,mutePal:true});
  expect(child.sharePal).toBeUndefined();
  expect(parseBackup(JSON.stringify({...state,profiles:[{...saved,mutePal:'no'}]}))).toBeNull();
});

it('upgrades former defaults while preserving custom pet names, outfits and progress', () => {
  const state = createInitialState();
  const child = state.profiles[0]!;
  child.purchases = [{ itemId: 'wear-pot', price: 4, date: day }];
  child.pet = { ...child.pet, species: 'pine', name: '小松树', careCount: 25, outfit: ['pot'] };
  child.resting = {
    sunflower: { ...child.pet, species: 'sunflower', name: '向日葵' },
    cactus: { ...child.pet, species: 'cactus', name: '小夜' },
  };
  const restored = parseBackup(serializeBackup(state))!.profiles[0]!;
  expect(restored.pet).toMatchObject({ name: '考拉', careCount: 25, outfit: ['pot'] });
  expect(restored.resting?.sunflower?.name).toBe('驯鹿');
  expect(restored.resting?.cactus?.name).toBe('小夜');
  expect(restored.purchases).toEqual(child.purchases);
  storage();
  const html = renderToStaticMarkup(<AppProvider><PetView /></AppProvider>);
  for (const name of ['考拉','驯鹿','猫头鹰','Koala','Poro','Pöllö']) expect(html).toContain(name);
});
