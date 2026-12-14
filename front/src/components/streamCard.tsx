import { Component, Show } from 'solid-js';
import { A } from '@solidjs/router';
import { directoryChannel } from '../utils/types';
import formatViewers from '../utils/formatViewers';
import { density } from '../utils/settings';

const proxied = (url: string) => `/api/proxy?url=${btoa(url)}`;

const StreamCard: Component<{ ch: directoryChannel }> = (props) => (
    <A
        href={`/${props.ch.login}`}
        class="group rounded-2xl bg-base-200 overflow-hidden hover:bg-neutral transition-colors"
    >
        <div class="relative aspect-video overflow-hidden bg-base-300">
            <Show when={props.ch.thumbnail}>
                <img
                    class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    src={proxied(props.ch.thumbnail)}
                    loading="lazy"
                    alt=""
                />
            </Show>
            <span class="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-error text-error-content text-[11px] font-bold tracking-wide">
                LIVE
            </span>
            <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-xs font-medium">
                {formatViewers(props.ch.viewers)} viewers
            </span>
        </div>
        <div class={`flex gap-3 ${density() === 'compact' ? 'p-2' : 'p-3'}`}>
            <Show when={props.ch.avatar && density() !== 'compact'}>
                <img
                    class="w-10 h-10 rounded-full object-cover shrink-0"
                    src={proxied(props.ch.avatar)}
                    loading="lazy"
                    alt=""
                />
            </Show>
            <div class="min-w-0">
                <h3
                    class={`font-semibold leading-snug line-clamp-1 ${
                        density() === 'compact' ? 'text-sm' : ''
                    }`}
                >
                    {props.ch.title || props.ch.displayName}
                </h3>
                <div class="text-sm text-base-content/70 truncate">
                    {props.ch.displayName}
                </div>
                <div class="text-sm text-accent truncate">{props.ch.game}</div>
            </div>
        </div>
    </A>
);

export default StreamCard;
