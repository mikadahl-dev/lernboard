# Lernboard

A local study canvas for working through papers and lecture notes. You paste or import text, highlight a passage and ask a question about it; the answer appears as a new card connected to the passage by an arrow. Follow-up questions on an answer create further branches, so a reading session turns into a map of everything you asked.

Answers come from the [Codex CLI](https://github.com/openai/codex), which runs locally in a read-only sandbox. A folder of reference PDFs ("base papers") is indexed with `pdftotext`, and every answer cites file name and page.

The user interface is in German.

## Features

- **Cards from text:** paste text, import Markdown or TXT files, or drop `.md` files into `eingang/` (inbox). Markdown is rendered; a changed inbox file becomes a new card so highlights on the old version survive.
- **Ask about a passage:** select text (also across formatted parts) and choose *Simpel* (short explanation), *Ausführlich* (detailed) or *Einordnen* (comparison, order of magnitude or practical example). An own question is optional.
- **Branches:** select text inside an answer to ask further; each question is linked to its source passage.
- **Combine cards:** select two or more cards and ask for a joint explanation that connects to all of them.
- **Cited sources:** for each question the server passes an overview of all base papers plus the matching PDF pages; citations give file name and physical page (counted from 1).
- **Reuse:** earlier answers are searched for matching terms and offered to the model, which can link them on the board.
- **Canvas:** drag cards by their header, pan with the right mouse button, zoom with the mouse wheel at the cursor, resize cards and sticky notes, highlight or delete passages, collapse cards.
- **Persistence:** everything (cards, highlights, positions, sizes) is saved automatically to `board.json`. Copy that file to back up the board.

## Run

Requirements: Node.js, `pdftotext` (Debian/Ubuntu package `poppler-utils`) and an installed, logged-in Codex CLI (`codex login`).

```sh
node server.mjs
# open http://127.0.0.1:4317
```

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4317` | HTTP port (the server binds to 127.0.0.1 only) |
| `PAPER_DIR` | `../basispaper` | folder with the reference PDFs |
| `CODEX_BIN` | `codex` | path to the Codex CLI |

Restart the server after changing the PDFs so they are indexed again. If an answer fails, it can be requested again from the card.

## How it works

| File | Role |
|---|---|
| `index.html` | the whole front end: canvas, cards, Markdown rendering, selection handling, arrows |
| `server.mjs` | small Node HTTP server without dependencies: serves the page, stores `board.json` atomically, reads the inbox, runs Codex per question |
| `papers.mjs` | extracts the PDFs with `pdftotext`, builds a simple keyword index and selects the pages that match a question |

Codex is started per question with `--sandbox read-only`, `--ephemeral` and without the user config; the prompt contains the highlighted passage, the question, the text along the card's branch and the selected PDF pages.

## License

MIT, see [LICENSE](LICENSE).
