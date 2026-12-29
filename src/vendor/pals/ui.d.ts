import type { Summary, PalProfile, Accessory, ShopItem } from './index';
export declare function lumiPreview(pal?: Summary): boolean;
export interface ActorHost {
    base: string;
    current(): Summary | undefined;
    sound?(cue: string): void;
    soundEnabled?(): boolean;
    audioBusy?(): boolean;
}
export interface PalEffects {
    draw(parent: HTMLElement, pal: Summary): HTMLElement | undefined;
    pose(actor: HTMLElement, kind: string): void;
    react(actor: HTMLElement, kind: string, options: {
        prefs: {
            sound: boolean;
        };
    }): void;
}
export declare const createPalEffects: (host: ActorHost) => PalEffects;
export declare const playCompanionCue: (name: string, mixer?: AudioContext) => void;
export declare const companionCues: Readonly<Record<string, unknown>>;
export interface DockHost extends ActorHost {
    storageKey: string;
    foods?: ShopItem[];
    tools?(body: HTMLElement, sheet: HTMLDialogElement): void;
    careProfile(day: string): PalProfile | undefined;
    care(id: string, action: string | {
        ids: Accessory[];
        quote: number;
    }, day: string): boolean;
    paused?(): boolean;
    homeLabel?: string;
    scene?: string;
    day(): string;
    theme?: string;
    insets?(): {
        top: number;
        bottom: number;
    };
    peek?(): boolean;
    obscured?(): boolean;
}
export interface DockView {
    view: string;
    phase?: string | null;
    lang: 'zh' | 'en';
    hidden?: boolean;
    practice?: boolean;
    reward?: boolean;
    refresh(): void;
    manage(): void;
}
export interface PalDock {
    sync(view: DockView): void;
    open(quick?: boolean): void;
    close(): void;
    refresh(): void;
    settings(parent: HTMLElement): void;
    celebrate(feedback?: 'stars' | 'streak' | 'complete'): void;
    feedback(kind: 'correct' | 'stars' | 'streak' | 'complete'): void;
    place(): void;
    greet(): void;
    destroy(): void;
    effects: PalEffects;
}
export declare const createPalDock: (host: DockHost) => PalDock;
