import {
    Component,
    For,
    JSX,
    Show,
    createEffect,
    createSignal,
    onMount,
} from 'solid-js';
import { A, useLocation, useNavigate, useSearchParams } from '@solidjs/router';
import {
    FiCode,
    FiCompass,
    FiHeart,
    FiHome,
    FiEye,
    FiEyeOff,
    FiMenu,
    FiMoon,
    FiSearch,
    FiSettings,
    FiSun,
} from 'solid-icons/fi';
import { resolveDirectTarget } from '../utils/resolveTarget';
import { favoriteChannels, initFavorites } from '../utils/favorites';
import { playerActive, theater } from '../utils/playerPrefs';
import {
    hideOffline,
    resolvedTheme,
    setHideOffline,
    toggleTheme,
} from '../utils/settings';

const Logo: Component = () => (
    <A href="/" class="select-none text-xl font-bold tracking-tight">
        Twineo
    </A>
);

const Avatar: Component<{ src: string; name: string; live: boolean }> = (
    props
) => (
    <div class="relative shrink-0">
        <Show
            when={props.src}
            fallback={
                <div class="w-8 h-8 rounded-full bg-neutral flex items-center justify-center text-xs font-semibold uppercase">
                    {props.name.slice(0, 1)}
                </div>
            }
        >
            <img
                class="w-8 h-8 rounded-full object-cover"
                src={props.src}
                alt=""
            />
        </Show>
        <Show when={props.live}>
            <span class="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-error ring-2 ring-base-200" />
        </Show>
    </div>
);

