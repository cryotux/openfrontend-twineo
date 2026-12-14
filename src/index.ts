import ExpressServer from 'express';
import router from './router';
import eta from 'eta';
import { IncomingMessage } from 'http';
import { wsServer } from './routes/proxy/chat';

const app = ExpressServer(),
    port = Number(process.env.PORT) || 3000;

// Behind a reverse proxy (Caddy, nginx...) set TRUST_PROXY=1 so rate limits
// and connection caps see the real client address instead of the proxy's.
const trust = process.env.TRUST_PROXY;
if (trust) {
    app.set(
        'trust proxy',
        trust === 'true' ? true : /^\d+$/.test(trust) ? Number(trust) : trust
    );
}

app.disable('x-powered-by');

app.engine('eta', eta.renderFile);
eta.configure({
    views: process.cwd() + '/templates',
    cache: true,
    autoEscape: true,
});
app.set('view engine', 'eta');
app.set('view cache', true);
app.set('views', process.cwd() + '/templates');

// Cross-origin access is off unless you opt in (CORS_ORIGIN=https://example.com
// or *). Leaving it open would let any website use your instance's bandwidth.
const corsOrigin = process.env.CORS_ORIGIN;
app.use((_, res, next) => {
    res.header('X-Content-Type-Options', 'nosniff');
    res.header('Referrer-Policy', 'no-referrer');
    if (corsOrigin) {
        res.header('Access-Control-Allow-Origin', corsOrigin);
        res.header('Access-Control-Allow-Headers', '*');
    }
    next();
});
app.use(ExpressServer.static(process.cwd() + '/public'));
app.use(router);

const server = app.listen(port, () => {
    console.log(`Server started at port ${port}`);
});

// --- chat websocket: origin check + per-client connection cap ---
const maxSocketsPerIp = Number(process.env.MAX_WS_PER_IP) || 6,
    socketsPerIp = new Map<string, number>(),
    allowedOrigins = (process.env.WS_ALLOWED_ORIGINS || '')
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);

function clientIp(req: IncomingMessage): string {
    if (trust) {
        const fwd = String(req.headers['x-forwarded-for'] || '')
            .split(',')[0]
            .trim();
        if (fwd) return fwd;
    }
    return req.socket.remoteAddress || 'unknown';
}

function originAllowed(req: IncomingMessage): boolean {
    const origin = req.headers.origin;
    if (!origin) return true; // non-browser client
    if (allowedOrigins.includes(origin)) return true;
    try {
        return new URL(origin).host === req.headers.host;
    } catch {
        return false;
    }
}

server.on('upgrade', (request, socket, head) => {
    const ip = clientIp(request);

    if (
        !originAllowed(request) ||
        (socketsPerIp.get(ip) || 0) >= maxSocketsPerIp
    ) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
    }

    wsServer.handleUpgrade(request, socket, head, (client) => {
        socketsPerIp.set(ip, (socketsPerIp.get(ip) || 0) + 1);
        client.on('close', () => {
            const left = (socketsPerIp.get(ip) || 1) - 1;
            if (left <= 0) socketsPerIp.delete(ip);
            else socketsPerIp.set(ip, left);
        });
        wsServer.emit('connection', client, request);
    });
});
