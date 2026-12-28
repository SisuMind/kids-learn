import { type PalProfile, type Summary } from './index';
export interface Household {
    schema: 1;
    revision: number;
    profiles: PalProfile[];
}
export declare function projectPals(profiles: PalProfile[]): PalProfile[];
export declare function readKidsHousehold(): Promise<Household | undefined>;
export declare function syncKidsHousehold(profiles: PalProfile[], isCurrent: () => boolean): Promise<"stale" | "unchanged" | "saved">;
export declare function clearKidsHousehold(isCurrent: () => boolean): Promise<boolean>;
export declare function projectSummaries(profiles: PalProfile[]): Summary[];
export declare function syncFinnishHousehold(latest: () => PalProfile | undefined): Promise<void>;