const Shell: Component<{ children?: JSX.Element }> = (props) => {
    const navigate = useNavigate(),
        location = useLocation(),
        [searchParams] = useSearchParams(),
        [query, setQuery] = createSignal(''),
        [collapsed, setCollapsed] = createSignal(
            localStorage.getItem('sidebar') === 'collapsed'
        );

    onMount(initFavorites);

    const shownChannels = () =>
        hideOffline()
            ? favoriteChannels().filter((c) => c.live)
            : favoriteChannels();

    const toggleSidebar = () => {
        const next = !collapsed();
        setCollapsed(next);
        try {
            localStorage.setItem('sidebar', next ? 'collapsed' : 'open');
        } catch {
            /* ignore */
        }
    };

    // keep the box in sync with the current search page
    createEffect(() => {
        if (location.pathname === '/search') {
            setQuery(String(searchParams.term || ''));
        }
    });

    const submit = (e: Event) => {
        e.preventDefault();
        const text = query().trim();
        if (text.length < 1) return;
        // urls / clips / vod ids go straight there, everything else is a search
        const direct = resolveDirectTarget(text);
        if (direct) {
            navigate(direct);
            setQuery('');
        } else {
            navigate(`/search?term=${encodeURIComponent(text)}`);
        }
    };

    const navItem = (active: boolean) =>
        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
            active
                ? 'bg-primary/20 text-accent font-medium'
                : 'text-base-content/70 hover:bg-base-100/60 hover:text-base-content'
        }`;

    return (
        <div class="h-screen flex flex-col bg-base-300 text-base-content">
            {/* top bar */}
            <header class="h-16 shrink-0 flex items-center gap-3 px-4 bg-base-200 border-b border-base-content/10">
                <button
                    class="btn btn-ghost btn-sm btn-square hidden lg:inline-flex"
                    onClick={toggleSidebar}
                    aria-label="Toggle sidebar"
                >
                    <FiMenu size={20} />
                </button>
                <Logo />
                <form
                    class="flex-1 max-w-2xl mx-auto"
                    onSubmit={submit}
                    role="search"
                >
                    <label class="flex items-center gap-2 h-10 px-3 rounded-xl bg-base-300 border border-base-content/10 focus-within:border-primary/70 transition-colors">
                        <FiSearch class="opacity-60 shrink-0" />
                        <input
                            class="flex-1 min-w-0 bg-transparent outline-none text-sm placeholder:text-base-content/40"
                            type="text"
                            placeholder="Search channels, or paste a Twitch link…"
                            value={query()}
                            onInput={(e) => setQuery(e.currentTarget.value)}
                        />
                    </label>
                </form>
                <button
                    class="btn btn-ghost btn-sm btn-square"
                    onClick={toggleTheme}
                    aria-label="Switch dark / light theme"
                    title="Switch dark / light theme"
                >
                    {resolvedTheme() === 'dark' ? (
                        <FiSun size={18} />
                    ) : (
                        <FiMoon size={18} />
                    )}
                </button>
                <a
                    class="btn btn-sm btn-ghost gap-2 hidden md:inline-flex"
                    href={
                        import.meta.env.VITE_SOURCE_URL ||
                        'https://codeberg.org/CloudyyUw/twineo'
                    }
                    target="_blank"
                    rel="noreferrer"
                >
                    <FiCode /> Source
                </a>
            </header>

            <div class="flex flex-1 min-h-0">
                {/* sidebar */}
                <aside
                    class={`${
                        theater() && playerActive()
                            ? 'hidden'
                            : 'hidden lg:flex'
                    } flex-col shrink-0 bg-base-200 border-r border-base-content/10 overflow-y-auto p-3 gap-1 transition-[width] duration-200 ${
                        collapsed() ? 'w-[4.5rem]' : 'w-60'
                    }`}
                >
                    <A
                        href="/"
                        end
                        class={navItem(location.pathname === '/')}
                        title="Home"
                    >
                        <FiHome size={18} />
                        <Show when={!collapsed()}>Home</Show>
                    </A>
                    <A
                        href="/categories"
                        class={navItem(
                            location.pathname === '/categories' ||
                                location.pathname.startsWith('/category/')
                        )}
                        title="Browse"
                    >
                        <FiCompass size={18} />
                        <Show when={!collapsed()}>Browse</Show>
                    </A>
                    <A
                        href="/favorites"
                        class={navItem(location.pathname === '/favorites')}
                        title="Favorites"
                    >
                        <FiHeart size={18} />
                        <Show when={!collapsed()}>Favorites</Show>
                    </A>

                    <div class="h-px bg-base-content/10 my-2" />
                    <Show when={!collapsed()}>
                        <div class="px-3 pb-1 flex items-center justify-between text-xs uppercase tracking-wider text-base-content/50">
                            <span>Followed channels</span>
                            <button
                                class="btn btn-ghost btn-xs btn-square normal-case"
                                onClick={() => setHideOffline(!hideOffline())}
                                title={
                                    hideOffline()
                                        ? 'Showing live channels only'
                                        : 'Hide offline channels'
                                }
                                aria-pressed={hideOffline()}
                            >
                                {hideOffline() ? (
                                    <FiEyeOff size={14} />
                                ) : (
                                    <FiEye size={14} />
                                )}
                            </button>
                        </div>
                    </Show>
                    <Show
                        when={favoriteChannels().length > 0}
                        fallback={
                            <Show when={!collapsed()}>
                                <p class="px-3 text-xs text-base-content/40">
                                    Tap the heart on a channel to pin it here.
                                </p>
                            </Show>
                        }
                    >
                        <Show
                            when={shownChannels().length > 0}
                            fallback={
                                <Show when={!collapsed()}>
                                    <p class="px-3 text-xs text-base-content/40">
                                        Nobody you follow is live.
                                    </p>
                                </Show>
                            }
                        >
                            <For each={shownChannels()}>
                                {(ch) => (
                                    <A
                                        href={`/${ch.login}`}
                                        class={navItem(
                                            location.pathname.toLowerCase() ===
                                                `/${ch.login}`
                                        )}
                                        title={ch.displayName}
                                    >
                                        <Avatar
                                            src={ch.avatar}
                                            name={ch.displayName}
                                            live={ch.live}
                                        />
                                        <Show when={!collapsed()}>
                                            <span class="truncate flex-1">
                                                {ch.displayName}
                                            </span>
                                            <Show when={ch.live}>
                                                <span class="text-[10px] font-semibold text-error">
                                                    LIVE
                                                </span>
                                            </Show>
                                        </Show>
                                    </A>
                                )}
                            </For>
                        </Show>
                    </Show>
                    <div class="flex-1" />
                    <A
                        href="/settings"
                        class={navItem(location.pathname === '/settings')}
                        title="Settings"
                    >
                        <FiSettings size={18} />
                        <Show when={!collapsed()}>Settings</Show>
                    </A>
                </aside>

                {/* page */}
                <main
                    class={`flex-1 min-w-0 overflow-y-auto bg-base-100 pb-20 lg:pb-0 ${
                        theater() && playerActive()
                            ? ''
                            : 'rounded-tl-2xl lg:rounded-tl-3xl'
                    }`}
                >
                    {props.children}
                </main>
            </div>

            {/* mobile bottom nav */}
            <nav class="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-base-200 border-t border-base-content/10 flex">
                <A
                    href="/"
                    end
                    class="flex-1 flex flex-col items-center justify-center gap-1 text-xs"
                    activeClass="text-primary"
                >
                    <FiHome size={20} /> Home
                </A>
                <A
                    href="/categories"
                    class="flex-1 flex flex-col items-center justify-center gap-1 text-xs"
                    activeClass="text-primary"
                >
                    <FiCompass size={20} /> Browse
                </A>
                <A
                    href="/favorites"
                    class="flex-1 flex flex-col items-center justify-center gap-1 text-xs"
                    activeClass="text-primary"
                >
                    <FiHeart size={20} /> Favorites
                </A>
            </nav>
        </div>
    );
};

export default Shell;
