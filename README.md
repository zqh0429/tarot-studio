# ARCANA Tarot Studio

Static bilingual tarot reading website exported from ChatGPT Sites.

## Local preview

Run `python3 -m http.server 8000` from the repository root, then visit http://localhost:8000. A web server is needed for JSON fetch requests.

## Cloudflare Pages

Connect this repository to Cloudflare Pages. The project is static and requires no build command. Set the build output directory to the repository root (`/`).

## Files

- `index.html` contains the current interface and JavaScript.
- `cards.json` and `waite.json` are local fallback snapshots.
- `data/cards.json` and `data/waite.json` are the GitHub-hosted knowledge sources used by the website.

The browser fetches the public GitHub data at runtime and falls back to the root snapshots if unavailable. Update both copies when changing the knowledge base. Readings use templates, not a connected AI API. Journal entries are stored in the browser.

The original PDF and extracted full-text chunks are not included. Do not commit credentials or user records.
