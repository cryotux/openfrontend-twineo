export interface Vod {
    id: string;
    previewThumbnailURL: string;
    game: string;
    publishedAt: string;
    title: string;
    viewCount: number;
    lengthSeconds: number;
}

/**
 * Turns a Twitch GraphQL response into a VOD list.
 *
 * Twitch answers HTTP 200 even when a query is refused, e.g.
 * `{"errors":[{"message":"PersistedQueryNotFound"}]}` (the stored query hash
 * got rotated) or `{"error":"Unauthorized"}`. In those cases there is no
 * `data` at all, which used to crash the server with
 * "Cannot read properties of undefined (reading 'user')".
 *
 * Returns the list, or `null` when the response has no usable `user`
 * (unknown channel or refused query). Never throws.
 */
export function parseVodResponse(body: unknown): Vod[] | null {
    const user = (body as any)?.data?.user;
    if (user == null || typeof user !== 'object') return null;

    const edges = user.videos?.edges;
    if (!Array.isArray(edges)) return null;

    const out: Vod[] = [];
    for (const edge of edges) {
        const node = edge?.node;
        if (!node || node.id == null) continue; // skip broken entries
        out.push({
            id: String(node.id),
            previewThumbnailURL: node.previewThumbnailURL ?? '',
            game: node.game?.name ?? '',
            publishedAt: node.publishedAt ?? '',
            title: node.title ?? '',
            viewCount: Number(node.viewCount) || 0,
            lengthSeconds: Number(node.lengthSeconds) || 0,
        });
    }
    return out;
}

/** short human-readable reason why a GraphQL response was refused */
export function describeGqlFailure(status: number, body: unknown): string {
    if (status !== 200) return `HTTP ${status}`;
    const b = body as any;
    if (Array.isArray(b?.errors) && b.errors.length)
        return b.errors
            .map((e: any) => String(e?.message ?? 'unknown error'))
            .join('; ');
    if (b?.error)
        return String(b.message ? `${b.error}: ${b.message}` : b.error);
    if (b?.data?.user === null) return 'user not found';
    if (b?.data === undefined) return 'response has no "data" field';
    return 'unexpected response shape';
}
