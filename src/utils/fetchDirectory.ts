import axios from 'axios';

const clientId = process.env.CLIENTID || 'kimne78kx3ncx6brgo4mv6wki5h1ko',
    userAgent =
        process.env.USERAGENT ||
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36';

export interface DirectoryChannel {
    login: string;
    displayName: string;
    avatar: string;
    live: boolean;
    title: string;
    game: string;
    viewers: number;
    thumbnail: string;
}

export interface DirectoryCategory {
    id: string;
    name: string;
    displayName: string;
    boxArt: string;
    viewers: number;
}

const STREAM_FIELDS = `
    id
    title
    viewersCount
    previewImageURL(width: 440, height: 248)
    game { displayName }
`;

async function gql(query: string, variables: object = {}) {
    const res = await axios.post(
        'https://gql.twitch.tv/gql',
        { query, variables },
        {
            headers: {
                'User-Agent': userAgent,
                Referer: 'https://www.twitch.tv/',
                Origin: 'https://www.twitch.tv/',
                'Client-ID': clientId,
            },
            timeout: 10000,
            validateStatus: () => true,
        }
    );
    if (res.status !== 200 || !res.data || res.data.errors || !res.data.data) {
        const why = res.data?.errors?.[0]?.message || `HTTP ${res.status}`;
        throw new Error(why);
    }
    return res.data.data;
}

function fromStream(node: any): DirectoryChannel | null {
    const b = node?.broadcaster;
    if (!b?.login) return null;
    return {
        login: String(b.login).toLowerCase(),
        displayName: b.displayName || b.login,
        avatar: b.profileImageURL || '',
        live: true,
        title: node.title || '',
        game: node.game?.displayName || '',
        viewers: node.viewersCount || 0,
        thumbnail: node.previewImageURL || '',
    };
}

function fromUser(u: any): DirectoryChannel | null {
    if (!u?.login) return null;
    return {
        login: String(u.login).toLowerCase(),
        displayName: u.displayName || u.login,
        avatar: u.profileImageURL || '',
        live: !!u.stream,
        title: u.stream?.title || '',
        game: u.stream?.game?.displayName || '',
        viewers: u.stream?.viewersCount || 0,
        thumbnail: u.stream?.previewImageURL || '',
    };
}

const BROADCASTER = `broadcaster { login displayName profileImageURL(width: 70) }`,
    USER_FIELDS = `login displayName profileImageURL(width: 70) stream { ${STREAM_FIELDS} }`;

/** most watched live streams right now */
export async function fetchTopStreams(
    limit: number,
    game?: string
): Promise<DirectoryChannel[]> {
    if (game) return (await fetchCategory(game, limit)).streams;

    const candidates = [
        `query($n: Int!) { streams(first: $n) { edges { node { ${STREAM_FIELDS} ${BROADCASTER} } } } }`,
        `query($n: Int!) { streams(first: $n, options: { sort: VIEWER_COUNT }) { edges { node { ${STREAM_FIELDS} ${BROADCASTER} } } } }`,
    ];
    let lastErr: unknown;
    for (const q of candidates) {
        try {
            const data = await gql(q, { n: limit });
            const out = (data.streams?.edges || [])
                .map((e: any) => fromStream(e.node))
                .filter(Boolean) as DirectoryChannel[];
            if (out.length > 0) return out;
        } catch (e) {
            lastErr = e;
        }
    }
    console.warn('[directory] top streams failed:', lastErr);
    throw lastErr || new Error('no streams returned');
}

/** channels matching a search term (live ones first).
 *  `degraded` = Twitch refused every search query, so only an exact
 *  channel-name match is returned. */
export async function searchChannels(
    term: string
): Promise<{ channels: DirectoryChannel[]; degraded: boolean }> {
    const item = `item { ... on User { ${USER_FIELDS} } }`,
        candidates: {
            q: string;
            vars: object;
            pick: (d: any) => any[];
        }[] = [
            {
                // same shape the Twitch website sends
                q: `query($t: String!, $o: SearchForOptions) { searchFor(userQuery: $t, platform: "web", options: $o) { channels { edges { ${item} } } } }`,
                vars: { t: term, o: { targets: [{ index: 'CHANNEL' }] } },
                pick: (d) =>
                    d.searchFor?.channels?.edges?.map((e: any) => e.item),
            },
            {
                q: `query($t: String!) { searchFor(userQuery: $t, platform: "web", options: { targets: [{ index: CHANNEL }] }) { channels { edges { ${item} } } } }`,
                vars: { t: term },
                pick: (d) =>
                    d.searchFor?.channels?.edges?.map((e: any) => e.item),
            },
            {
                q: `query($t: String!) { searchUsers(userQuery: $t) { edges { node { ${USER_FIELDS} } } } }`,
                vars: { t: term },
                pick: (d) => d.searchUsers?.edges?.map((e: any) => e.node),
            },
        ];
    const errors: string[] = [];
    for (const c of candidates) {
        try {
            const data = await gql(c.q, c.vars),
                out = (c.pick(data) || [])
                    .map(fromUser)
                    .filter(Boolean) as DirectoryChannel[];
            // a valid query that returns nothing is a real "no results"
            return {
                channels: out.sort((a, b) => Number(b.live) - Number(a.live)),
                degraded: false,
            };
        } catch (e) {
            errors.push(String((e as Error).message || e));
        }
    }
    console.warn('[directory] search failed:', errors.join(' | '));

    // last resort: an exact channel name still works through the user query
    const login = term.toLowerCase().replace(/^@/, '');
    if (/^[a-z0-9_]{1,25}$/.test(login)) {
        try {
            const data = await gql(
                `query($l: String!) { user(login: $l) { ${USER_FIELDS} } }`,
                { l: login }
            );
            const one = fromUser(data.user);
            return { channels: one ? [one] : [], degraded: true };
        } catch (e) {
            errors.push(String((e as Error).message || e));
        }
    }
    throw new Error(errors.join(' | ') || 'search failed');
}

