import axios, { AxiosResponse } from 'axios';
import { isIP } from 'net';

/**
 * The proxy endpoints must only ever talk to Twitch's own hosts.
 * Without this an instance on the open web can be used to reach internal
 * services (SSRF) or as a free general-purpose proxy.
 */
const ALLOWED_SUFFIXES = [
    'twitch.tv',
    'ttvnw.net',
    'jtvnw.net',
    'twitchcdn.net',
    'twitchsvc.net',
    'live-video.net',
];

// VOD segments and some thumbnails are served from CloudFront distributions.
const CLOUDFRONT_EXT = /\.(ts|m3u8|mp4|aac|jpe?g|png|webp|gif|vtt)$/i;

export function parseAllowedUrl(raw: string): URL | null {
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        return null;
    }

    if (url.protocol !== 'https:') return null;
    if (url.port && url.port !== '443') return null;
    if (url.username || url.password) return null;

    const host = url.hostname.toLowerCase();
    if (!host || host === 'localhost' || isIP(host) !== 0) return null;

    const suffixOk = ALLOWED_SUFFIXES.some(
        (s) => host === s || host.endsWith(`.${s}`)
    );
    if (suffixOk) return url;

    if (host.endsWith('.cloudfront.net') && CLOUDFRONT_EXT.test(url.pathname))
        return url;

    return null;
}

export class BlockedUrlError extends Error {
    constructor() {
        super('URL not allowed');
    }
}

/** GET a stream from an allow-listed host (redirects are re-checked). */
export async function safeGetStream(
    raw: string,
    headers: Record<string, string>
): Promise<AxiosResponse> {
    const url = parseAllowedUrl(raw);
    if (!url) throw new BlockedUrlError();

    return axios.get(url.toString(), {
        responseType: 'stream',
        headers,
        timeout: 15000,
        maxRedirects: 3,
        beforeRedirect: (options: any) => {
            const next = parseAllowedUrl(
                `${options.protocol}//${options.hostname}${options.path}`
            );
            if (!next) throw new BlockedUrlError();
        },
        validateStatus: () => true,
    });
}
