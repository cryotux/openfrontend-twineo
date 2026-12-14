import { Router, Request, Response } from 'express';
import {
    fetchCategory,
    fetchTopCategories,
    fetchTopStreams,
    searchCategories,
    searchChannels,
} from '../../utils/fetchDirectory';

// tiny in-memory cache so a busy page doesn't hammer Twitch
const cache = new Map<string, { at: number; data: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.data as T;
    const data = await load();
    cache.set(key, { at: Date.now(), data });
    if (cache.size > 200) cache.delete(cache.keys().next().value as string);
    return data;
}

export default {
    append(app: Router) {
        app.get('/top', async (req: Request, res: Response) => {
            const game = String(req.query.game || '')
                .trim()
                .slice(0, 100);
            try {
                res.json({
                    error: null,
                    data: await cached(
                        `top:${game.toLowerCase()}`,
                        60_000,
                        () => fetchTopStreams(30, game || undefined)
                    ),
                });
            } catch (e) {
                res.status(502).json({ error: String(e), data: null });
            }
        });

        app.get('/categories', async (_: Request, res: Response) => {
            try {
                res.json({
                    error: null,
                    data: await cached('cats', 300_000, () =>
                        fetchTopCategories(48)
                    ),
                });
            } catch (e) {
                res.status(502).json({ error: String(e), data: null });
            }
        });

        app.get('/category', async (req: Request, res: Response) => {
            const name = String(req.query.name || '')
                .trim()
                .slice(0, 100);
            if (name.length < 1)
                return res.status(400).json({ error: 'name required' });
            try {
                res.json({
                    error: null,
                    data: await cached(`c:${name.toLowerCase()}`, 60_000, () =>
                        fetchCategory(name, 40)
                    ),
                });
            } catch (e) {
                res.status(502).json({ error: String(e), data: null });
            }
        });

        app.get('/search', async (req: Request, res: Response) => {
            const term = String(req.query.term || '')
                .trim()
                .slice(0, 100);
            if (term.length < 1)
                return res.json({
                    error: null,
                    data: { channels: [], categories: [], degraded: false },
                });
            try {
                res.json({
                    error: null,
                    data: await cached(
                        `s:${term.toLowerCase()}`,
                        30_000,
                        async () => {
                            // categories are a bonus: they never fail the search
                            const [found, categories] = await Promise.all([
                                searchChannels(term),
                                searchCategories(term).catch(() => []),
                            ]);
                            return {
                                channels: found.channels,
                                categories,
                                degraded: found.degraded,
                            };
                        }
                    ),
                });
            } catch (e) {
                res.status(502).json({ error: String(e), data: null });
            }
        });
    },
};
