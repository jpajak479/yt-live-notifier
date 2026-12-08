[Polski](README.md) · **English**

# YouTube Live Notifier

Watches selected YouTube channels and sends a Telegram notification when one of them goes live. A web panel manages
channels, history and settings; the interface is in Polish.

![Dashboard](docs/screeny/pulpit.jpg)

*Screenshots show made-up channels and streams.*

## Features
- Add a channel by link, `@handle` or `UC…` ID; pause and resume watching, "check now".
- Telegram notification with a thumbnail and a button to the stream, **one per stream** (also after restarts).
- History of detected streams with the delivery status of each alert.
- Login, bot settings and check interval in the panel.

| Channels | History | Phone |
|---|---|---|
| ![Channels](docs/screeny/kanaly.jpg) | ![History](docs/screeny/historia.jpg) | <img src="docs/screeny/telefon.jpg" width="220" alt="Dashboard on a phone"> |

## How streams are detected
Searching with the YouTube Data API (`search.list`) costs 100 quota units per call, so the app works in two steps: it
first checks the channel's `/live` page (no quota), then verifies a candidate with `videos.list` (1 unit). Without an
API key it relies on the page data, which is less reliable.

```mermaid
flowchart LR
    UI[React] --> API[FastAPI]
    API --> DB[(PostgreSQL / SQLite)]
    W[worker] --> DB
    W --> YT[YouTube]
    W --> TG[Telegram Bot API]
```

## Tech stack
Python, FastAPI, SQLAlchemy (async), PostgreSQL or SQLite · React, TypeScript, Vite, Tailwind CSS · Docker Compose · pytest

## Running with Docker
```bash
cp .env.example .env    # fill in SECRET_KEY, ADMIN_PASSWORD and POSTGRES_PASSWORD
docker compose up -d --build
```
The panel listens on `127.0.0.1:8088`. `docker-compose.yml` assumes a reverse proxy under the `/youtube/` path.
`Caddyfile` is an example for your own domain. Generate `SECRET_KEY` with `openssl rand -hex 32`.

Get a bot token from [@BotFather](https://t.me/BotFather); enter the token and Chat ID in the settings tab.

## Running without Docker (SQLite)
```bash
cd frontend && npm ci && npm run build && cp -r dist ../backend/static && cd ../backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
export ROOT_PATH= ADMIN_PASSWORD='choose-your-own'
.venv/bin/uvicorn app.main:app --port 8000     # panel: http://localhost:8000
.venv/bin/python -m app.worker                 # in a second terminal, same variables
```

## Tests
```bash
cd backend && .venv/bin/python -m pytest    # API, detection, notifications, file serving
cd frontend && npm test                      # times and Polish plurals, statuses, dashboard
```

## Limitations
- A single administrator account; Telegram notifications only.
- Detection without an API key depends on the structure of YouTube pages and may break when they change.

## Author
Jan Pająk
