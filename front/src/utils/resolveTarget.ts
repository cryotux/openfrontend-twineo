const clipRegex = /(.+)?twitch\.tv\/\w+\/clip\/[\w-]+/,
    streamRegex = /(.+)?twitch\.tv\/(.+)/,
    vodRegex = /(.+)?twitch\.tv\/videos\/(\d+)/,
    twitchDomainRegex = /(.+)?twitch\.tv/;

/**
 * Turns whatever the user typed (url, channel name, vod id, clip url)
 * into an internal route. Returns null for empty input.
 */
export default function resolveTarget(
    rawInput: string,
    quality?: string
): string | null {
    const input = rawInput.trim();
    if (input.length < 1) return null;

    const query = quality && quality.length > 1 ? `?quality=${quality}` : '';

    if (
        input.match(clipRegex) ||
        input.match(streamRegex) ||
        input.match(vodRegex)
    ) {
        return `${input.replace(twitchDomainRegex, '')}${query}`;
    }
    if (!Number.isNaN(Number(input))) return `/videos/${input}${query}`;
    return `/${input}${query}`;
}

/**
 * Like resolveTarget, but only for input that clearly points at something
 * specific (a twitch url, a clip, a vod id). Plain words return null so the
 * caller can run a channel search instead.
 */
export function resolveDirectTarget(rawInput: string): string | null {
    const input = rawInput.trim();
    if (
        input.match(clipRegex) ||
        input.match(streamRegex) ||
        input.match(vodRegex) ||
        (input.length > 0 && !Number.isNaN(Number(input)))
    )
        return resolveTarget(input);
    return null;
}
