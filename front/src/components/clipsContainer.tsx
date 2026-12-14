import { Accessor, Component, For, Setter, Show } from 'solid-js';
import { clipsResponse } from '../utils/types';
import formatTime from '../utils/formatTime';
import formatDate from '../utils/formatDate';
import { A } from '@solidjs/router';

const ClipsContainer: Component<{
    tabData: Accessor<clipsResponse | undefined>;
    ready: Accessor<boolean>;
    setFilter: Setter<string>;
    streamer: string;
    instanceBaseUrl: string;
}> = ({ tabData, setFilter, streamer, instanceBaseUrl, ready }) => {
    const base64encode = (content: string) => btoa(content);
    return (
        <div>
            <div class="flex justify-end">
                <select
                    onchange={(e) => setFilter(e.target.value)}
                    class="select select-bordered select-sm bg-base-200 border-base-content/10 rounded-xl"
                >
                    <option value="LAST_DAY">Last Day</option>
                    <option value="LAST_WEEK">Last Week</option>
                    <option value="LAST_MONTH">Last Month</option>
                    <option value="ALL_TIME">All Time</option>
                </select>
            </div>
            <div class="mt-4 mb-8">
                <Show when={ready() == false}>
                    <div class="flex justify-center items-center flex-col">
                        <span class="loading loading-spinner text-primary"></span>
                    </div>
                </Show>
                <Show when={ready() == true}>
                    {tabData()?.clips?.length! < 1 ? (
                        <div class="flex justify-center items-center flex-col p-2">
                            <span class="italic text-base-content/60">
                                Nothing here. Maybe try another filter?
                            </span>
                        </div>
                    ) : (
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
                            <For each={tabData()?.clips}>
                                {(item) => (
                                    <A
                                        class="group rounded-2xl bg-base-200 overflow-hidden hover:bg-neutral transition-colors"
                                        href={`/${streamer}/clip/${item.slug}`}
                                    >
                                        <div class="relative aspect-video overflow-hidden">
                                            <img
                                                class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                src={`${instanceBaseUrl}/api/proxy?url=${base64encode(
                                                    item.thumbnailURL
                                                )}`}
                                                loading="lazy"
                                            />
                                            <span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-xs font-medium">
                                                {formatTime(
                                                    item.durationSeconds
                                                )}
                                            </span>
                                            <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-xs">
                                                {item.viewCount} views
                                            </span>
                                        </div>
                                        <div class="p-3">
                                            <h2 class="font-semibold leading-snug line-clamp-2">
                                                {item.title}
                                            </h2>
                                            <div class="mt-1 text-sm text-base-content/60 flex flex-wrap items-center gap-x-2">
                                                <span class="text-accent">
                                                    {item.game}
                                                </span>
                                                <span>
                                                    by {item.author} ·{' '}
                                                    {formatDate(item.createdAt)}
                                                </span>
                                            </div>
                                        </div>
                                    </A>
                                )}
                            </For>
                        </div>
                    )}
                </Show>
            </div>
        </div>
    );
};

export default ClipsContainer;
