import { BlockedUrlError, safeGetStream } from '../../utils/allowedHosts';
import { Router, Request, Response } from 'express';

export default {
    append(app: Router, userAgent: string, clientId: string) {
        app.get('/proxy', async (req: Request, res: Response) => {
            try {
                const { url } = req.query;

                if (!url) {
                    res.status(400).send('No url provided.');
                    return;
                }

                const decodedUrl = Buffer.from(String(url), 'base64').toString(
                        'utf8'
                    ),
                    urlReq = await safeGetStream(decodedUrl, {
                        'User-Agent': userAgent,
                        Referer: 'https://www.twitch.tv',
                        Origin: 'https://www.twitch.tv',
                        'Client-ID': clientId,
                    });

                if (urlReq.status !== 200) {
                    res.setHeader(
                        'Content-Type',
                        String(
                            urlReq.headers['content-type'] ||
                                urlReq.headers['Content-Type']
                        )
                    );
                    res.status(urlReq.status).send('Error fetching resource');
                    return;
                }
                if (
                    urlReq.headers['Cache-Control'] !== undefined ||
                    urlReq.headers['cache-control'] !== undefined
                ) {
                    res.setHeader(
                        'Cache-Control',
                        String(
                            urlReq.headers['Cache-Control'] ||
                                urlReq.headers['cache-control']
                        )
                    );
                }
                res.setHeader(
                    'Content-Type',
                    String(
                        urlReq.headers['content-type'] ||
                            urlReq.headers['Content-Type']
                    )
                );
                res.status(urlReq.status);
                urlReq.data.pipe(res);
            } catch (err) {
                if (err instanceof BlockedUrlError) {
                    res.status(403).json({ error: true });
                    return;
                }
                res.status(500).json({
                    error: true,
                });
            }
        });
    },
};