// ---------------------------------------------------------------- categories

const GAME_FIELDS = `id name displayName boxArtURL(width: 285, height: 380) viewersCount`;

function fromGame(g: any): DirectoryCategory | null {
    if (!g?.name && !g?.displayName) return null;
    return {
        id: String(g.id || ''),
        name: g.name || g.displayName,
        displayName: g.displayName || g.name,
        boxArt: g.boxArtURL || g.avatarURL || '',
        viewers: g.viewersCount || 0,
    };
}

/** most watched categories */
export async function fetchTopCategories(
    limit: number
): Promise<DirectoryCategory[]> {
    const candidates: { q: string; pick: (d: any) => any[] }[] = [
        {
            q: `query($n: Int!) { games(first: $n) { edges { node { ${GAME_FIELDS} } } } }`,
            pick: (d) => d.games?.edges?.map((e: any) => e.node),
        },
        {
            q: `query($n: Int!) { directoriesWithTags(first: $n, options: { sort: VIEWER_COUNT }) { edges { node { ... on Game { id name displayName avatarURL(width: 285, height: 380) viewersCount } } } } }`,
            pick: (d) => d.directoriesWithTags?.edges?.map((e: any) => e.node),
        },
    ];
    let lastErr: unknown;
    for (const c of candidates) {
        try {
            const data = await gql(c.q, { n: limit });
            const out = (c.pick(data) || [])
                .map(fromGame)
                .filter(Boolean) as DirectoryCategory[];
            if (out.length > 0) return out;
        } catch (e) {
            lastErr = e;
        }
    }
    console.warn('[directory] categories failed:', lastErr);
    throw lastErr || new Error('no categories returned');
}

/** one category and its most watched live streams */
export async function fetchCategory(
    name: string,
    limit: number
): Promise<{ category: DirectoryCategory; streams: DirectoryChannel[] }> {
    const body = `${GAME_FIELDS} streams(first: $n) { edges { node { ${STREAM_FIELDS} ${BROADCASTER} } } }`,
        candidates = [
            `query($g: String!, $n: Int!) { game(name: $g) { ${body} } }`,
            `query($g: String!, $n: Int!) { game(slug: $g) { ${body} } }`,
        ];
    let lastErr: unknown;
    for (const q of candidates) {
        try {
            const data = await gql(q, { g: name, n: limit });
            const category = fromGame(data.game);
            if (!category) continue;
            const streams = (data.game.streams?.edges || [])
                .map((e: any) => fromStream(e.node))
                .filter(Boolean) as DirectoryChannel[];
            return { category, streams };
        } catch (e) {
            lastErr = e;
        }
    }
    console.warn('[directory] category failed:', lastErr);
    throw lastErr || new Error('category not found');
}

/** categories matching a search term (best effort: never throws) */
export async function searchCategories(
    term: string
): Promise<DirectoryCategory[]> {
    const candidates: { q: string; pick: (d: any) => any[] }[] = [
        {
            q: `query($t: String!) { searchCategories(query: $t, first: 12) { edges { node { ${GAME_FIELDS} } } } }`,
            pick: (d) => d.searchCategories?.edges?.map((e: any) => e.node),
        },
        {
            q: `query($t: String!) { searchFor(userQuery: $t, platform: "web", target: { index: GAME }) { games { edges { item { ... on Game { ${GAME_FIELDS} } } } } } }`,
            pick: (d) => d.searchFor?.games?.edges?.map((e: any) => e.item),
        },
    ];
    for (const c of candidates) {
        try {
            const data = await gql(c.q, { t: term });
            const out = (c.pick(data) || [])
                .map(fromGame)
                .filter(Boolean) as DirectoryCategory[];
            if (out.length > 0) return out;
        } catch {
            /* try next */
        }
    }
    return [];
}
