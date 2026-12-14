import type { Component } from 'solid-js';
import { Route, Routes, useParams } from '@solidjs/router';
import { Show, lazy } from 'solid-js';

import Home from './Home';
import Shell from './components/shell';

// lazy load /:username, /videos/:id, /:username/:slug
const Stream = lazy(() => import('./Stream')),
    Clips = lazy(() => import('./Clips')),
    Vod = lazy(() => import('./Vod')),
    Favorites = lazy(() => import('./Favorites')),
    Search = lazy(() => import('./Search')),
    Settings = lazy(() => import('./Settings')),
    Categories = lazy(() => import('./Categories')),
    Category = lazy(() => import('./Category'));

// These pages read their route params once on creation, so a client-side
// jump between two channels (e.g. from the sidebar) must build a fresh page.
const keyed =
    (Page: Component, key: (p: Record<string, string>) => string): Component =>
    () => {
        const params = useParams();
        return (
            <Show when={key(params)} keyed>
                {(_key: string) => <Page />}
            </Show>
        );
    };

const StreamRoute = keyed(Stream, (p) => p.username),
    ClipsRoute = keyed(Clips, (p) => `${p.username}/${p.slug}`),
    VodRoute = keyed(Vod, (p) => p.id),
    CategoryRoute = keyed(Category, (p) => p.name);

const App: Component = () => {
    return (
        <Shell>
            <Routes>
                <Route path="/" component={Home} />
                <Route path="/settings" component={Settings} />
                <Route path="/favorites" component={Favorites} />
                <Route path="/search" component={Search} />
                <Route path="/categories" component={Categories} />
                <Route path="/category/:name" component={CategoryRoute} />
                <Route path="/:username" component={StreamRoute} />
                <Route path="/:username/clip/:slug" component={ClipsRoute} />
                <Route path="/videos/:id" component={VodRoute} />
            </Routes>
        </Shell>
    );
};

export default App;
