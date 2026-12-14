import { createSignal } from 'solid-js';
import { persisted, read, write } from './storage';
import { rememberVodPosition, rememberVolume, startUnmuted } from './settings';

export { persisted };

/** persisted boolean signal */
function persistedFlag(key: string, initial = false) {
    const [value, setValue] = createSignal<boolean>(read(key, initial));
    return [
        value,
        (next: boolean) => {
            setValue(next);
            write(key, next);
        },
    ] as const;
}

/** true while a video player page is on screen (not persisted) */
export const [playerActive, setPlayerActive] = createSignal(false);

export const [theater, setTheater] = persistedFlag('pref:theater');
export const [chatHidden, setChatHidden] = persistedFlag('pref:chatHidden');

/** preferred live quality: 0 = auto, otherwise a video height such as 720 */
export const [preferredHeight, setPreferredHeight] = (() => {
    const [value, setValue] = createSignal<number>(read('pref:height', 0));
    return [
        value,
        (next: number) => {
            setValue(next);
            write('pref:height', next);
        },
    ] as const;
})();

/** restores volume/mute and keeps them saved while the user changes them */
export function bindVolume(video: HTMLVideoElement) {
    if (!rememberVolume()) return;
    const volume = read<number>('pref:volume', 1);
    let muted = read<boolean>('pref:muted', false);
    // a forgotten mute (or a volume turned to 0) would otherwise silence every
    // stream from then on, so by default streams start with sound
    if (startUnmuted()) muted = false;
    video.volume = volume < 0.05 && startUnmuted() ? 0.5 : Math.min(1, volume);
    video.muted = muted;

    let restoring = true;
    // the first volumechange events come from our own assignment above
    setTimeout(() => (restoring = false), 0);

    video.addEventListener('volumechange', () => {
        if (restoring) return;
        write('pref:volume', video.volume);
        write('pref:muted', video.muted);
    });
}

/* ---- VOD resume position ---- */

const POS_KEY = 'pref:vodpos';
interface PosEntry {
    t: number;
    at: number;
}

export function bindVodPosition(video: HTMLVideoElement, vodId: string) {
    if (!rememberVodPosition()) return;
    const all = () => read<Record<string, PosEntry>>(POS_KEY, {});

    const saved = all()[vodId];
    if (saved && saved.t > 10) {
        const resume = () => {
            // don't resume in the last 30s of a video
            if (!video.duration || saved.t < video.duration - 30)
                video.currentTime = saved.t;
        };
        if (video.readyState >= 1) resume();
        else video.addEventListener('loadedmetadata', resume, { once: true });
    }

    let lastSave = 0;
    const save = () => {
        const now = Date.now();
        if (now - lastSave < 5000) return;
        lastSave = now;

        const map = all();
        if (video.currentTime > 10) {
            map[vodId] = { t: Math.floor(video.currentTime), at: now };
        }
        // keep only the 50 most recent entries
        const keys = Object.keys(map).sort((a, b) => map[b].at - map[a].at);
        keys.slice(50).forEach((k) => delete map[k]);
        write(POS_KEY, map);
    };

    video.addEventListener('timeupdate', save);
    video.addEventListener('pause', () => {
        lastSave = 0;
        save();
    });
    video.addEventListener('ended', () => {
        const map = all();
        delete map[vodId];
        write(POS_KEY, map);
    });
}
