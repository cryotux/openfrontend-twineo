import { Component, For, Show, createEffect, createSignal } from 'solid-js';
import { A, useSearchParams } from '@solidjs/router';
import axios from 'axios';
import { ChannelRowsSkeleton } from './components/skeleton';
import formatViewers from './utils/formatViewers';
import CategoryCard from './components/categoryCard';
import { directoryCategory, directoryChannel } from './utils/types';

const proxied = (url: string) => `/api/proxy?url=${btoa(url)}`;

const Search: Component = () => {
    const [params] = useSearchParams(),
        [results, setResults] = createSignal<directoryChannel[]>([]),
        [categories, setCategories] = createSignal<directoryCategory[]>([]),
        [degraded, setDegraded] = createSignal(false),
        [reason, setReason] = createSignal(''),
        [state, setState] = createSignal<'loading' | 'ready' | 'error'>(
            'loading'
        );

    createEffect(async () => {
        const term = String(params.term || '').trim();
        if (term.length < 1) {
            setResults([]);
            setCategories([]);
            setState('ready');
            return;
        }
        setState('loading');
        try {
            const req = await axios.get('/api/search', {
                params: { term },
                validateStatus: () => true,
            });
            // ignore a slow response if the user already searched again
            if (term !== String(params.term || '').trim()) return;
            if (req.status === 200 && Array.isArray(req.data?.data?.channels)) {
                setResults(req.data.data.channels);
                setCategories(req.data.data.categories || []);
                setDegraded(!!req.data.data.degraded);
                setState('ready');
            } else {
                setReason(String(req.data?.error || `HTTP ${req.status}`));
                setState('error');
            }
        } catch {
            setState('error');
        }
    });

    return (
        <>
            <title>Search - {params.term}</title>
            <div class="max-w-4xl mx-auto p-4 lg:p-6">
                <h1 class="text-2xl font-bold">
                    Channels matching{' '}
                    <span class="text-accent">“{params.term}”</span>
                </h1>

                <Show when={state() === 'loading'}>
                    <div class="mt-5">
                        <ChannelRowsSkeleton />
                    </div>
                </Show>

                <Show when={state() === 'error'}>
                    <div class="mt-6 rounded-2xl bg-base-200 p-6 text-base-content/70">
                        Search failed. Twitch may have rejected the request. You
                        can still open a channel directly by typing its exact
                        URL, e.g. twitch.tv/name.
                        <Show when={reason()}>
                            <div class="mt-2 text-xs text-base-content/50 break-all">
                                {reason()}
                            </div>
                        </Show>
                    </div>
                </Show>

                <Show when={state() === 'ready'}>
                    <Show when={degraded()}>
                        <div class="mt-4 rounded-xl bg-warning/15 text-sm p-3">
                            Twitch's full search is unavailable right now, so
                            only an exact channel name is shown.
                        </div>
                    </Show>
                    <Show when={categories().length > 0}>
                        <h2 class="mt-6 text-lg font-semibold">Categories</h2>
                        <div class="mt-3 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                            <For each={categories().slice(0, 6)}>
                                {(cat) => <CategoryCard cat={cat} />}
                            </For>
                        </div>
                        <h2 class="mt-8 text-lg font-semibold">Channels</h2>
                    </Show>
                    <Show
                        when={results().length > 0}
                        fallback={
                            <div class="mt-6 rounded-2xl bg-base-200 p-6 text-base-content/70">
                                No channels found.
                            </div>
                        }
                    >
                        <div class="mt-5 flex flex-col gap-2">
                            <For each={results()}>
                                {(ch) => (
                                    <A
                                        href={`/${ch.login}`}
                                        class="flex items-center gap-4 p-3 rounded-2xl bg-base-200 hover:bg-neutral transition-colors"
                                    >
                                        <div class="relative shrink-0">
                                            <Show
                                                when={ch.avatar}
                                                fallback={
                                                    <div class="w-14 h-14 rounded-full bg-neutral flex items-center justify-center text-lg font-semibold uppercase">
                                                        {ch.displayName.slice(
                                                            0,
                                                            1
                                                        )}
                                                    </div>
                                                }
                                            >
                                                <img
                                                    class="w-14 h-14 rounded-full object-cover"
                                                    src={proxied(ch.avatar)}
                                                    loading="lazy"
                                                    alt=""
                                                />
                                            </Show>
                                            <Show when={ch.live}>
                                                <span class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-error ring-2 ring-base-200" />
                                            </Show>
                                        </div>
                                        <div class="min-w-0 flex-1">
                                            <div class="font-semibold truncate">
                                                {ch.displayName}
                                            </div>
                                            <Show
                                                when={ch.live}
                                                fallback={
                                                    <div class="text-sm text-base-content/50">
                                                        Offline
                                                    </div>
                                                }
                                            >
                                                <div class="text-sm text-base-content/70 truncate">
                                                    {ch.title}
                                                </div>
                                                <div class="text-sm text-accent truncate">
                                                    {ch.game}
                                                </div>
                                            </Show>
                                        </div>
                                        <Show when={ch.live}>
                                            <div class="text-right shrink-0">
                                                <span class="px-2 py-0.5 rounded-md bg-error text-error-content text-[11px] font-bold tracking-wide">
                                                    LIVE
                                                </span>
                                                <div class="mt-1 text-xs text-base-content/60">
                                                    {formatViewers(ch.viewers)}{' '}
                                                    viewers
                                                </div>
                                            </div>
                                        </Show>
                                    </A>
                                )}
                            </For>
                        </div>
                    </Show>
                </Show>
            </div>
        </>
    );
};

export default Search;
