import { Component, For, JSX, Show } from 'solid-js';
import { density, gridClass, skeletonsEnabled } from '../utils/settings';

const Spinner = () => (
    <div class="flex justify-center py-24">
        <span class="loading loading-spinner loading-lg text-primary" />
    </div>
);

/** the "Loading placeholders" setting can swap skeletons for a spinner */
const gate = (body: () => JSX.Element, fallback: JSX.Element = <Spinner />) => (
    <Show when={skeletonsEnabled()} fallback={fallback}>
        {body()}
    </Show>
);

const bar = 'rounded-lg bg-base-content/10';

export const StreamCardSkeleton: Component = () => (
    <div class="rounded-2xl bg-base-200 overflow-hidden animate-pulse">
        <div class="aspect-video bg-base-content/10" />
        <div class="p-3 flex gap-3">
            {density() !== 'compact' && (
                <div class="w-10 h-10 rounded-full bg-base-content/10 shrink-0" />
            )}
            <div class="flex-1 space-y-2 pt-1">
                <div class={`${bar} h-3.5 w-4/5`} />
                <div class={`${bar} h-3 w-1/2`} />
                <div class={`${bar} h-3 w-1/3`} />
            </div>
        </div>
    </div>
);

export const StreamGridSkeleton: Component<{ count?: number }> = (props) =>
    gate(() => (
        <div class={`grid ${gridClass()}`}>
            <For each={Array.from({ length: props.count ?? 12 })}>
                {() => <StreamCardSkeleton />}
            </For>
        </div>
    ));

export const HeroSkeleton: Component = () =>
    gate(
        () => (
            <div class="rounded-3xl bg-base-200 aspect-[21/9] min-h-[14rem] max-h-[26rem] animate-pulse" />
        ),
        <></>
    );

export const CategoryGridSkeleton: Component<{ count?: number }> = (props) =>
    gate(() => (
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            <For each={Array.from({ length: props.count ?? 12 })}>
                {() => (
                    <div class="animate-pulse">
                        <div class="aspect-[3/4] rounded-2xl bg-base-200" />
                        <div class={`${bar} h-3.5 w-3/4 mt-3`} />
                        <div class={`${bar} h-3 w-1/2 mt-2`} />
                    </div>
                )}
            </For>
        </div>
    ));

export const ChannelRowsSkeleton: Component<{ count?: number }> = (props) =>
    gate(() => (
        <div class="flex flex-col gap-2">
            <For each={Array.from({ length: props.count ?? 6 })}>
                {() => (
                    <div class="flex items-center gap-4 p-3 rounded-2xl bg-base-200 animate-pulse">
                        <div class="w-14 h-14 rounded-full bg-base-content/10 shrink-0" />
                        <div class="flex-1 space-y-2">
                            <div class={`${bar} h-4 w-1/3`} />
                            <div class={`${bar} h-3 w-2/3`} />
                        </div>
                    </div>
                )}
            </For>
        </div>
    ));
