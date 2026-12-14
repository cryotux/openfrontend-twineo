import { Component, For, Show, createSignal } from 'solid-js';
import { useParams } from '@solidjs/router';
import axios from 'axios';
import { StreamGridSkeleton } from './components/skeleton';
import { gridClass } from './utils/settings';
import StreamCard from './components/streamCard';
import formatViewers from './utils/formatViewers';
import { directoryCategory, directoryChannel } from './utils/types';

const Category: Component = () => {
    const params = useParams(),
        [cat, setCat] = createSignal<directoryCategory>(),
        [streams, setStreams] = createSignal<directoryChannel[]>([]),
        [state, setState] = createSignal<'loading' | 'ready' | 'error'>(
            'loading'
        );

    (async () => {
        try {
            const req = await axios.get('/api/category', {
                params: { name: params.name },
                validateStatus: () => true,
            });
            if (req.status === 200 && req.data?.data?.category) {
                setCat(req.data.data.category);
                setStreams(req.data.data.streams || []);
                setState('ready');
            } else setState('error');
        } catch {
            setState('error');
        }
    })();

    return (
        <>
            <title>{params.name} - Twineo</title>
            <div class="max-w-7xl mx-auto p-4 lg:p-6">
                <Show when={state() === 'loading'}>
                    <StreamGridSkeleton />
                </Show>
                <Show when={state() === 'error'}>
                    <div class="rounded-2xl bg-base-200 p-6 text-base-content/70">
                        Couldn't load this category.
                    </div>
                </Show>
                <Show when={state() === 'ready' && cat()}>
                    <div class="flex items-center gap-4">
                        <Show when={cat()!.boxArt}>
                            <img
                                class="w-20 rounded-xl"
                                src={`/api/proxy?url=${btoa(cat()!.boxArt)}`}
                                alt=""
                            />
                        </Show>
                        <div>
                            <h1 class="text-2xl font-bold">
                                {cat()!.displayName}
                            </h1>
                            <p class="text-base-content/60">
                                {formatViewers(cat()!.viewers)} viewers
                            </p>
                        </div>
                    </div>
                    <Show
                        when={streams().length > 0}
                        fallback={
                            <div class="mt-6 rounded-2xl bg-base-200 p-6 text-base-content/70">
                                Nobody is live in this category.
                            </div>
                        }
                    >
                        <div class={`mt-6 grid ${gridClass()}`}>
                            <For each={streams()}>
                                {(ch) => <StreamCard ch={ch} />}
                            </For>
                        </div>
                    </Show>
                </Show>
            </div>
        </>
    );
};

export default Category;
