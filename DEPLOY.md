# Running Twineo for other people

## Quick start (Docker + automatic HTTPS)

```
DOMAIN=twineo.example.com docker compose up -d --build
```

Point the domain's DNS at the server first. Ports 80 and 443 must be open.
The image is built from `package-lock.json`, so it installs the same dependency
versions every time.

Without Docker: `npm ci`, `cd front && npm ci && npm run build && cd ..`,
`npm run build:setup-node`, then `node build/src/index.js` (see `deploy/twineo.openrc`
for an OpenRC service).

## Settings (environment variables)

| Variable                | Default        | Meaning                                                              |
| ----------------------- | -------------- | -------------------------------------------------------------------- |
| `PORT`                  | 3000           | Port to listen on                                                    |
| `TRUST_PROXY`           | off            | Set to `1` behind one reverse proxy so limits use the real client IP |
| `RATE_API_PER_MIN`      | 180            | Per-IP limit for API calls (search, directory, channel info)         |
| `RATE_PROXY_PER_MIN`    | 1500           | Per-IP limit for video/image proxy requests                          |
| `MAX_WS_PER_IP`         | 6              | Chat connections per IP                                              |
| `MAX_CHAT_CHANNELS`     | 300            | Channels the server will keep joined at once                         |
| `WS_ALLOWED_ORIGINS`    | same host only | Extra allowed chat origins, comma separated                          |
| `CORS_ORIGIN`           | none           | Set only if another website must call your API                       |
| `HTTPS_PROXY`           | none           | Send the server's Twitch requests through a proxy                    |
| `CLIENTID`, `USERAGENT` | built in       | Override the values sent to Twitch                                   |

## What to know before opening it up

-   **Bandwidth.** All video passes through your server. A 1080p60 source stream is
    roughly 6-8 Mbit/s per viewer, so 100 simultaneous viewers is on the order of
    700 Mbit/s. Use a plan with generous or unmetered traffic, and consider telling
    people to pick 720p or lower.
-   **Twitch may block server IPs.** Twitch tends to throttle or block datacenter
    address ranges. If the directory, search or streams fail only on the server,
    that is the likely cause. Options: a different provider, a residential
    connection, or `HTTPS_PROXY` to route Twitch requests through another address.
-   **Don't put it behind Cloudflare's proxy.** Their terms restrict serving large
    amounts of video through the free proxy. Point DNS straight at the server.
-   **Privacy.** Twineo keeps no logs. The Caddy config here discards access logs
    too. Keep it that way if you promise users privacy.
-   **Twitch's terms and content owners.** Instances like this can get takedown
    notices or blocks from Twitch. Plan for that, and put contact details and a
    disclaimer on the page if you run it publicly.
-   **Abuse limits are per IP and in memory.** They reset when the server restarts.
    For heavier traffic, add limits at the reverse proxy as well.

## Updating

```
git pull   # or unzip the new version
docker compose up -d --build
```

Twitch changes things now and then. If streams or the directory stop working,
the code that talks to Twitch is in `src/utils/` (`fetch*.ts`).
