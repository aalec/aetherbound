# video_game (*Aetherbound* — 2D 5v5 Elemental RPG Prototype)

Personal workspace to brainstorm and build a 2D open-world, 5v5 turn-based elemental RPG playable on **Mac** and **iPhone** (zero-dependency HTML5 Canvas + ES Modules).

## Run Locally (Mac & iPhone)

Start a local static server from this folder:

```bash
python3 -m http.server 8000 --bind 0.0.0.0
```

- **On Mac:** Open `http://localhost:8000` in Safari or Chrome.
- **On iPhone (same Wi-Fi):** Open `http://<your-mac-local-ip>:8000` in Safari (find your Mac IP via `ipconfig getifaddr en0`). Tap **Share → Add to Home Screen** for fullscreen app mode.

## Files
- `index.html`, `styles.css`, `src/` — playable 2D prototype.
- `DESIGN.md` — core mechanics spec (elements, Option 2 freeform builds, Action XP, Tiers 1–5 Global Bonuses, towns & quests).
- `ideas.md` — game concepts and active status.
- `AGENTS.md` — repo rules for coding agents (`CLAUDE.md` and `GEMINI.md` import it).
