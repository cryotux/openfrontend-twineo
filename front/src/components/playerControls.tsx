import {
    Component,
    For,
    Show,
    createSignal,
    onCleanup,
    onMount,
} from 'solid-js';
import {
    FiCheck,
    FiExternalLink,
    FiHeadphones,
    FiMaximize,
    FiMinimize,
    FiPause,
    FiPlay,
    FiRadio,
    FiRewind,
    FiSettings,
    FiVolume1,
    FiVolume2,
    FiVolumeX,
} from 'solid-icons/fi';
import {
    pipSupported,
    toast,
    togglePlay,
    fullscreenActive,
} from '../utils/playerControls';
import {
    audioOnlyEnabled,
    autoHideControls,
    pipEnabled,
    rewindEnabled,
} from '../utils/settings';

export interface QualityOption {
    label: string;
    value: number; // video height, 0 = auto
}

const fmt = (sec: number) => {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const h = Math.floor(sec / 3600),
        m = Math.floor((sec % 3600) / 60),
        s = Math.floor(sec % 60),
        pad = (n: number) => String(n).padStart(2, '0');
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};

/** thin icon button that never keeps keyboard focus (so Space keeps meaning "play") */
const Ctl: Component<{
    title: string;
    onClick: () => void;
    active?: boolean;
    class?: string;
    children: any;
}> = (props) => (
    <button
        class={`h-9 min-w-9 px-2 inline-flex items-center justify-center gap-1.5 rounded-lg text-white/90 hover:bg-white/15 hover:text-white transition-colors ${
            props.active ? 'bg-white/20 text-white' : ''
        } ${props.class ?? ''}`}
        title={props.title}
        aria-label={props.title}
        onClick={(e) => {
            props.onClick();
            e.currentTarget.blur();
        }}
    >
        {props.children}
    </button>
);

const TheaterIcon: Component<{ on: boolean }> = (props) => (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <rect
            x="2"
            y={props.on ? 4 : 6}
            width="20"
            height={props.on ? 16 : 12}
            rx="2"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
        />
    </svg>
);

