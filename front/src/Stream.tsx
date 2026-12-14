import {
    Component,
    For,
    Show,
    createEffect,
    createSignal,
    lazy,
    onCleanup,
} from 'solid-js';
import { useSearchParams, useParams } from '@solidjs/router';
import axios from 'axios';
import Hls from 'hls.js';
import FavBtn from './components/favCh';
import Feedback from './components/feedback';
import { CollapseChat, ExpandChat } from './components/chatToggle';
import ChatOptions from './components/chatOptions';
import { FiHeadphones } from 'solid-icons/fi';
import PlayerControls, { QualityOption } from './components/playerControls';
import {
    bindVolume,
    chatHidden,
    preferredHeight,
    setPlayerActive,
    setChatHidden,
    setPreferredHeight,
    setTheater,
    theater,
} from './utils/playerPrefs';
import {
    bindShortcuts,
    createStage,
    fullscreenActive,
    seekBy,
    toast,
    toggleMute,
    togglePip,
    togglePlay,
    volumeBy,
} from './utils/playerControls';
import {
    audioOnlyEnabled,
    chatFontClass,
    chatOverlayEnabled,
    pipEnabled,
    chatWidthClass,
} from './utils/settings';
import LiveMetadata from './components/liveMetadata';
import {
    clipsResponse,
    streamStatusResponse,
    streamerMetadataResponse,
    vodsResponse,
} from './utils/types';
import VodsContainer from './components/vodsContainer';

const ClipsContainer = lazy(() => import('./components/clipsContainer')),
    StreamChat = lazy(() => import('./components/streamChat'));

