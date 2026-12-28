import { type PalProfile, type Species, type PurchaseRecord } from './index';
export declare const accessories: {
    readonly cap: {
        readonly plant: false;
        readonly slot: 0;
        readonly price: 4;
        readonly zh: "极光帽";
        readonly en: "Aurora cap";
    };
    readonly bow: {
        readonly plant: false;
        readonly slot: 0;
        readonly price: 3;
        readonly zh: "莓果发结";
        readonly en: "Berry bow";
    };
    readonly scarf: {
        readonly plant: false;
        readonly slot: 1;
        readonly price: 4;
        readonly zh: "暖冬围巾";
        readonly en: "Winter scarf";
    };
    readonly tie: {
        readonly plant: false;
        readonly slot: 1;
        readonly price: 3;
        readonly zh: "薄荷领结";
        readonly en: "Mint tie";
    };
    readonly butterfly: {
        readonly plant: false;
        readonly slot: 0;
        readonly price: 4;
        readonly zh: "紫蝶";
        readonly en: "Butterfly";
    };
    readonly blossom: {
        readonly plant: false;
        readonly slot: 0;
        readonly price: 3;
        readonly zh: "春日花";
        readonly en: "Blossom";
    };
    readonly pot: {
        readonly plant: false;
        readonly slot: 1;
        readonly price: 4;
        readonly zh: "星星项链";
        readonly en: "Star pendant";
    };
    readonly garland: {
        readonly plant: false;
        readonly slot: 1;
        readonly price: 3;
        readonly zh: "彩旗";
        readonly en: "Bunting";
    };
};
export type Accessory = keyof typeof accessories;
export declare const accessoryIds: Accessory[];
export declare function validOutfit(kind: Species | undefined, ids: unknown): ids is Accessory[];
export declare const ownsAccessory: (rows: PurchaseRecord[], id: Accessory) => boolean;
export declare function validWardrobe(rows: PurchaseRecord[]): boolean;
export declare function outfitCost(p: PalProfile, ids: Accessory[]): number;
export declare function dress<T extends PalProfile>(p: T, ids: Accessory[], date: string, quote: number): T;