const PlayerControls: Component<{
    video: () => HTMLVideoElement | undefined;
    live: boolean;
    qualities: QualityOption[];
    quality: number;
    onQuality: (value: number) => void;
    audio?: { on: boolean; toggle: () => void };
    onBack30?: () => void;
    onGoLive?: () => void;
    theater: boolean;
    onTheater?: () => void;
    onFullscreen: () => void;
    onPip?: () => void;
    /** nothing but the video: used while audio-only so the bar stays usable */
    audioOnly?: boolean;
}> = (props) => {
    const [time, setTime] = createSignal(0),
        [start, setStart] = createSignal(0), // seekable window
        [end, setEnd] = createSignal(0),
        [buffered, setBuffered] = createSignal(0),
        [paused, setPaused] = createSignal(true),
        [waiting, setWaiting] = createSignal(true),
        [volume, setVolume] = createSignal(1),
        [muted, setMuted] = createSignal(false),
        [atLive, setAtLive] = createSignal(true),
        [shown, setShown] = createSignal(true),
        [menu, setMenu] = createSignal(false),
        [hover, setHover] = createSignal<number | null>(null),
        [drag, setDrag] = createSignal<number | null>(null);

    let root!: HTMLDivElement,
        bar!: HTMLDivElement,
        hideTimer: ReturnType<typeof setTimeout> | undefined,
        clickTimer: ReturnType<typeof setTimeout> | undefined;

    const v = () => props.video();

    const sync = () => {
        const el = v();
        if (!el) return;
        const sk = el.seekable,
            s = sk.length ? sk.start(0) : 0,
            e = sk.length ? sk.end(sk.length - 1) : el.duration || 0;
        setTime(el.currentTime);
        setStart(s);
        setEnd(props.live ? e : el.duration || 0);
        const b = el.buffered;
        setBuffered(b.length ? b.end(b.length - 1) : 0);
        setPaused(el.paused);
        setVolume(el.volume);
        setMuted(el.muted);
        if (props.live) {
            // hysteresis: the live badge must not flip back and forth
            const behind = e - el.currentTime;
            if (behind < 4) setAtLive(true);
            else if (behind > 10) setAtLive(false);
        }
    };

    const wake = () => {
        setShown(true);
        clearTimeout(hideTimer);
        if (!autoHideControls()) return;
        hideTimer = setTimeout(() => {
            const el = v();
            if (el && !el.paused && !menu() && drag() === null) setShown(false);
        }, 2800);
    };

    onMount(() => {
        const el = v();
        if (!el) return;
        const evs = [
                'timeupdate',
                'progress',
                'play',
                'pause',
                'volumechange',
                'durationchange',
                'loadedmetadata',
                'seeked',
            ],
            on = () => sync(),
            onWait = () => setWaiting(true),
            onGo = () => setWaiting(false);
        evs.forEach((e) => el.addEventListener(e, on));
        ['waiting', 'seeking', 'loadstart'].forEach((e) =>
            el.addEventListener(e, onWait)
        );
        ['playing', 'canplay', 'seeked'].forEach((e) =>
            el.addEventListener(e, onGo)
        );
        el.addEventListener('pause', wake);
        el.addEventListener('play', wake);
        // the live window keeps sliding even while paused
        const tick = setInterval(sync, 500);
        const host = root.parentElement!;
        host.addEventListener('mousemove', wake);
        host.addEventListener('touchstart', wake, { passive: true });
        host.addEventListener('mouseleave', () => {
            if (!el.paused && !menu()) setShown(false);
        });
        window.addEventListener('keydown', wake);
        sync();
        wake();
        onCleanup(() => {
            evs.forEach((e) => el.removeEventListener(e, on));
            ['waiting', 'seeking', 'loadstart'].forEach((e) =>
                el.removeEventListener(e, onWait)
            );
            ['playing', 'canplay', 'seeked'].forEach((e) =>
                el.removeEventListener(e, onGo)
            );
            el.removeEventListener('pause', wake);
            el.removeEventListener('play', wake);
            host.removeEventListener('mousemove', wake);
            host.removeEventListener('touchstart', wake);
            window.removeEventListener('keydown', wake);
            clearInterval(tick);
            clearTimeout(hideTimer);
            clearTimeout(clickTimer);
        });
    });

    /* ---- progress bar ---- */

    const span = () => Math.max(0.001, end() - start()),
        ratioOf = (t: number) =>
            Math.min(1, Math.max(0, (t - start()) / span())),
        shownTime = () => (drag() !== null ? drag()! : time()),
        label = (t: number) =>
            props.live ? `−${fmt(Math.max(0, end() - t))}` : fmt(t);

    const timeAt = (clientX: number) => {
        const r = bar.getBoundingClientRect();
        return (
            start() +
            Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * span()
        );
    };

    const onPointerDown = (e: PointerEvent) => {
        if (!end()) return;
        e.preventDefault();
        bar.setPointerCapture(e.pointerId);
        setDrag(timeAt(e.clientX));
    };
    const onPointerMove = (e: PointerEvent) => {
        const t = timeAt(e.clientX);
        setHover(t);
        if (drag() !== null) setDrag(t);
    };
    const onPointerUp = (e: PointerEvent) => {
        if (drag() === null) return;
        const el = v();
        if (el) el.currentTime = timeAt(e.clientX);
        setDrag(null);
        sync();
    };

    /* ---- volume ---- */

    const volIcon = () =>
        muted() || volume() === 0
            ? FiVolumeX
            : volume() < 0.5
            ? FiVolume1
            : FiVolume2;
    const setVol = (x: number) => {
        const el = v();
        if (!el) return;
        el.muted = false;
        el.volume = x;
    };

    /* ---- click on the picture: play/pause (double click = fullscreen) ---- */

    const onPictureClick = () => {
        if (menu()) return setMenu(false);
        clearTimeout(clickTimer);
        clickTimer = setTimeout(() => {
            const el = v();
            if (el) togglePlay(el);
        }, 220);
    };
    const onPictureDblClick = () => {
        clearTimeout(clickTimer);
        props.onFullscreen();
    };

    const showBar = () => shown() || paused() || menu() || drag() !== null;
    const VolIcon = () => {
        const I = volIcon();
        return <I size={20} />;
    };

    return (
        <div
            ref={root}
            class={`absolute inset-0 z-10 select-none ${
                showBar() ? '' : 'cursor-none'
            }`}
        >
            {/* click layer */}
            <div
                class="absolute inset-0"
                onClick={onPictureClick}
                onDblClick={onPictureDblClick}
            />

            {/* state: buffering / paused */}
            <Show when={waiting() && !paused()}>
                <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span class="loading loading-spinner loading-lg text-white/80" />
                </div>
            </Show>
            <Show when={paused() && !waiting()}>
                {/* same look as the action pop-ups, but stays while paused */}
                <button
                    class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-3 px-5 py-3 rounded-2xl bg-black/65 text-white backdrop-blur-sm hover:bg-black/80 transition-colors"
                    aria-label="Play"
                    title="Play (Space)"
                    onClick={() => {
                        const el = v();
                        if (el) togglePlay(el);
                    }}
                >
                    <FiPlay size={26} />
                    <span class="text-lg font-medium">Paused</span>
                </button>
            </Show>

            {/* live badge, always visible while playing */}
            <Show when={props.live}>
                <span
                    class={`absolute top-3 left-3 px-2.5 py-1 rounded-lg text-xs font-bold tracking-wide pointer-events-none ${
                        atLive()
                            ? 'bg-error text-error-content'
                            : 'bg-black/60 text-white'
                    }`}
                >
                    {atLive() ? 'LIVE' : 'DELAYED'}
                </span>
            </Show>

            {/* bottom bar */}
            <div
                class={`absolute inset-x-0 bottom-0 pt-10 px-3 pb-2 bg-gradient-to-t from-black/80 via-black/40 to-transparent transition-opacity duration-200 ${
                    showBar() ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* progress */}
                <div
                    ref={bar}
                    class="group relative h-4 flex items-center cursor-pointer touch-none"
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerLeave={() => setHover(null)}
                    role="slider"
                    aria-label="Seek"
                    aria-valuemin={start()}
                    aria-valuemax={end()}
                    aria-valuenow={shownTime()}
                >
                    <div class="relative w-full h-1 group-hover:h-1.5 rounded-full bg-white/25 transition-all">
                        <div
                            class="absolute inset-y-0 left-0 rounded-full bg-white/35"
                            style={{ width: `${ratioOf(buffered()) * 100}%` }}
                        />
                        <div
                            class="absolute inset-y-0 left-0 rounded-full bg-primary"
                            style={{ width: `${ratioOf(shownTime()) * 100}%` }}
                        />
                        <div
                            class="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white shadow scale-0 group-hover:scale-100 transition-transform"
                            style={{ left: `${ratioOf(shownTime()) * 100}%` }}
                        />
                    </div>
                    <Show when={hover() !== null}>
                        <div
                            class="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-md bg-black/80 text-white text-xs pointer-events-none"
                            style={{ left: `${ratioOf(hover()!) * 100}%` }}
                        >
                            {label(hover()!)}
                        </div>
                    </Show>
                </div>

                {/* buttons */}
                <div class="mt-1 flex items-center gap-0.5">
                    <Ctl
                        title={paused() ? 'Play (Space)' : 'Pause (Space)'}
                        onClick={() => {
                            const el = v();
                            if (el) togglePlay(el);
                        }}
                    >
                        {paused() ? (
                            <FiPlay size={20} />
                        ) : (
                            <FiPause size={20} />
                        )}
                    </Ctl>

                    <Show when={props.live && rewindEnabled()}>
                        <Ctl
                            title="Back 30 seconds (Shift + ←)"
                            onClick={() => props.onBack30?.()}
                        >
                            <FiRewind size={18} />
                            <span class="text-xs">30s</span>
                        </Ctl>
                    </Show>

                    <div class="group/vol flex items-center">
                        <Ctl
                            title={muted() ? 'Unmute (M)' : 'Mute (M)'}
                            onClick={() => {
                                const el = v();
                                if (!el) return;
                                el.muted = !el.muted;
                                toast(
                                    el.muted ? 'Muted' : 'Unmuted',
                                    el.muted ? 'mute' : 'volume'
                                );
                            }}
                        >
                            <VolIcon />
                        </Ctl>
                        <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.01"
                            value={muted() ? 0 : volume()}
                            onInput={(e) =>
                                setVol(Number(e.currentTarget.value))
                            }
                            onChange={(e) => e.currentTarget.blur()}
                            class="player-range w-20 mx-1 hidden sm:block"
                            aria-label="Volume"
                            title="Volume (↑ ↓)"
                        />
                    </div>

                    <span class="ml-2 text-xs text-white/90 tabular-nums">
                        <Show
                            when={props.live}
                            fallback={`${fmt(shownTime())} / ${fmt(end())}`}
                        >
                            {atLive() ? (
                                <span class="inline-flex items-center gap-1.5">
                                    <span class="w-2 h-2 rounded-full bg-error" />
                                    Live
                                </span>
                            ) : (
                                label(shownTime())
                            )}
                        </Show>
                    </span>
                    <Show when={props.live && !atLive()}>
                        <button
                            class="ml-2 h-7 px-3 rounded-lg bg-primary text-primary-content text-xs font-semibold hover:brightness-110"
                            onClick={(e) => {
                                props.onGoLive?.();
                                e.currentTarget.blur();
                            }}
                            title="Jump to live (G)"
                        >
                            Go live
                        </button>
                    </Show>

                    <div class="flex-1" />

                    <Show when={props.audio && audioOnlyEnabled()}>
                        <Ctl
                            title="Audio only (A)"
                            active={props.audio!.on}
                            onClick={props.audio!.toggle}
                        >
                            <FiHeadphones size={19} />
                        </Ctl>
                    </Show>

                    <Show when={props.qualities.length > 1}>
                        <div class="relative">
                            <Ctl
                                title="Quality"
                                active={menu()}
                                onClick={() => setMenu(!menu())}
                            >
                                <FiSettings size={19} />
                                <span class="hidden md:inline text-xs">
                                    {props.qualities.find(
                                        (q) => q.value === props.quality
                                    )?.label ?? 'Auto'}
                                </span>
                            </Ctl>
                            <Show when={menu()}>
                                <div class="absolute bottom-11 right-0 min-w-[11rem] max-h-72 overflow-y-auto rounded-xl bg-base-200/95 backdrop-blur text-base-content shadow-xl border border-base-content/10 py-1">
                                    <div class="px-3 py-1 text-xs uppercase tracking-wider text-base-content/50">
                                        Quality
                                    </div>
                                    <For each={props.qualities}>
                                        {(q) => (
                                            <button
                                                class="w-full flex items-center justify-between gap-4 px-3 py-1.5 text-sm hover:bg-base-content/10"
                                                onClick={() => {
                                                    setMenu(false);
                                                    props.onQuality(q.value);
                                                    toast(q.label, 'quality');
                                                }}
                                            >
                                                <span>{q.label}</span>
                                                <Show
                                                    when={
                                                        q.value ===
                                                        props.quality
                                                    }
                                                >
                                                    <FiCheck class="text-primary" />
                                                </Show>
                                            </button>
                                        )}
                                    </For>
                                </div>
                            </Show>
                        </div>
                    </Show>

                    <Show when={props.onPip && pipEnabled() && pipSupported()}>
                        <Ctl
                            class="hidden sm:inline-flex"
                            title="Picture-in-picture (P)"
                            onClick={() => props.onPip!()}
                        >
                            <FiExternalLink size={18} />
                        </Ctl>
                    </Show>
                    <Show when={props.onTheater}>
                        <Ctl
                            class="hidden lg:inline-flex"
                            title="Theater mode (T)"
                            active={props.theater}
                            onClick={() => props.onTheater!()}
                        >
                            <TheaterIcon on={props.theater} />
                        </Ctl>
                    </Show>
                    <Ctl title="Fullscreen (F)" onClick={props.onFullscreen}>
                        {fullscreenActive() ? (
                            <FiMinimize size={19} />
                        ) : (
                            <FiMaximize size={19} />
                        )}
                    </Ctl>
                </div>
            </div>
        </div>
    );
};

export default PlayerControls;
