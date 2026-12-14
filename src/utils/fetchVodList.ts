import axios from 'axios';
import { Vod, describeGqlFailure, parseVodResponse } from './parseVods';

const clientId = process.env.CLIENTID || 'kimne78kx3ncx6brgo4mv6wki5h1ko',
    userAgent =
        process.env.USERAGENT ||
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36';

type Post = (
    url: string,
    body: unknown,
    config: object
) => Promise<{ status: number; data: unknown }>;

const headers = {
    'User-Agent': userAgent,
    Referer: 'https://www.twitch.tv/',
    Origin: 'https://www.twitch.tv/',
    'Client-ID': clientId,
};

// Used when Twitch no longer knows the stored (persisted) query hash.
const PLAIN_QUERY = `query($login: String!, $limit: Int!, $type: BroadcastType) {
  user(login: $login) {
    videos(first: $limit, type: $type, sort: TIME) {
      edges { node {
        id previewThumbnailURL(width: 640, height: 360) publishedAt title
        viewCount lengthSeconds game { name }
      } }
    }
  }
}`;

/** `post` can be replaced in tests */
export async function fetchVods(
    username: string,
    limit: number,
    filter: string,
    post: Post = axios.post as unknown as Post
): Promise<{ valid: boolean; data?: Vod[] }> {
    const type = filter == 'ALL' ? null : filter,
        attempts: { name: string; body: unknown }[] = [
            {
                name: 'persisted',
                body: {
                    operationName: 'FilterableVideoTower_Videos',
                    variables: {
                        limit,
                        channelOwnerLogin: username,
                        broadcastType: type,
                        videoSort: 'TIME',
                    },
                    extensions: {
                        persistedQuery: {
                            version: 1,
                            sha256Hash:
                                'a937f1d22e269e39a03b509f65a7490f9fc247d7f83d6ac1421523e3b68042cb',
                        },
                    },
                },
            },
            {
                name: 'plain',
                body: {
                    query: PLAIN_QUERY,
                    variables: { login: username, limit, type },
                },
            },
        ];

    for (const attempt of attempts) {
        try {
            const res = await post('https://gql.twitch.tv/gql', attempt.body, {
                headers,
                validateStatus: () => true,
            });
            const vods = res.status === 200 ? parseVodResponse(res.data) : null;
            if (vods) return { valid: true, data: vods };

            const why = describeGqlFailure(res.status, res.data);
            // "user not found" is a real answer: no point asking again
            if (why === 'user not found') return { valid: false };
            console.warn(`[vods] ${attempt.name} query failed: ${why}`);
        } catch (err) {
            console.warn(
                `[vods] ${attempt.name} query error:`,
                (err as Error).message
            );
        }
    }
    return { valid: false };
}
