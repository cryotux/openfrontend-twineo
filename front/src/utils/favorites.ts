import { createSignal } from 'solid-js';
import axios from 'axios';

export interface FavChannel {
    login: string;
    displayName: string;
    avatar: string;
    banner: string;
    description: string;
    live: boolean;
}

export function readFavs(): string[] {
    try {
        const items = localStorage.getItem('favorites');
        return items == null ? [] : JSON.parse(items);
    } catch {
        return [];
    }
}

const [channels, setChannels] = createSignal<FavChannel[]>([]);
let started = false;

async function refresh() {
    const logins = readFavs();

    // show names immediately, fill in avatars / live status as they arrive
    setChannels((prev) =>
        logins.map(
            (login) =>
                prev.find((p) => p.login === login) || {
                    login,
                    displayName: login,
                    avatar: '',
                    banner: '',
                    description: '',
                    live: false,
                }
        )
    );

    await Promise.all(
        logins.map(async (login) => {
            try {
                const req = await axios.get(`/api/user/${login}`, {
                    validateStatus: () => true,
                });
                const d = req.data?.data;
                if (req.status !== 200 || req.data?.error != null || !d) return;
                setChannels((prev) =>
                    prev.map((c) =>
                        c.login === login
                            ? {
                                  login,
                                  displayName: d.displayName || login,
                                  avatar: d.avatar
                                      ? `/api/proxy?url=${btoa(d.avatar)}`
                                      : '',
                                  banner: d.banner
                                      ? `/api/proxy?url=${btoa(d.banner)}`
                                      : '',
                                  description: d.description || '',
                                  live: !!d.live,
                              }
                            : c
                    )
                );
            } catch {
                /* keep the placeholder entry */
            }
        })
    );
}

/** call once; keeps the list in sync with localStorage + refreshes live status */
export function initFavorites() {
    if (started) return;
    started = true;
    refresh();
    window.addEventListener('favorites-changed', refresh);
    setInterval(refresh, 120000);
}

export const favoriteChannels = () =>
    [...channels()].sort((a, b) => Number(b.live) - Number(a.live));
