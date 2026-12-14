import { Component, Show } from 'solid-js';
import { A } from '@solidjs/router';
import { directoryCategory } from '../utils/types';
import formatViewers from '../utils/formatViewers';

export const categoryHref = (c: { name: string }) =>
    `/category/${encodeURIComponent(c.name)}`;

const CategoryCard: Component<{ cat: directoryCategory }> = (props) => (
    <A href={categoryHref(props.cat)} class="group block">
        <div class="aspect-[3/4] rounded-2xl overflow-hidden bg-base-200 ring-0 group-hover:ring-2 ring-primary transition-shadow">
            <Show when={props.cat.boxArt}>
                <img
                    class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    src={`/api/proxy?url=${btoa(props.cat.boxArt)}`}
                    loading="lazy"
                    alt=""
                />
            </Show>
        </div>
        <div class="mt-2 px-1">
            <div class="font-semibold truncate">{props.cat.displayName}</div>
            <Show when={props.cat.viewers > 0}>
                <div class="text-xs text-base-content/60">
                    {formatViewers(props.cat.viewers)} viewers
                </div>
            </Show>
        </div>
    </A>
);

export default CategoryCard;
