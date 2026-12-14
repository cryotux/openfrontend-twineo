import { Accessor, Component, For, Setter, Show } from 'solid-js';
import { vodsResponse } from '../utils/types';
import formatTime from '../utils/formatTime';
import formatDate from '../utils/formatDate';
import { A } from '@solidjs/router';

const VodsContainer: Component<{
    tabData: Accessor<vodsResponse | undefined>;
    ready: Accessor<boolean>;
    setFilter: Setter<string>;
    queryString: string;
    instanceBaseUrl: string;
}> = ({ tabData, setFilter, queryString, instanceBaseUrl, ready }) => {
    const base64encode = (content: string) => btoa(content);
    return (
        <div>
            <div class="flex justify-end">
                <select
                    onchange={(e) => setFilter(e.target.value)}
                    class="select select-bordered select-sm bg-base-200 border-base-content/10 rounded-xl"
                >
                    <option value="ARCHIVE">Archives</option>
                    <option value="UPLOAD">Uploads</option>
                    <option value="HIGHLIGHT">Highlights</option>
                    <option value="ALL">All</option>
                </select>
            </div>
            <div class="mt-4 mb-8">
                <Show when={ready() == false}>
                    <div class="flex justify-center items-center flex-col">
                        <span class="loading loading-spinner text-primary"></span>
                    </div>
                </Show>
                <Show when={ready() == true}>
                    {tabData()?.vods?.length! < 1 ? (
                        <div class="flex justify-center items-center flex-col p-2">
                            <span class="italic text-base-content/60">
                                Nothing here. Maybe try another filter?
                            </span>
                        </div>
                    ) : (
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
                            <For each={tabData()?.vods}>
                                {(item) => (
                                    <A
                                        class="group rounded-2xl bg-base-200 overflow-hidden hover:bg-neutral transition-colors"
                                        href={`/videos/${item.id}${queryString}`}
                                    >
                                        <div class="relative aspect-video overflow-hidden">
                                            <img
                                                class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                src={`${instanceBaseUrl}/api/proxy?url=${base64encode(
                                                    item.previewThumbnailURL
                                                )}`}
                                                loading="lazy"
                                            />
                                            <span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-xs font-medium">
                                                {formatTime(item.lengthSeconds)}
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
                                                    {formatDate(
                                                        item.publishedAt
                                                    )}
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

export default VodsContainer;
