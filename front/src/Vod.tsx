import { A, useParams, useSearchParams } from '@solidjs/router';
import {
    Component,
    For,
    Show,
    createEffect,
    createSignal,
    onCleanup,
    lazy,
} from 'solid-js';
import axios from 'axios';
import PlayerControls, { QualityOption } from './components/playerControls';
import Feedback from './components/feedback';
import { CollapseChat, ExpandChat } from './components/chatToggle';
import ChatOptions from './components/chatOptions';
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
    chatFontClass,
    chatOverlayEnabled,
    chatWidthClass,
} from './utils/settings';
import {
    bindVodPosition,
    bindVolume,
    chatHidden,
    preferredHeight,
    setPlayerActive,
    setChatHidden,
    setPreferredHeight,
    setTheater,
    theater,
} from './utils/playerPrefs';
import Hls from 'hls.js';
import dompurify from 'dompurify';
import {
    vodCommentsApiResponse,
    vodsApiResponse,
    vodCommentsDataApiResponse,
} from './utils/types';
import { BiSolidDownload, BiRegularX } from 'solid-icons/bi';
import genericResponseObject from '../../src/types/genericResponseObject';

const DownloadVods = lazy(() => import('./components/downloadVod'));

const Vods: Component = () => {
    const instanceBaseUrl = window.location.origin,
        [{ ...queryParams }, _] = useSearchParams(),
        { id } = useParams(),
        [isReady, setReadyStatus] = createSignal(false),
        [isValid, setValidStatus] = createSignal<boolean>(),
        [isHlsSupported, setHlsSuportStatus] = createSignal(true),
        [vodInfo, setVodInfo] = createSignal<vodsApiResponse>(),
        [vodComments, setVodComments] = createSignal<
            vodCommentsDataApiResponse[]
        >([]),
        [chatMessages, setChatMessages] = createSignal<
            vodCommentsDataApiResponse[]
        >([]),
        [isDownloadSectionOpen, setIsDownloadSectionOpen] = createSignal(false),
        queryString =
            '?' +
            Object.keys(queryParams)
                .map((key) => {
                    return `${key}=${queryParams[key]}`;
                })
                .join('&'),
        vodQualities: QualityOption[] = [1080, 720, 480, 360, 160].map((h) => ({
            label: `${h}p`,
            value: h,
        })),
        [quality, setQuality] = createSignal(
            Number(queryParams.quality) || preferredHeight() || 720
        ),
        // the server picks the closest available quality to the one requested
        vodUrl = (q: number) =>
            `${instanceBaseUrl}/api/vod/${id}?${new URLSearchParams({
                ...(queryParams as Record<string, string>),
                quality: String(q),
            }).toString()}`,
        streamUrl = vodUrl(quality()),
        isDownloadEnabled = import.meta.env.VITE_ENABLE_EXPERIMENTAL === 'true',
        base64encode = (content: string) => btoa(content);

    let hlsInstance: Hls, videoRef: HTMLVideoElement, scroll: HTMLDivElement;
    const stage = createStage();

    bindShortcuts({
        ' ': () => videoRef && togglePlay(videoRef),
        k: () => videoRef && togglePlay(videoRef),
        m: () => videoRef && toggleMute(videoRef),
        ArrowUp: () => videoRef && volumeBy(videoRef, 0.05),
        ArrowDown: () => videoRef && volumeBy(videoRef, -0.05),
        ArrowLeft: () => videoRef && seekBy(videoRef, -5),
        ArrowRight: () => videoRef && seekBy(videoRef, 5),
        j: () => videoRef && seekBy(videoRef, -10),
        l: () => videoRef && seekBy(videoRef, 10),
        f: () => stage.toggle(),
        t: () => {
            setTheater(!theater());
            toast(theater() ? 'Theater mode' : 'Normal view', 'theater');
        },
        c: () => {
            setChatHidden(!chatHidden());
            toast(chatHidden() ? 'Chat hidden' : 'Chat shown', 'chat');
        },
        p: () => videoRef && togglePip(videoRef),
    });

    if (!Hls.isSupported()) setHlsSuportStatus(false);

    const initHlsStream = () => {
        if (Hls.isSupported()) {
            bindVolume(videoRef);
            bindVodPosition(videoRef, id);
            hlsInstance = new Hls({
                backBufferLength: 9,
                liveSyncDuration: 9,
                manifestLoadingMaxRetry: Infinity,
                manifestLoadingRetryDelay: 500,
            });

            const retry = () => {
                hlsInstance.attachMedia(videoRef);
                hlsInstance.loadSource(streamUrl);
                hlsInstance.startLoad();
            };

            hlsInstance.attachMedia(videoRef);

            hlsInstance.on(Hls.Events.MEDIA_ATTACHED, () =>
                hlsInstance.loadSource(streamUrl)
            );
            hlsInstance.on(Hls.Events.MANIFEST_PARSED, () =>
                videoRef.play().catch(() => {})
            );
            hlsInstance.on(Hls.Events.ERROR, function (_, data) {
                if (data.fatal) {
                    switch (data.type) {
                        case Hls.ErrorTypes.NETWORK_ERROR:
                            console.log('Network error. Retrying..');
                            retry();
                            break;
                        case Hls.ErrorTypes.MEDIA_ERROR:
                            console.log('Media error. Retrying..');
                            hlsInstance.recoverMediaError();
                            break;
                    }
                }
            });
        }
    };

    function sanitizeEvalMessage(content: string) {
        return <span innerHTML={dompurify.sanitize(content)}></span>;
    }

    const fetchComments = async (offset: number) => {
        const req = await axios.get(
                `${instanceBaseUrl}/api/vodinfo/comments/${id}/${offset}`,
                {
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    validateStatus(status) {
                        return true;
                    },
                }
            ),
            data: vodCommentsApiResponse = req.data;

        if (data.invalid == true || data.valid == false) {
            return false;
        }
        setVodComments((prev) => [...prev, ...data.data!]);
        return true;
    };
    const initChat = async (
        offset: number = 0,
        emoteList: {
            id: string;
            token: string;
            url: string;
        }[]
    ) => {
        let commentsStart = 0,
            commentsEnd = 0,
            latestItem: number;
        const fetchCommentsRes = await fetchComments(offset);

        if (fetchCommentsRes == false) {
            // retry after 1s
            setTimeout(() => initChat(offset, emoteList), 1000);
            return;
        }

        const comments = vodComments();
        commentsStart = comments[0].offset;
        commentsEnd = comments[comments.length - 1].offset;

        console.log(
            `[Log] Chat info\nInit offset: ${commentsStart}\nEnd offset: ${commentsEnd}`
        );
        console.log(`[Log] Loaded ${emoteList.length} emotes.`);

        function playbackListener() {
            const time = Math.round(videoRef.currentTime);
            if (latestItem == time || time < commentsStart) return;

            latestItem = time;

            // load more comments
            if (time == commentsEnd || time > commentsEnd) {
                videoRef.removeEventListener('timeupdate', playbackListener);
                initChat(time > commentsEnd ? time : commentsEnd, emoteList);
                return;
            }
            const selectedComments = comments.filter((x) => x.offset == time);

            if (selectedComments.length < 1) return;

            selectedComments.forEach((message) => {
                if (emoteList.length > 0) {
                    const hasEmote = emoteList.some((em) =>
                        message.message.includes(em.token)
                    );

                    if (hasEmote) {
                        const emoteByToken = emoteList.filter((em) =>
                            message.message?.includes(em.token)
                        );

                        message.emote = true;
                        emoteByToken.map((em) => {
                            message.message = message.message?.replace(
                                new RegExp(`${em?.token}`, 'g'),
                                `<img class="inline-flex items-center" src="${em?.url}" alt="${em.token}" height="20" width="20" />`
                            );
                        });
                    }
                }

                const length = comments.length;
                if (length > 1000) {
                    setChatMessages([
                        ...comments.splice(0, length - 1000),
                        message,
                    ]);
                } else setChatMessages((prev) => [...prev, message]);
            });

            if (scroll) scroll.scrollTop = scroll.scrollHeight;
        }
        videoRef.addEventListener('timeupdate', playbackListener);
    };
    const fetchVodInfo = async () => {
        const req = await axios.get(`${instanceBaseUrl}/api/vodinfo/${id}`, {
                headers: {
                    'Content-Type': 'application/json',
                },
                validateStatus(status) {
                    return true;
                },
            }),
            data: vodsApiResponse = req.data;

        if (data.invalid == true) {
            setValidStatus(false);
            setReadyStatus(true);
            return;
        }

        const emoteListReq = await axios.get(
                `${instanceBaseUrl}/api/emotes/${data.loginName}`
            ),
            emoteListData: genericResponseObject<
                {
                    id: string;
                    token: string;
                    url: string;
                }[]
            > = emoteListReq.data;

        setVodInfo(data);
        setValidStatus(true);
        setReadyStatus(true);
        initChat(0, emoteListData.data || []);
    };

    // switching quality reloads the playlist and keeps the current position
    const changeQuality = (q: number) => {
        setPreferredHeight(q);
        setQuality(q);
        if (!hlsInstance) return;
        const resumeAt = videoRef.currentTime,
            wasPaused = videoRef.paused;
        hlsInstance.once(Hls.Events.MANIFEST_PARSED, () => {
            videoRef.currentTime = resumeAt;
            if (!wasPaused) videoRef.play().catch(() => {});
        });
        hlsInstance.loadSource(vodUrl(q));
    };

    createEffect(() => setPlayerActive(isReady() && isValid() == true));

    onCleanup(() => {
        if (hlsInstance) {
            hlsInstance.destroy();
        }
        setPlayerActive(false);
    });

    createEffect(() => {
        if (isReady() == true && isValid() == true) {
            initHlsStream();
        }
    });

    fetchVodInfo();

    return (
        <>
            <Show when={isHlsSupported() == false}>
                <div class="p-4 lg:p-6">
                    <div class="rounded-2xl bg-base-200 p-4">
                        Your browser don't support HLS.
                    </div>
                </div>
            </Show>
            <Show when={isReady() == false}>
                <div class="flex justify-center items-center h-full min-h-[60vh] flex-col gap-3">
                    <span class="loading loading-spinner loading-lg text-primary"></span>
                    <span class="text-base-content/60">Loading..</span>
                </div>
            </Show>
            <Show when={isReady() == true}>
                <title>{vodInfo()?.title}</title>
                <Show when={isValid() == false}>
                    <div class="p-4 lg:p-6">
                        <div class="rounded-2xl bg-base-200 p-4">
                            Invalid VOD.
                        </div>
                    </div>
                </Show>
                <Show when={isValid() == true}>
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
                                class={`overflow-hidden bg-black ${
                                    fullscreenActive()
                                        ? 'h-full w-full'
                                        : `rounded-2xl ${
                                              theater()
                                                  ? 'h-[calc(100vh-9.5rem)] min-h-[18rem]'
                                                  : 'aspect-video'
                                          }`
                                }`}
                            >
                                <video class="w-full h-full" ref={videoRef} />
                                <PlayerControls
                                    video={() => videoRef}
                                    live={false}
                                    qualities={vodQualities}
                                    quality={quality()}
                                    onQuality={changeQuality}
                                    theater={theater()}
                                    onTheater={() => setTheater(!theater())}
                                    onFullscreen={stage.toggle}
                                    onPip={() => togglePip(videoRef)}
                                />
                                <Feedback />
                            </div>
                            <Show when={!fullscreenActive()}>
                                <div class="mt-4">
                                    {isDownloadEnabled == true ? (
                                        <Show
                                            when={
                                                isDownloadSectionOpen() == true
                                            }
                                        >
                                            <div class="mt-1 mb-3 rounded-2xl bg-base-200 p-3">
                                                <DownloadVods
                                                    id={id}
                                                    queryString={queryString}
                                                    streamer={
                                                        vodInfo()?.username!
                                                    }
                                                    title={vodInfo()?.title!}
                                                />
                                            </div>
                                        </Show>
                                    ) : (
                                        <></>
                                    )}
                                    <div class="flex items-start gap-3">
                                        <h1 class="flex-1 text-lg font-semibold leading-tight break-words">
                                            {vodInfo()?.title}
                                        </h1>
                                        {isDownloadEnabled == true ? (
                                            <button
                                                class="btn btn-sm btn-ghost bg-base-200 rounded-xl"
                                                onclick={() =>
                                                    setIsDownloadSectionOpen(
                                                        !isDownloadSectionOpen()
                                                    )
                                                }
                                            >
                                                <Show
                                                    when={
                                                        isDownloadSectionOpen() ==
                                                        false
                                                    }
                                                >
                                                    <BiSolidDownload fill="currentColor" />
                                                </Show>
                                                <Show
                                                    when={
                                                        isDownloadSectionOpen() ==
                                                        true
                                                    }
                                                >
                                                    <BiRegularX fill="currentColor" />
                                                </Show>
                                            </button>
                                        ) : (
                                            <></>
                                        )}
                                    </div>
                                    <div class="mt-2 flex flex-wrap items-center gap-3 text-sm">
                                        <A
                                            class="flex items-center gap-2"
                                            href={`/${
                                                vodInfo()?.loginName
                                            }${queryString}`}
                                        >
                                            <img
                                                class="w-10 h-10 rounded-full object-cover ring-2 ring-primary"
                                                id="avatar"
                                                src={`${instanceBaseUrl}/api/proxy?url=${base64encode(
                                                    vodInfo()?.avatar!
                                                )}`}
                                            />
                                            <span class="font-medium">
                                                {vodInfo()?.username}
                                            </span>
                                        </A>
                                        <span class="px-2 py-0.5 rounded-lg bg-primary/15 text-accent text-xs font-medium">
                                            {vodInfo()?.game}
                                        </span>
                                    </div>
                                </div>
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
                                        Chat replay
                                    </h2>
                                    <ChatOptions />
                                </div>
                                <div
                                    class={`flex-1 overflow-y-auto break-words p-2 ${chatFontClass()}`}
                                    ref={scroll}
                                >
                                    <For each={chatMessages()}>
                                        {(item) => (
                                            <div class="px-2 py-1 rounded-lg leading-snug hover:bg-base-100/60">
                                                <span
                                                    class="font-semibold"
                                                    style={{
                                                        color: item.color,
                                                    }}
                                                >
                                                    {item.username}
                                                </span>
                                                :{' '}
                                                {item.emote === true ? (
                                                    sanitizeEvalMessage(
                                                        item.message
                                                    )
                                                ) : (
                                                    <span>{item.message}</span>
                                                )}
                                            </div>
                                        )}
                                    </For>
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

export default Vods;
