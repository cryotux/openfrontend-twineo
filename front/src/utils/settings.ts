import { createEffect, createRoot, createSignal } from 'solid-js';
import { persisted } from './storage';

/* All settings live in this browser's localStorage only. */

export type ThemePref = 'dark' | 'light' | 'system';
export type Density = 'comfortable' | 'compact';
export type ChatFont = 'sm' | 'md' | 'lg';
export type ChatWidth = 'narrow' | 'normal' | 'wide';

export const [themePref, setThemePref] = persisted<ThemePref>(
    'pref:theme',
    'system'
);
export const [density, setDensity] = persisted<Density>(
    'pref:density',
    'comfortable'
);
export const [hideOffline, setHideOffline] = persisted<boolean>(
    'pref:hideOffline',
    false
);
export const [chatFont, setChatFont] = persisted<ChatFont>(
    'pref:chatFont',
    'md'
);
export const [chatWidth, setChatWidth] = persisted<ChatWidth>(
    'pref:chatWidth',
    'normal'
);

/* ---- theme ---- */

const mq = window.matchMedia('(prefers-color-scheme: light)'),
    [systemLight, setSystemLight] = createSignal(mq.matches);
mq.addEventListener('change', (e) => setSystemLight(e.matches));

export const resolvedTheme = (): 'dark' | 'light' =>
    themePref() === 'system'
        ? systemLight()
            ? 'light'
            : 'dark'
        : (themePref() as 'dark' | 'light');

createRoot(() =>
    createEffect(() =>
        document.documentElement.setAttribute(
            'data-theme',
            `nord-${resolvedTheme()}`
        )
    )
);

/* ---- accent color + background tone (theming) ---- */

export const ACCENTS: { id: string; label: string; hex: string }[] = [
    { id: 'default', label: 'Frost', hex: '' },
    { id: 'blue', label: 'Blue', hex: '#5e81ac' },
    { id: 'teal', label: 'Teal', hex: '#8fbcbb' },
    { id: 'green', label: 'Green', hex: '#a3be8c' },
    { id: 'yellow', label: 'Yellow', hex: '#ebcb8b' },
    { id: 'orange', label: 'Orange', hex: '#d08770' },
    { id: 'red', label: 'Red', hex: '#bf616a' },
    { id: 'purple', label: 'Purple', hex: '#b48ead' },
    { id: 'violet', label: 'Violet', hex: '#9147ff' },
];
export type Surface = 'nord' | 'darker' | 'black';
export const SURFACES: { id: Surface; label: string }[] = [
    { id: 'nord', label: 'Nord' },
    { id: 'darker', label: 'Darker' },
    { id: 'black', label: 'Black' },
];

export const [accent, setAccent] = persisted<string>('pref:accent', 'default');
export const [surface, setSurface] = persisted<Surface>('pref:surface', 'nord');

function hexToHsl(hex: string): [number, number, number] {
    const n = parseInt(hex.slice(1), 16),
        r = ((n >> 16) & 255) / 255,
        g = ((n >> 8) & 255) / 255,
        b = (n & 255) / 255,
        max = Math.max(r, g, b),
        min = Math.min(r, g, b),
        l = (max + min) / 2,
        d = max - min;
    let h = 0,
        sat = 0;
    if (d) {
        sat = d / (1 - Math.abs(2 * l - 1));
        h =
            max === r
                ? ((g - b) / d) % 6
                : max === g
                ? (b - r) / d + 2
                : (r - g) / d + 4;
        h = Math.round(h * 60);
        if (h < 0) h += 360;
    }
    return [h, Math.round(sat * 100), Math.round(l * 100)];
}

const DARK_TEXT = '220 16% 22%',
    LIGHT_TEXT = '218 27% 94%',
    // [--b1, --b2, --b3] for the darker dark-theme backgrounds
    SURFACE_VARS: Record<Exclude<Surface, 'nord'>, [string, string, string]> = {
        darker: ['222 17% 15%', '222 17% 19%', '222 18% 11%'],
        black: ['0 0% 4%', '0 0% 8%', '0 0% 0%'],
    };

function applyTheming() {
    const root = document.documentElement.style,
        vars = [
            '--p',
            '--pf',
            '--pc',
            '--a',
            '--af',
            '--ac',
            '--b1',
            '--b2',
            '--b3',
        ];
    vars.forEach((v) => root.removeProperty(v));

    const pick = ACCENTS.find((a) => a.id === accent());
    if (pick && pick.hex) {
        const [h, sat, l] = hexToHsl(pick.hex),
            // light theme needs a darker shade to stay readable on white
            lightness =
                resolvedTheme() === 'light' ? Math.min(l, 44) : Math.max(l, 62),
            main = `${h} ${sat}% ${lightness}%`,
            focus = `${h} ${sat}% ${Math.max(lightness - 8, 10)}%`,
            content = lightness > 58 ? DARK_TEXT : LIGHT_TEXT;
        root.setProperty('--p', main);
        root.setProperty('--pf', focus);
        root.setProperty('--pc', content);
        root.setProperty('--a', main);
        root.setProperty('--af', focus);
        root.setProperty('--ac', content);
    }
    if (resolvedTheme() === 'dark' && surface() !== 'nord') {
        const [b1, b2, b3] = SURFACE_VARS[surface() as 'darker' | 'black'];
        root.setProperty('--b1', b1);
        root.setProperty('--b2', b2);
        root.setProperty('--b3', b3);
    }
}

createRoot(() => createEffect(applyTheming));

/* ---- feature switches (everything on by default) ---- */

const flag = (key: string, initial = true) =>
    persisted<boolean>(`pref:${key}`, initial);

export const [shortcutsEnabled, setShortcutsEnabled] = flag('shortcuts');
export const [feedbackEnabled, setFeedbackEnabled] = flag('feedback');
export const [audioOnlyEnabled, setAudioOnlyEnabled] = flag('audioOnly');
export const [pipEnabled, setPipEnabled] = flag('pip');
export const [rewindEnabled, setRewindEnabled] = flag('rewind');
export const [chatOverlayEnabled, setChatOverlayEnabled] = flag('chatOverlay');
export const [autoHideControls, setAutoHideControls] = flag('autoHide');
export const [rememberVolume, setRememberVolume] = flag('rememberVolume');
export const [startUnmuted, setStartUnmuted] = flag('startUnmuted');
export const [rememberVodPosition, setRememberVodPosition] =
    flag('rememberVod');
export const [skeletonsEnabled, setSkeletonsEnabled] = flag('skeletons');

export const toggleTheme = () =>
    setThemePref(resolvedTheme() === 'dark' ? 'light' : 'dark');

/* ---- derived class names (full strings so Tailwind keeps them) ---- */

export const gridClass = () =>
    density() === 'compact'
        ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-3'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4';

export const chatFontClass = () =>
    ({ sm: 'text-xs', md: 'text-sm', lg: 'text-base' }[chatFont()]);

export const chatWidthClass = () =>
    ({
        narrow: 'xl:w-[18rem] 2xl:w-[20rem]',
        normal: 'xl:w-[22rem] 2xl:w-[26rem]',
        wide: 'xl:w-[28rem] 2xl:w-[34rem]',
    }[chatWidth()]);

/** forget every saved preference (favorites are kept) */
export function resetPreferences() {
    try {
        Object.keys(localStorage)
            .filter((k) => k.startsWith('pref:') || k === 'sidebar')
            .forEach((k) => localStorage.removeItem(k));
    } catch {
        /* ignore */
    }
    location.reload();
}
