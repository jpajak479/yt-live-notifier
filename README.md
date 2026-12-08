**Polski** · [English](README.en.md)

# YouTube Live Notifier

Pilnuje wybranych kanałów YouTube i wysyła powiadomienie na Telegram, gdy któryś zaczyna transmisję na żywo.
Panel WWW do zarządzania kanałami, historią i ustawieniami; interfejs po polsku.

![Pulpit](docs/screeny/pulpit.jpg)

*Zrzuty pokazują zmyślone kanały i transmisje.*

## Funkcje
- Dodawanie kanału przez link, `@nazwę` albo identyfikator `UC…`; włączanie i wyłączanie pilnowania, „sprawdź teraz”.
- Powiadomienie Telegram z miniaturą i przyciskiem do transmisji, **jedno na transmisję** (także po restarcie).
- Historia wykrytych transmisji ze stanem wysyłki alertu.
- Logowanie, ustawienia bota i interwału sprawdzania w panelu.

| Kanały | Historia | Telefon |
|---|---|---|
| ![Kanały](docs/screeny/kanaly.jpg) | ![Historia](docs/screeny/historia.jpg) | <img src="docs/screeny/telefon.jpg" width="220" alt="Pulpit na telefonie"> |

## Jak wykrywa transmisje
Wyszukiwanie przez YouTube Data API (`search.list`) kosztuje 100 jednostek limitu na zapytanie, więc aplikacja
działa w dwóch krokach: najpierw sprawdza stronę `/live` kanału (bez limitu), a znalezionego kandydata weryfikuje
przez `videos.list` (1 jednostka). Bez klucza API opiera się na danych ze strony, co jest mniej pewne.

```mermaid
flowchart LR
    UI[React] --> API[FastAPI]
    API --> DB[(PostgreSQL / SQLite)]
    W[worker] --> DB
    W --> YT[YouTube]
    W --> TG[Telegram Bot API]
```

## Technologie
Python, FastAPI, SQLAlchemy (async), PostgreSQL lub SQLite · React, TypeScript, Vite, Tailwind CSS · Docker Compose · pytest

## Uruchomienie z Dockerem
```bash
cp .env.example .env    # uzupełnij SECRET_KEY, ADMIN_PASSWORD i POSTGRES_PASSWORD
docker compose up -d --build
```
Panel nasłuchuje na `127.0.0.1:8088`. `docker-compose.yml` zakłada serwer proxy pod ścieżką `/youtube/`.
Plik `Caddyfile` to przykład dla własnej domeny. `SECRET_KEY` wygenerujesz przez `openssl rand -hex 32`.

Token bota daje [@BotFather](https://t.me/BotFather); token i Chat ID wpisuje się w zakładce „Ustawienia”.

## Uruchomienie bez Dockera (SQLite)
```bash
cd frontend && npm ci && npm run build && cp -r dist ../backend/static && cd ../backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
export ROOT_PATH= ADMIN_PASSWORD='ustaw-wlasne-haslo'
.venv/bin/uvicorn app.main:app --port 8000     # panel: http://localhost:8000
.venv/bin/python -m app.worker                 # w drugim terminalu, z tymi samymi zmiennymi
```

## Testy
```bash
cd backend && .venv/bin/python -m pytest    # API, wykrywanie, powiadomienia, serwowanie plików
cd frontend && npm test                      # czasy i odmiana, statusy, pulpit
```

## Ograniczenia
- Jedno konto administratora; powiadomienia tylko na Telegram.
- Wykrywanie bez klucza API zależy od budowy stron YouTube i może przestać działać po ich zmianie.

## Autor
Jan Pająk
