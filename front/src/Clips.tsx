import { Component, Show, createSignal } from 'solid-js';
import axios from 'axios';
import { clipsApiResponse } from './utils/types';
import { A, useParams } from '@solidjs/router';
import formatTimeAgo from './utils/formatTimeAgo';

const Clips: Component = () => {
    const instanceBaseUrl = window.location.origin,
        { username, slug } = useParams(),
        [isValid, setClipStatus] = createSignal<boolean>(),
        [clipData, setClipData] = createSignal<clipsApiResponse>(),
        [isReady, setReadyStatus] = createSignal<boolean>(false);

    (async () => {
        const req = await axios.get(
                `${instanceBaseUrl}/api/clipinfo/${username}/${slug}`,
                {
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    validateStatus(status) {
                        return true;
                    },
                }
            ),
            data = req.data as clipsApiResponse;

        if (data.invalid == true) {
            setClipStatus(false);
            setReadyStatus(true);
            return;
        }
        setClipData(data);
        setClipStatus(true);
        setReadyStatus(true);
    })();

    return (
        <>
            <Show when={isReady() == false}>
                <div class="flex justify-center items-center h-full min-h-[60vh] flex-col gap-3">
                    <span class="loading loading-spinner loading-lg text-primary"></span>
                    <span class="text-base-content/60">Loading..</span>
                </div>
            </Show>
            <Show when={isReady() == true}>
                <Show when={isValid() == false}>
                    <title>Invalid Clip</title>
                    <div class="max-w-3xl mx-auto p-6">
                        <div class="rounded-2xl bg-base-200 p-6">
                            <h1 class="font-semibold text-2xl">Not found</h1>
                            <p class="text-base-content/70">Clip not found.</p>
                        </div>
                    </div>
                </Show>
                <Show when={isValid() == true}>
                    <title>Clip {clipData()?.metadata!.title}</title>
                    <div class="max-w-5xl mx-auto p-4 lg:p-6">
                        <div class="rounded-2xl overflow-hidden bg-black aspect-video">
                            <video
                                class="w-full h-full"
                                controls
                                src={`${instanceBaseUrl}${
                                    clipData()?.media![0]?.src
                                }`}
                            />
                        </div>
                        <div class="mt-4">
                            <h1 class="font-semibold text-xl leading-tight">
                                {clipData()?.metadata!.title}
                            </h1>
                            <div class="mt-2 flex flex-wrap items-center gap-3 text-sm">
                                <A
                                    class="flex items-center gap-2"
                                    href={`/${username}`}
                                >
                                    <img
                                        class="w-10 h-10 rounded-full object-cover ring-2 ring-primary"
                                        id="avatar"
                                        src={`${instanceBaseUrl}/api/urlproxy?url=${clipData()
                                            ?.metadata!.avatar!}`}
                                    />
                                    <span class="font-medium">{username}</span>
                                </A>
                                <span class="px-2 py-0.5 rounded-lg bg-primary/15 text-accent text-xs font-medium">
                                    {clipData()?.metadata!.game}
                                </span>
                                <span class="text-base-content/60">
                                    By {clipData()?.metadata!.author} ·{' '}
                                    {clipData()?.metadata!.views} views ·{' '}
                                    {formatTimeAgo(clipData()?.metadata!.date!)}
                                </span>
                                <a
                                    class="ml-auto text-accent hover:underline"
                                    href={`${instanceBaseUrl}/${username}/clip/${slug}?embed=true`}
                                >
                                    Embedded link
                                </a>
                            </div>
                        </div>
                    </div>
                </Show>
            </Show>
        </>
    );
};

export default Clips;
