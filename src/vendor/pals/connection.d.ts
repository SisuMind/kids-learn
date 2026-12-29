import { type Accessory } from './outfit';
import { type PetState, type PurchaseRecord, type Species, type Summary, type PalProfile } from './index';
export declare const LOCAL_PAL = "sisumind:fi:pet:v1";
export declare const REMEMBER = "sisumind:fi:connection:v1";
interface Care {
    pet: Pick<PetState, 'outfit' | 'food' | 'water' | 'mood' | 'careCount' | 'bond' | 'lastPlayDate' | 'lastDecayDate'>;
    purchases: PurchaseRecord[];
    receipts?: Record<string, number>;
}
interface Adoption {
    care?: Care;
    id: string;
    species: Species;
    name: string;
    date: string;
    offered: boolean;
}
export declare function localAdoption(): Adoption | undefined;
export declare function offeredPal(): Adoption | undefined;
export declare function acceptOffer<T extends PalProfile>(fresh: T, id: string, today: string): T | undefined;
export declare function reconcileConnections(shared: PalProfile[]): void;
interface LearningWallet {
    prices: Record<string, number>;
    available(receipts: Record<string, number>): number;
    ready(): boolean;
    settled(receipts: Record<string, number>): void;
}
export declare function createConnection(wallet?: LearningWallet): {
    foods: {
        price: number;
        id: string;
        name: string;
        water: number;
        food: number;
        mood: number;
        description: string;
        icon: "water" | "milk" | "apple" | "sandwich" | "fish" | "cake" | "star";
    }[];
    changeSpecies: (id: string, kind: Species) => boolean;
    companions: () => Summary[];
    current: () => Summary | undefined;
    choose: (id: string, persist?: boolean) => boolean;
    careProfile: (today: string) => {
        pet: PetState;
        sharePal: boolean;
        id: string;
        createdAt: string;
        settings: {
            dailyStarCap: number;
        };
        days: Record<string, {
            starsEarned: number;
        }>;
        resting?: Partial<Record<Species, PetState>>;
        finnishGroups?: string[];
        purchases: PurchaseRecord[];
        home?: import("./index").HomeId;
        goal?: import("./index").HomeId;
    } | undefined;
    care: (id: string, action: string | {
        ids: Accessory[];
        quote: number;
    }, today: string) => boolean;
    complete: (group: string, date: string) => boolean;
    disconnect: () => void;
    adopt: (kind: Species, name: string, date: string) => boolean;
    offer: (id: string, offered: boolean) => boolean;
    balance: (today: string) => number;
    reset: () => void;
    persistent: () => boolean;
};
export {};
