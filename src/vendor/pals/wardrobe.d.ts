import { type PalProfile } from './index';
import { type Accessory } from './outfit';
export declare function mountWardrobe(host: HTMLElement, profile: PalProfile, base: string, lang: 'zh' | 'en', apply: (ids: Accessory[], quote: number) => void): void;
