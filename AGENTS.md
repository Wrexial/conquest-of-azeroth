# AGENTS.md

Working notes for AI coding agents on **Conquest of Azeroth** — a tactical boss-battler in the spirit of Pokémon Conquest, starring World of Warcraft raid bosses. Zero-dependency static JS app with Node's built-in test runner.

## Commands

```bash
npm test          # node --test tests/engine.test.mjs (engine + data integrity, 129 tests)
npm start         # local static server (server.mjs)
npm run balance   # AI-vs-AI balance report
npm run deploy    # netlify deploy --prod
node scripts/smoke.mjs   # headless-browser end-to-end playthrough
```

`README.md` documents features, save data and the fan-project disclaimer. `docs/PLAN.md` is the authoritative design doc and roadmap.

## Conventions

- Zero runtime dependencies; plain ES modules in `src/`, tests in `tests/`.
- Keep engine logic deterministic and testable; data-integrity tests cover bosses, moves, realms, skills, statuses, items and progression.
- Saves live in `localStorage` under `conquest-of-azeroth.save.v1`; imports must stay sanitised.
- Fan-project disclaimer must stay in README, UI and docs; all art/audio is original.
- Never commit `.netlify/`, `.smoke/`, secrets or other ignored files.

## Auto-commit & push to GitHub

- After completing any task or change in this repo, automatically commit your work and push it to GitHub (`origin`, current branch, normally `main`).
- Before committing, run the relevant tests/build/lint checks (see above) and make sure they pass.
- Stage only the files you changed. Never commit ignored/generated output, `.env*` or secrets.
- Use a clear, concise commit message describing the change.
- If the push fails (credentials, network, rejected branch), leave the commit in place and report the failure so the user can resolve it.
