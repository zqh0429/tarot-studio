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

## Personal chart and tarot readings

The profile and optional reading use local calculations. Birth details remain in this browser. A saved reading keeps the bilingual text generated at reveal. Copying a reading or GPT prompt includes the question and any chart interpretation, so review it before sharing. Previous journal entries retain their original sections.

- Stephen Arroyo, *Chart Interpretation Handbook*, chapters 5, 7 and 8 (scan pages 28–29, 65–66, 71–72). ARCANA combines a planetary theme, sign style, house context and the closest supported natal aspect involving that planet. The five aspect prompts and the choice to show one are editorial.
- Corrine Kenner, *Tarot and Astrology*, Overview (scan pages 11–13). The Sun card and the major associated with the natal Sun sign are fixed reference cards. ARCANA extends this comparison to a relevant topic planet using local keywords. The extension and twelve reflection questions are original prompts. No extra cards are drawn. Modern outer-planet associations for the Fool, Hanged Man and Judgement are shown separately from Book T.
- The page references identify the specific scans reviewed. Only the available overview was used from Kenner. No source PDFs or OCR text are distributed.

Unknown birth times omit houses, angles, natal aspects and transits. A sign-changing Sun also suppresses the solar pair. These readings are symbolic prompts for reflection.
