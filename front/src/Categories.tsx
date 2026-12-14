import { Component, For, Show, createSignal } from 'solid-js';
import axios from 'axios';
import { CategoryGridSkeleton } from './components/skeleton';
import CategoryCard from './components/categoryCard';
import { directoryCategory } from './utils/types';

const Categories: Component = () => {
    const [cats, setCats] = createSignal<directoryCategory[]>([]),
        [state, setState] = createSignal<'loading' | 'ready' | 'error'>(
            'loading'
        );

    (async () => {
        try {
            const req = await axios.get('/api/categories', {
                validateStatus: () => true,
            });
            if (req.status === 200 && Array.isArray(req.data?.data)) {
                setCats(req.data.data);
                setState('ready');
            } else setState('error');
        } catch {
            setState('error');
        }
    })();

    return (
        <>
            <title>Twineo - Browse</title>
            <div class="max-w-7xl mx-auto p-4 lg:p-6">
                <h1 class="text-2xl font-bold">Browse categories</h1>
                <Show when={state() === 'loading'}>
                    <div class="mt-5">
                        <CategoryGridSkeleton count={18} />
                    </div>
                </Show>
                <Show when={state() === 'error'}>
                    <div class="mt-6 rounded-2xl bg-base-200 p-6 text-base-content/70">
                        Couldn't load categories right now.
                    </div>
                </Show>
                <Show when={state() === 'ready'}>
                    <div class="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                        <For each={cats()}>
                            {(cat) => <CategoryCard cat={cat} />}
                        </For>
                    </div>
                </Show>
            </div>
        </>
    );
};

export default Categories;
