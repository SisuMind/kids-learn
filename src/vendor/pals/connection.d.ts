import { type Species, type Summary, type PalProfile } from './index';
export declare const LOCAL_PAL = "sisumind:fi:pet:v1";
export declare const REMEMBER = "sisumind:fi:connection:v1";
interface Adoption {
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
export declare function createConnection(): {
    companions: () => Summary[];
    current: () => Summary | undefined;
    choose: (id: string, persist?: boolean) => boolean;
    complete: (group: string, date: string) => boolean;
    disconnect: () => void;
    adopt: (kind: Species, name: string, date: string) => boolean;
    offer: (id: string, offered: boolean) => boolean;
    balance: (today: string) => number;
    reset: () => void;
    persistent: () => boolean;
};
export {};
