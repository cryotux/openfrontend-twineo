import { NextFunction, Request, Response } from 'express';

/**
 * Minimal in-memory per-IP limiter (no extra dependency, no logs kept).
 * Behind a reverse proxy set TRUST_PROXY so req.ip is the real client.
 */
export function rateLimit(opts: {
    windowMs: number;
    max: number;
    skip?: (req: Request) => boolean;
}) {
    const hits = new Map<string, { n: number; reset: number }>();

    setInterval(() => {
        const now = Date.now();
        for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    }, Math.max(opts.windowMs, 10_000)).unref();

    return (req: Request, res: Response, next: NextFunction) => {
        if (opts.skip && opts.skip(req)) return next();

        const key = req.ip || 'unknown',
            now = Date.now();
        let entry = hits.get(key);
        if (!entry || entry.reset < now) {
            entry = { n: 0, reset: now + opts.windowMs };
            hits.set(key, entry);
        }
        entry.n++;

        if (entry.n > opts.max) {
            res.setHeader(
                'Retry-After',
                String(Math.ceil((entry.reset - now) / 1000))
            );
            res.status(429).json({ error: true, message: 'Rate limited' });
            return;
        }
        next();
    };
}

export const envInt = (name: string, fallback: number): number => {
    const v = Number(process.env[name]);
    return Number.isFinite(v) && v > 0 ? v : fallback;
};
