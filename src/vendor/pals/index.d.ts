import type { Accessory } from './outfit';
export * from './outfit';
export * from './connection';
export interface ShopItem {
    id: string;
    name: string;
    price: number;
    water: number;
    food: number;
    mood: number;
    description: string;
    icon: 'water' | 'milk' | 'apple' | 'sandwich' | 'fish' | 'cake' | 'star';
}
export type Species = 'rabbit' | 'cat' | 'dog' | 'squirrel' | 'fox' | 'pine' | 'sunflower' | 'cactus';
export type Coat = 'classic' | 'aurora' | 'berry';
export interface PetState {
    species?: Species;
    coat?: Coat;
    outfit?: Accessory[];
    name: string;
    water: number;
    food: number;
    mood: number;
    careCount: number;
    bond?: number;
    lastPlayDate?: string;
    lastDecayDate: string;
    bornDate: string;
}
export interface PurchaseRecord {
    date: string;
    itemId: string;
    price: number;
}
export interface PalProfile {
    id: string;
    createdAt: string;
    settings: {
        dailyStarCap: number;
    };
    days: Record<string, {
        starsEarned: number;
    }>;
    pet: PetState;
    resting?: Partial<Record<Species, PetState>>;
    sharePal?: boolean;
    finnishGroups?: string[];
    purchases: PurchaseRecord[];
    home?: HomeId;
    goal?: HomeId;
}
export declare const provisions: ShopItem[];
export declare const pals: {
    readonly rabbit: readonly ["小兔子", "Pupu"];
    readonly cat: readonly ["小猫", "Kissa"];
    readonly dog: readonly ["小狗", "Koira"];
    readonly squirrel: readonly ["小松鼠", "Orava"];
    readonly fox: readonly ["小狐狸", "Kettu"];
    readonly pine: readonly ["考拉", "Koala"];
    readonly sunflower: readonly ["驯鹿", "Poro"];
    readonly cactus: readonly ["猫头鹰", "Pöllö"];
};
export declare const species: Species[];
export declare const coats: Record<Coat, {
    label: string;
    price: number;
}>;
export declare const coatIds: Coat[];
export declare function animalName(kind: Species | undefined, name: string): string;
export declare const isPlant: (_id?: Species) => boolean;
export declare const milestones: readonly [0, 3, 10, 25];
export declare const stageIndex: (n: number) => number;
export declare function stageLabel(pet: Pick<PetState, 'species' | 'careCount'>, lang?: 'zh' | 'en'): string;
export declare function palSummary(pet: PetState, lang?: 'zh' | 'en'): {
    level: number;
    next: 0 | 3 | 10 | 25 | undefined;
    stage: string;
    remaining: number;
    value: number;
    max: number;
    look: string;
    stats: readonly [readonly ["Water" | "水分", number, "water"], readonly ["养分" | "Nutrients" | "饱腹" | "Food", number, "apple"], readonly ["心情" | "Mood", number, "star"], readonly ["亲密度" | "Bond", number, "paw"]];
};
export declare function selectPal<T extends PalProfile>(profile: T, id: Species, date: string): T;
export declare const garden: ShopItem[];
export declare const ownsCoat: (p: PalProfile, id: Coat) => boolean;
export declare function totalStarsEarned(profile: PalProfile): number;
export declare function availableStars(profile: PalProfile): number;
export declare function spentStars(profile: PalProfile): number;
export declare function petStage(careCount: number): {
    key: 'egg' | 'baby' | 'buddy' | 'guardian';
    name: string;
};
/** Decay by local calendar day, with a floor so the pet never dies. */
export declare function decayPet(pet: PetState, date: string): PetState;
/** One wardrobe per child. All their companions can wear an unlocked colour. */
export declare function wearCoat<T extends PalProfile>(profile: T, coat: Coat, date: string): T;
export declare const PAL_KEY = "sisumind:pals:v1";
export declare const EVENT_PREFIX: string;
export interface GroupEvent {
    id: string;
    group: string;
    date: string;
}
export declare function readEvents(): GroupEvent[];
export declare function creditGroup<T extends PalProfile>(p: T, e: GroupEvent, today: string): T;
export declare function publishPals(state: {
    profiles: PalProfile[];
}): void;
export declare function clearPals(): void;
export declare const bondOf: (pet: PetState) => number;
export declare function spendTime<T extends PalProfile>(profile: T, date: string): T;
export declare function wallet(profile: PalProfile, date: string): {
    available: number;
    earned: number;
    spent: number;
    cap: number;
};
export declare function carePreview(p: PalProfile, item: ShopItem, date: string): {
    pet: PetState;
    free: boolean;
    water: number;
    food: number;
    mood: number;
    reason: string;
};
export declare function feedPet<T extends PalProfile>(profile: T, item: ShopItem, date: string): {
    profile: T;
    ok: boolean;
    reason: string;
};
export declare const homes: {
    readonly meadow: {
        readonly label: "春日草地";
        readonly price: 0;
    };
    readonly garden: {
        readonly label: "花园小径";
        readonly price: 20;
    };
    readonly cabin: {
        readonly label: "森林树屋";
        readonly price: 40;
    };
    readonly lights: {
        readonly label: "极光之夜";
        readonly price: 80;
    };
};
export type HomeId = keyof typeof homes;
export declare const homeIds: HomeId[];
export declare const ownsHome: (p: PalProfile, id: HomeId) => boolean;
export declare function useHome<T extends PalProfile>(p: T, id: HomeId, date: string): T;
export interface Summary {
    id: string;
    name: string;
    species: Species;
    coat: Coat;
    level: number;
    outfit?: Accessory[];
}
export * from './actor';
export * from './storage';
export * from './wardrobe';
export * from './ui';
