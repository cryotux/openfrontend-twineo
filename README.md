# Twineo

A privacy-friendly alternative front-end for Twitch, inspired by
[Invidious](https://github.com/iv-org/invidious) and
[Nitter](https://github.com/zedeus/nitter).

This is a fork of [CloudyyUw/twineo](https://codeberg.org/CloudyyUw/twineo)
with a redesigned interface, a custom player and public-hosting hardening.
Licensed under the **AGPL-3.0**, see [LICENSE](LICENSE).

-   **No trackers.** Your browser only talks to your Twineo server. Video, images and chat go through it, so Twitch never sees your IP.
-   **No account, no cookies, nothing stored on the server.** Followed channels and settings live in your browser's `localStorage`.
-   **Lightweight.** No Twitch scripts, no autoplaying previews.

## Screenshots

_Demo data: a generated test stream and placeholder channels._

![Home](docs/screenshots/home.png)
![Player](docs/screenshots/player.png)
![Settings](docs/screenshots/settings.png)

## Features

-   Most-watched streams on Home with category filter, browse categories, one search for channels and categories
-   Custom player: seek bar, quality menu, volume, theater mode, fullscreen with chat overlay, picture-in-picture
-   Live: rewind up to ~2 minutes, jump to live, **audio-only** mode
-   VODs and clips with chat replay, remembered position and volume
-   Keyboard shortcuts (Space, M, F, T, C, P, A, arrows, J/L, G), listed in Settings
-   Nord dark and light themes, accent colors, darker backgrounds, compact cards
-   Every player feature can be switched off in Settings
-   Hardened for public hosting: allow-listed proxy (no open proxy / SSRF), rate limits, chat input validation, no access logs in the example setup

## Quick start

With Docker (automatic HTTPS through Caddy):

```sh
DOMAIN=twineo.example.com SOURCE_URL=https://github.com/YOU/twineo \
  docker compose up -d --build
```

Without Docker (Node 20+):

```sh
npm ci
npm ci --prefix front
npm run build:front   # front-end
npm run build:setup-node && npm run build:css
node build/src/index.js   # http://localhost:3000
```

Everything about running it for other people (environment variables,
bandwidth, Twitch blocking datacenter IPs, privacy and legal notes) is in
[DEPLOY.md](DEPLOY.md).

> **AGPL note:** if you run a modified public instance, users must be able to
> get your source. Set `SOURCE_URL` (Docker) or `VITE_SOURCE_URL` (front-end
> build) to your repository; it is the target of the "Source" link in the header.

## Development

```sh
npm ci && npm ci --prefix front
npm run start:dev          # server on :3000 (rebuilds with tsc)
cd front && npm run dev    # Vite dev server for the UI
npm test                   # server build + unit tests
npm run dev:check          # eslint + prettier
```

Layout: `src/` Express + TypeScript server, `front/` SolidJS + Tailwind + daisyUI
UI, `deploy/` Caddy and OpenRC examples, `docs/` notes on Twitch's API.

Twitch's GraphQL queries change without notice. If a page stops loading, the
server prints a one-line reason (for example `[directory] ...` or `[vods] ...`);
that is where to start.

## Disclaimer

All content is hosted by Twitch, so complaints (DMCA, content removal) must go
to them. Twineo is not affiliated with Twitch. Operating a public instance
means proxying a lot of video: check Twitch's terms and your local law first.