const Stream: Component = () => {
    const instanceBaseUrl = window.location.origin,
        [{ ...queryParams }, setQueryParams] = useSearchParams(),
        { ...params } = useParams(),
        [isLive, setLiveStatus] = createSignal(false),
        [streamMetadata, setStreamMetadata] =
            createSignal<streamStatusResponse>(),
        [visibleTab, setVisibleTab] = createSignal(''),
        [visibleTabData, setVisibleTabData] = createSignal<
            vodsResponse | clipsResponse
        >(),
        [streamerMetadata, setStreamerMetadata] =
            createSignal<streamerMetadataResponse>(),
        [videosFilter, setVideosFilter] = createSignal('ARCHIVE'),
        [clipsFilter, setClipsFilter] = createSignal('LAST_DAY'),
        [isHlsSupported, setHlsSuportStatus] = createSignal(true),
        [isReady, setReadyStatus] = createSignal<boolean>(false),
        [isVodlistReady, setVodlistReadyStatus] = createSignal(false),
        [isCliplistReady, setCliplistReadyStatus] = createSignal(false),
        [qualities, setQualities] = createSignal<QualityOption[]>([]),
        [quality, setQuality] = createSignal(0),
        [audioOnly, setAudioOnly] = createSignal(false),
        [behind, setBehind] = createSignal(0),
        queryLimit = 100,
        queryString =
            '?' +
            Object.keys(queryParams)
                .map((key) => {
                    return `${key}=${queryParams[key]}`;
                })
                .join('&'),
        streamUrl = `${instanceBaseUrl}/api/stream/${params.username}${queryString}`,
        base64encode = (content: string) => btoa(content);
    let hlsInstance: Hls,
        videoRef: HTMLVideoElement,
        chatScroll: HTMLDivElement,
        levelByHeight = new Map<number, number>(),
        audioUrl = '',
        // 'audio' = Twitch's audio-only stream, 'lowest' = smallest video with
        // the picture hidden (used when there is no audio-only stream)
        mode: 'video' | 'audio' | 'lowest' = 'video';
    const stage = createStage();

    if (!Hls.isSupported()) setHlsSuportStatus(false);

    // quality list comes straight from the stream's master playlist
    const buildQualities = () => {
        levelByHeight = new Map();
        hlsInstance.levels.forEach((lvl, i) => {
            if (!lvl.height) return; // skips audio-only
            const cur = levelByHeight.get(lvl.height);
            if (
                cur === undefined ||
                lvl.bitrate > hlsInstance.levels[cur].bitrate
            )
                levelByHeight.set(lvl.height, i);
        });
        const heights = [...levelByHeight.keys()].sort((a, b) => b - a);
        setQualities([
            { label: 'Auto', value: 0 },
            ...heights.map((h) => ({
                label:
                    hlsInstance.levels[levelByHeight.get(h)!].name || `${h}p`,
                value: h,
            })),
        ]);
        applyQuality(preferredHeight());
    };

    const applyQuality = (height: number) => {
        if (!hlsInstance) return;
        const heights = [...levelByHeight.keys()].sort((a, b) => b - a),
            // best available level not above the wanted height
            pick =
                height > 0
                    ? heights.find((h) => h <= height) ??
                      heights[heights.length - 1]
                    : undefined;

        if (pick === undefined) {
            hlsInstance.currentLevel = -1; // auto
            setQuality(0);
        } else {
            hlsInstance.currentLevel = levelByHeight.get(pick)!;
            setQuality(pick);
        }
    };

    // hls.js drops the audio-only rendition from mixed playlists, so its
    // address is read from the master playlist and loaded on its own
    const findAudioUrl = async () => {
        if (audioUrl) return audioUrl;
        try {
            const res = await axios.get<string>(streamUrl, {
                    responseType: 'text',
                    transformResponse: (d) => d,
                }),
                lines = String(res.data).split('\n');
            for (let i = 0; i < lines.length; i++) {
                if (/audio_only/i.test(lines[i])) {
                    const next = lines
                        .slice(i + 1)
                        .find((l) => l.trim() && !l.startsWith('#'));
                    if (next) return (audioUrl = next.trim());
                }
            }
        } catch {
            /* handled below */
        }
        return '';
    };

    // every switch builds a brand-new player: a <video> that was set up for
    // video can't take an audio-only stream, and its sound would stay dead
    const fallbackToLowest = () => {
        setAudioOnly(true);
        startHls(streamUrl, 'lowest');
    };

    const toggleAudioOnly = async () => {
        if (audioOnly()) {
            setAudioOnly(false);
            startHls(streamUrl, 'video');
            toast('Video on', 'video');
            return;
        }
        toast('Audio only', 'audio');
        setAudioOnly(true);
        const url = await findAudioUrl();
        if (!audioOnly()) return; // switched back while we were looking
        if (url) startHls(url, 'audio');
        else startHls(streamUrl, 'lowest');
    };

    const goBack = (seconds: number) => {
        if (!videoRef) return;
        const got = Math.abs(seekBy(videoRef, -seconds, true));
        toast(
            got < seconds - 1
                ? `Only ${Math.round(got)}s available`
                : `Back ${seconds}s`,
            'back'
        );
    };

    const goLive = () => {
        if (!videoRef) return;
        const sk = videoRef.seekable;
        videoRef.currentTime =
            hlsInstance?.liveSyncPosition ||
            (sk.length ? sk.end(sk.length - 1) : videoRef.currentTime);
        videoRef.play().catch(() => {});
        toast('Live', 'live');
    };

    bindShortcuts({
        ' ': () => videoRef && togglePlay(videoRef),
        k: () => videoRef && togglePlay(videoRef),
        m: () => videoRef && toggleMute(videoRef),
        ArrowUp: () => videoRef && volumeBy(videoRef, 0.05),
        ArrowDown: () => videoRef && volumeBy(videoRef, -0.05),
        ArrowLeft: (e) =>
            e.shiftKey ? goBack(30) : videoRef && seekBy(videoRef, -5),
        ArrowRight: (e) =>
            e.shiftKey ? goLive() : videoRef && seekBy(videoRef, 5),
        j: () => videoRef && seekBy(videoRef, -10),
        l: () => videoRef && seekBy(videoRef, 10),
        g: goLive,
        f: () => stage.toggle(),
        t: () => {
            setTheater(!theater());
            toast(theater() ? 'Theater mode' : 'Normal view', 'theater');
        },
        c: () => {
            setChatHidden(!chatHidden());
            toast(chatHidden() ? 'Chat hidden' : 'Chat shown', 'chat');
        },
        p: () => pipEnabled() && videoRef && togglePip(videoRef),
        a: () => audioOnlyEnabled() && toggleAudioOnly(),
    });

    const startHls = (src: string, nextMode: typeof mode) => {
        if (!Hls.isSupported() || !videoRef) return;
        mode = nextMode;
        if (hlsInstance) hlsInstance.destroy();
        videoRef.removeAttribute('src');
        videoRef.load();

        const me = (hlsInstance = new Hls({
            maxBufferLength: 16,
            maxBufferSize: 64 * 1024 * 1024,
            maxMaxBufferLength: 32,
            backBufferLength: 120, // lets you rewind a couple of minutes
            liveSyncDuration: 2,
            manifestLoadingMaxRetry: Infinity,
            manifestLoadingRetryDelay: 500,
            xhrSetup: (xhr, url) => {
                // already-proxied addresses (hls.js re-uses the response url of a
                // single playlist) must not be wrapped a second time
                if (
                    url !== streamUrl &&
                    !url.startsWith(`${instanceBaseUrl}/api/proxy`)
                ) {
                    xhr.open(
                        'GET',
                        `${instanceBaseUrl}/api/proxy?url=${base64encode(url)}`
                    );
                } else xhr.open('GET', url);
            },
        }));

        me.attachMedia(videoRef);
        me.on(Hls.Events.MEDIA_ATTACHED, () => me.loadSource(src));
        me.on(Hls.Events.MANIFEST_PARSED, () => {
            if (mode !== 'audio') buildQualities();
            if (mode === 'lowest') applyQuality(1);
            videoRef.play().catch(() => {}); // blocked autoplay: user presses play
        });

        if (nextMode === 'audio') {
            // no audio arriving within a few seconds: use the fallback
            let got = false;
            me.on(Hls.Events.FRAG_LOADED, () => (got = true));
            setTimeout(() => {
                if (!got && hlsInstance === me && mode === 'audio')
                    fallbackToLowest();
            }, 8000);
        }

        me.on(Hls.Events.ERROR, (_, data) => {
            if (!data.fatal) return;
            console.log(
                '[hls] fatal',
                data.type,
                data.details,
                data.reason,
                (data as any).error?.message
            );
            if (mode === 'audio') return fallbackToLowest();
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                console.log('Network error. Retrying..');
                me.loadSource(src);
                me.startLoad();
            } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
                console.log('Media error. Retrying..');
                me.recoverMediaError();
            }
        });
    };

    const initHlsStream = () => {
        if (!Hls.isSupported()) return;
        bindVolume(videoRef);
        videoRef.addEventListener('timeupdate', () => {
            const sk = videoRef.seekable;
            setBehind(
                sk.length
                    ? Math.max(0, sk.end(sk.length - 1) - videoRef.currentTime)
                    : 0
            );
        });
        startHls(streamUrl, 'video');
    };

    onCleanup(() => {
        if (hlsInstance) {
            hlsInstance.destroy();
        }
        clearInterval(metaTimer);
        setPlayerActive(false);
    });

    const fetchStreamerInfo = async () => {
        const req = await axios.get(
                `${instanceBaseUrl}/api/streaminfo/${params.username}`,
                {
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    validateStatus(status) {
                        return true;
                    },
                }
            ),
            data = req.data as streamStatusResponse;

        if (data.invalid == true) {
            setLiveStatus(false);
            const streamerMetadataReq = await axios.get(
                    `${instanceBaseUrl}/api/streamer/${params.username}`,
                    {
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        validateStatus(status) {
                            return true;
                        },
                    }
                ),
                streamerMetadataRes =
                    streamerMetadataReq.data as streamerMetadataResponse;

            if (streamerMetadataRes.invalid !== true) {
                setStreamerMetadata(streamerMetadataRes);
                setVisibleTab('videos');
                setVodlistReadyStatus(true);
                setReadyStatus(true);
            }
        } else {
            setStreamMetadata(data);
            setLiveStatus(true);
            setReadyStatus(true);
        }
    };

    // initial request
    fetchStreamerInfo();

    // updating metadata every 1 minute
    const metaTimer = setInterval(async () => {
        if (isLive() == true) {
            console.log('[Log] Updating stream metadata.');
            const req = await axios.get(
                    `${instanceBaseUrl}/api/streaminfo/${params.username}`,
                    {
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        validateStatus(status) {
                            return true;
                        },
                    }
                ),
                data = req.data as streamStatusResponse;

            if (data.invalid !== true) {
                setStreamMetadata(data);
            }
        }
    }, 60000);

    // tabs handler
    createEffect(async () => {
        if (visibleTab() == 'videos') {
            const req = await axios.get(
                    `${instanceBaseUrl}/api/vods/${
                        params.username
                    }/${videosFilter()}/${queryLimit}`
                ),
                data = req.data as vodsResponse;

            if (data.invalid !== true) {
                setVisibleTabData(data);
            }
        }
        if (visibleTab() == 'clips') {
            const req = await axios.get(
                    `${instanceBaseUrl}/api/clips/${
                        params.username
                    }/${clipsFilter()}/${queryLimit}`
                ),
                data = req.data as clipsResponse;

            if (data.invalid !== true) {
                setVisibleTabData(data);
                setCliplistReadyStatus(true);
            }
        }
    });

    // tell the shell a player is on screen (theater mode hides the sidebar)
    createEffect(() => setPlayerActive(isReady() && isLive()));

    // handle hls stream
    createEffect(() => {
        if (isReady() == true && isLive() == true) {
            initHlsStream();
        }
    });

    const proxied = (url?: string) =>
        url
            ? `${instanceBaseUrl}/api/proxy?url=${base64encode(url)}`
            : undefined;

    const chip = (active: boolean) =>
        `px-4 py-1.5 rounded-full text-sm transition-colors ${
            active
                ? 'bg-primary text-primary-content'
                : 'bg-base-200 text-base-content/70 hover:bg-neutral'
        }`;

    return (
        <>
            <Show when={isReady() == false}>
                <div class="flex justify-center items-center h-full min-h-[60vh] flex-col gap-3">
                    <span class="loading loading-spinner loading-lg text-primary"></span>
                    <span class="text-base-content/60">Loading..</span>
                </div>
            </Show>
            <Show when={isReady() == true}>
                <title>{params.username}</title>
                <Show when={isHlsSupported() == false}>
                    <div class="p-4 lg:p-6">
                        <div class="rounded-2xl bg-base-200 p-4">
                            Your browser doesn't support HLS.
                        </div>
                    </div>
                </Show>
                <Show when={isLive() == false}>
                    <div class="max-w-6xl mx-auto p-4 lg:p-6">
                        <div class="relative rounded-3xl overflow-hidden bg-base-200 h-40 md:h-56">
                            <Show when={streamerMetadata()?.bannerImageURL}>
                                <div
                                    class="absolute inset-0 bg-cover bg-center"
                                    style={{
                                        'background-image': `url('${proxied(
                                            streamerMetadata()?.bannerImageURL
                                        )}')`,
                                    }}
                                />
                            </Show>
                            <div class="absolute inset-0 bg-gradient-to-t from-base-300/80 to-transparent" />
                        </div>
                        <div class="relative -mt-12 px-4 md:px-8 flex flex-col md:flex-row md:items-end gap-4">
                            <Show when={streamerMetadata()?.profileImageURL}>
                                <img
                                    class="w-24 h-24 rounded-full object-cover ring-4 ring-base-100 bg-base-200"
                                    src={proxied(
                                        streamerMetadata()?.profileImageURL
                                    )}
                                />
                            </Show>
                            <div class="flex-1 min-w-0 pb-1">
                                <h1 class="text-2xl font-bold">
                                    {streamerMetadata()?.displayName ||
                                        params.username}
                                </h1>
                                <p class="text-sm text-base-content/70 mt-1">
                                    {streamerMetadata()?.description}
                                </p>
                            </div>
                            <div class="pb-1">
                                <FavBtn username={params.username} />
                            </div>
                        </div>
                        <Show when={streamerMetadata()?.socialMedias?.length}>
                            <div class="mt-4 px-4 md:px-8 flex flex-wrap gap-2">
                                <For each={streamerMetadata()?.socialMedias}>
                                    {(item) => (
                                        <a
                                            class="px-3 py-1 rounded-full bg-base-200 hover:bg-neutral text-sm text-accent capitalize transition-colors"
                                            href={item.url}
                                        >
                                            {item.title}
                                        </a>
                                    )}
                                </For>
                            </div>
                        </Show>
                        <div class="mt-6">
                            <div class="flex gap-2">
                                <button
                                    class={chip(visibleTab() == 'videos')}
                                    onclick={() => setVisibleTab('videos')}
                                >
                                    Videos
                                </button>
                                <button
                                    class={chip(visibleTab() == 'clips')}
                                    onclick={() => setVisibleTab('clips')}
                                >
                                    Clips
                                </button>
                            </div>
                            <div class="mt-3">
                                <Show when={visibleTab() == 'videos'}>
                                    <VodsContainer
                                        setFilter={setVideosFilter}
                                        tabData={visibleTabData}
                                        queryString={queryString}
                                        instanceBaseUrl={instanceBaseUrl}
                                        ready={isVodlistReady}
                                    />
                                </Show>
                                <Show when={visibleTab() == 'clips'}>
                                    <ClipsContainer
                                        setFilter={setClipsFilter}
                                        streamer={String(
                                            params.username
                                        ).toLowerCase()}
                                        tabData={visibleTabData}
                                        instanceBaseUrl={instanceBaseUrl}
                                        ready={isCliplistReady}
                                    />
                                </Show>
                            </div>
                        </div>
                    </div>
                </Show>
                <Show when={isLive() == true}>
                    <div
                        ref={stage.ref}
                        class={
                            fullscreenActive()
                                ? 'relative h-screen w-screen bg-black'
                                : `relative flex flex-col xl:flex-row ${
                                      theater()
                                          ? 'gap-3 p-2 lg:p-3'
                                          : 'gap-4 p-4 lg:p-6'
                                  }`
                        }
                    >
                        <div
                            class={
                                fullscreenActive()
                                    ? 'h-full w-full'
                                    : 'flex-1 min-w-0'
                            }
                        >
                            <div
                                class={`relative overflow-hidden bg-black ${
                                    fullscreenActive()
                                        ? 'h-full w-full'
                                        : `rounded-2xl ${
                                              theater()
                                                  ? 'h-[calc(100vh-9.5rem)] min-h-[18rem]'
                                                  : 'aspect-video'
                                          }`
                                }`}
                            >
                                <video
                                    class={`w-full h-full ${
                                        audioOnly() ? 'invisible' : ''
                                    }`}
                                    ref={videoRef}
                                />
                                {/* audio only: the picture is gone completely */}
                                <Show when={audioOnly()}>
                                    <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-base-300 text-base-content/70 pointer-events-none">
                                        <FiHeadphones size={48} />
                                        <span class="text-lg">Audio only</span>
                                        <span class="text-sm text-base-content/50">
                                            The video is switched off
                                        </span>
                                    </div>
                                </Show>
                                <PlayerControls
                                    video={() => videoRef}
                                    live
                                    qualities={qualities()}
                                    quality={quality()}
                                    onQuality={(v) => {
                                        setPreferredHeight(v);
                                        if (audioOnly()) {
                                            setAudioOnly(false);
                                            startHls(streamUrl, 'video');
                                        } else applyQuality(v);
                                    }}
                                    audio={{
                                        on: audioOnly(),
                                        toggle: toggleAudioOnly,
                                    }}
                                    onBack30={() => goBack(30)}
                                    onGoLive={goLive}
                                    theater={theater()}
                                    onTheater={() => setTheater(!theater())}
                                    onFullscreen={stage.toggle}
                                    onPip={() => togglePip(videoRef)}
                                />
                                <Feedback />
                            </div>
                            <Show when={!fullscreenActive()}>
                                <LiveMetadata
                                    title={streamMetadata()?.title!}
                                    views={streamMetadata()?.views!}
                                    game={streamMetadata()?.game!}
                                    avatar={`${instanceBaseUrl}/api/proxy?url=${base64encode(
                                        streamMetadata()?.avatar!
                                    )}`}
                                    username={params.username}
                                />
                            </Show>
                        </div>
                        <Show
                            when={
                                !chatHidden() &&
                                (!fullscreenActive() || chatOverlayEnabled())
                            }
                        >
                            <aside
                                class={`shrink-0 flex flex-col ${
                                    fullscreenActive()
                                        ? 'absolute right-3 top-3 bottom-16 w-[min(92vw,22rem)] rounded-2xl bg-base-200/80 backdrop-blur-md border border-base-content/10 ' +
                                          chatWidthClass()
                                        : `rounded-2xl bg-base-200 xl:sticky xl:top-0 ${chatWidthClass()} ${
                                              theater()
                                                  ? 'h-[28rem] xl:h-[calc(100vh-9.5rem)]'
                                                  : 'h-[28rem] xl:h-[calc(100vh-7rem)]'
                                          }`
                                }`}
                            >
                                <div class="px-2 py-2 border-b border-base-content/10 flex items-center gap-1">
                                    <CollapseChat />
                                    <h2 class="flex-1 text-center font-semibold">
                                        Live Chat
                                    </h2>
                                    <ChatOptions />
                                </div>
                                <div
                                    class={`flex-1 overflow-y-auto break-words p-2 ${chatFontClass()}`}
                                    ref={chatScroll}
                                >
                                    <StreamChat
                                        username={params.username.toLowerCase()}
                                        scroll={chatScroll}
                                    />
                                </div>
                            </aside>
                        </Show>
                        <Show
                            when={!fullscreenActive() || chatOverlayEnabled()}
                        >
                            <ExpandChat />
                        </Show>
                    </div>
                </Show>
            </Show>
        </>
    );
};

export default Stream;
