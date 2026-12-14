import { Component, For, Show, createEffect, createSignal } from 'solid-js';
import { A } from '@solidjs/router';
import axios from 'axios';
import { HeroSkeleton, StreamGridSkeleton } from './components/skeleton';
import { gridClass } from './utils/settings';
import StreamCard from './components/streamCard';
import formatViewers from './utils/formatViewers';
import { directoryCategory, directoryChannel } from './utils/types';

const proxied = (url: string) => `/api/proxy?url=${btoa(url)}`;

const Home: Component = () => {
    const [streams, setStreams] = createSignal<directoryChannel[]>([]),
        [state, setState] = createSignal<'loading' | 'ready' | 'error'>(
            'loading'
        );

    const [cats, setCats] = createSignal<directoryCategory[]>([]),
        [selected, setSelected] = createSignal(''); // '' = all categories

    // category pills (best effort: the page works without them)
    (async () => {
        try {
            const req = await axios.get('/api/categories', {
                validateStatus: () => true,
            });
            if (req.status === 200 && Array.isArray(req.data?.data))
                setCats(req.data.data.slice(0, 14));
        } catch {
            /* ignore */
        }
    })();

    createEffect(async () => {
        const game = selected();
        setState('loading');
        try {
            const req = await axios.get('/api/top', {
                params: game ? { game } : {},
                validateStatus: () => true,
            });
            if (game !== selected()) return; // a newer pick already took over
            if (req.status === 200 && Array.isArray(req.data?.data)) {
                setStreams(req.data.data);
                setState('ready');
            } else setState('error');
        } catch {
            setState('error');
        }
    });

    const pill = (active: boolean) =>
        `shrink-0 px-4 py-1.5 rounded-full text-sm transition-colors ${
            active
                ? 'bg-primary text-primary-content'
                : 'bg-base-200 text-base-content/70 hover:bg-neutral'
        }`;

    const featured = () => streams()[0],
        rest = () => (selected() === '' ? streams().slice(1) : streams());

    return (
        <>
            <title>Twineo - Most watched</title>
            <div class="max-w-7xl mx-auto p-4 lg:p-6">
                <h1 class="text-2xl font-bold">Most watched right now</h1>

                <div class="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
                    <button
                        class={pill(selected() === '')}
                        onClick={() => setSelected('')}
                    >
                        All
                    </button>
                    <For each={cats()}>
                        {(c) => (
                            <button
                                class={pill(selected() === c.name)}
                                onClick={() => setSelected(c.name)}
                            >
                                {c.displayName}
                            </button>
                        )}
                    </For>
                    <A
                        href="/categories"
                        class="shrink-0 px-4 py-1.5 rounded-full text-sm text-accent hover:underline"
                    >
                        Browse all →
                    </A>
                </div>

                <Show when={state() === 'loading'}>
                    <div class="mt-5">
                        <Show when={selected() === ''}>
                            <HeroSkeleton />
                        </Show>
                        <div class="mt-6">
                            <StreamGridSkeleton />
                        </div>
                    </div>
                </Show>

                <Show when={state() === 'error'}>
                    <div class="mt-6 rounded-2xl bg-base-200 p-6 text-base-content/70">
                        Couldn't load the live directory. Twitch may be blocking
                        or rate-limiting this server. You can still search for a
                        channel above.
                    </div>
                </Show>

                <Show when={state() === 'ready' && featured()}>
                    <Show when={selected() === ''}>
                        <A
                            href={`/${featured()!.login}`}
                            class="relative mt-5 block rounded-3xl overflow-hidden bg-base-200 group"
                        >
                            <div class="aspect-[21/9] min-h-[14rem] max-h-[26rem]">
                                <Show when={featured()!.thumbnail}>
                                    <img
                                        class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                        src={proxied(featured()!.thumbnail)}
                                        alt=""
                                    />
                                </Show>
                            </div>
                            <div class="absolute inset-0 bg-gradient-to-t from-base-300 via-base-300/50 to-transparent" />
                            <div class="absolute inset-x-0 bottom-0 p-5 md:p-8 flex items-end gap-4">
                                <Show when={featured()!.avatar}>
                                    <img
                                        class="w-14 h-14 rounded-full ring-2 ring-primary object-cover hidden sm:block"
                                        src={proxied(featured()!.avatar)}
                                        alt=""
                                    />
                                </Show>
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-2 mb-1">
                                        <span class="px-2 py-0.5 rounded-md bg-error text-error-content text-[11px] font-bold tracking-wide">
                                            LIVE
                                        </span>
                                        <span class="text-sm text-base-content/80">
                                            {formatViewers(featured()!.viewers)}{' '}
                                            viewers
                                        </span>
                                    </div>
                                    <h2 class="text-xl md:text-3xl font-bold line-clamp-1">
                                        {featured()!.title ||
                                            featured()!.displayName}
                                    </h2>
                                    <p class="text-sm md:text-base text-base-content/70 truncate">
                                        {featured()!.displayName} ·{' '}
                                        <span class="text-accent">
                                            {featured()!.game}
                                        </span>
                                    </p>
                                </div>
                                <span class="btn btn-primary rounded-xl hidden sm:inline-flex">
                                    Watch now
                                </span>
                            </div>
                        </A>
                    </Show>

                    <div class={`mt-6 grid ${gridClass()}`}>
                        <For each={rest()}>
                            {(ch) => <StreamCard ch={ch} />}
                        </For>
                    </div>
                </Show>
            </div>
        </>
    );
};

export default Home;
