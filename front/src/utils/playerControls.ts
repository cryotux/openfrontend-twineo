import { createSignal, onCleanup } from 'solid-js';
import { feedbackEnabled, shortcutsEnabled } from './settings';

/* ---- on-screen feedback ("Paused", "Volume 80%", "+5s") ---- */

export type FeedbackIcon =
    | 'play'
    | 'pause'
    | 'volume'
    | 'mute'
    | 'back'
    | 'forward'
    | 'live'
    | 'audio'
    | 'video'
    | 'chat'
    | 'theater'
    | 'pip'
    | 'quality'
    | 'info';

export interface Feedback {
    msg: string;
    icon: FeedbackIcon;
}

export const [feedback, setFeedback] = createSignal<Feedback | null>(null);
export const [fullscreenActive, setFullscreenActive] = createSignal(false);
let feedbackTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(msg: string, icon: FeedbackIcon = 'info') {
    if (!feedbackEnabled()) return;
    setFeedback({ msg, icon }); // a new object restarts the animation
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => setFeedback(null), 1100);
}

/* ---- video helpers ---- */

/** seeks relative to now (clamped to what can be seeked); returns seconds moved */
export function seekBy(v: HTMLVideoElement, seconds: number, silent = false) {
    const sk = v.seekable,
        start = sk.length ? sk.start(0) : 0,
        end = sk.length ? sk.end(sk.length - 1) : v.duration || Infinity,
        before = v.currentTime;
    v.currentTime = Math.min(Math.max(before + seconds, start), end);
    const moved = v.currentTime - before;
    if (!silent)
        toast(
            `${seconds > 0 ? '+' : '−'}${Math.abs(Math.round(seconds))}s`,
            seconds > 0 ? 'forward' : 'back'
        );
    return moved;
}

export function volumeBy(v: HTMLVideoElement, delta: number) {
    v.muted = false;
    v.volume = Math.min(
        1,
        Math.max(0, Math.round((v.volume + delta) * 20) / 20)
    );
    toast(
        `Volume ${Math.round(v.volume * 100)}%`,
        v.volume === 0 ? 'mute' : 'volume'
    );
}

export function toggleMute(v: HTMLVideoElement) {
    v.muted = !v.muted;
    toast(v.muted ? 'Muted' : 'Unmuted', v.muted ? 'mute' : 'volume');
}

export function togglePlay(v: HTMLVideoElement) {
    if (v.paused) {
        v.play().catch(() => {});
        toast('Play', 'play');
    } else {
        v.pause();
        toast('Paused', 'pause');
    }
}

export const pipSupported = () =>
    'pictureInPictureEnabled' in document && document.pictureInPictureEnabled;

export function togglePip(v: HTMLVideoElement) {
    if (!pipSupported())
        return toast('Picture-in-picture is not supported', 'pip');
    if (document.pictureInPictureElement)
        document.exitPictureInPicture().catch(() => {});
    else v.requestPictureInPicture().catch(() => {});
}

/* ---- fullscreen of a wrapper (player + chat overlay) ---- */

export function createStage() {
    let el: HTMLElement | undefined;
    const sync = () => {
        const on = !!el && document.fullscreenElement === el;
        setFullscreenActive(on);
    };
    document.addEventListener('fullscreenchange', sync);
    onCleanup(() => {
        document.removeEventListener('fullscreenchange', sync);
        if (document.fullscreenElement === el)
            document.exitFullscreen().catch(() => {});
        setFullscreenActive(false);
    });
    return {
        ref: (e: HTMLElement) => (el = e),
        toggle: () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else el?.requestFullscreen().catch(() => {});
        },
    };
}

/* ---- keyboard ---- */

export function bindShortcuts(
    handlers: Record<string, (e: KeyboardEvent) => void>
) {
    const onKey = (e: KeyboardEvent) => {
        if (!shortcutsEnabled()) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target as HTMLElement | null,
            tag = t?.tagName;
        if (
            tag === 'INPUT' ||
            tag === 'TEXTAREA' ||
            tag === 'SELECT' ||
            t?.isContentEditable
        )
            return;
        // let a focused button/link handle Space and Enter itself
        if (
            (tag === 'BUTTON' || tag === 'A') &&
            (e.key === ' ' || e.key === 'Enter')
        )
            return;
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key,
            h = handlers[key];
        if (h) {
            e.preventDefault();
            h(e);
        }
    };
    window.addEventListener('keydown', onKey);
    onCleanup(() => window.removeEventListener('keydown', onKey));
}

export const SHORTCUTS: { keys: string; what: string; where: string }[] = [
    { keys: 'Space / K', what: 'Play or pause', where: 'Live & VOD' },
    { keys: 'M', what: 'Mute', where: 'Live & VOD' },
    { keys: '↑ / ↓', what: 'Volume up / down', where: 'Live & VOD' },
    {
        keys: '← / →',
        what: 'Back / forward 5 s (J / L: 10 s)',
        where: 'Live & VOD',
    },
    {
        keys: 'F',
        what: 'Fullscreen (chat overlays the video)',
        where: 'Live & VOD',
    },
    { keys: 'T', what: 'Theater mode', where: 'Live & VOD' },
    { keys: 'C', what: 'Show or hide chat', where: 'Live & VOD' },
    { keys: 'P', what: 'Picture-in-picture', where: 'Live & VOD' },
    { keys: 'A', what: 'Audio only', where: 'Live' },
    { keys: 'Shift + ←', what: 'Back 30 s', where: 'Live' },
    { keys: 'Shift + →  / G', what: 'Jump to live', where: 'Live' },
];
