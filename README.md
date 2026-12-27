# Sonoro ES 🇪🇸

Spanish pronunciation practice for A1–C1 (beginner A1–A2 aiming B1, plus B2/C1), sister site to Sonoro EN.

- 30 passages (A1/A2/B1/B2/C1, 6 each) with pre-generated Kokoro Spanish neural voice (ef_dora / em_alex), sentence highlighting, English/Chinese captions toggle
- Word tap: isolated word audio + English/Chinese translation, manual add to Words (never auto-added)
- Record whole passage or section by section; scoring via es-ES speech recognition + Spanish sound checks (ñ, ll/y, rr, j/g, c/z, silent h, b/v). No transcript = no score, nothing faked. This is recognition-based feedback, not an acoustic phoneme model like the English version.
- Scenes: 6 everyday roleplays, drag-to-look visuals, neural NPC + learner lines, record your line
- Sound drills: 10 Spanish sound sets, one word at a time
- Grammar tab: 21 topics with conjugation tables + mini-tests (ser/estar, present, irregulars, gender, gustar, preterite, imperfect, future, object pronouns, por/para, basic subjunctive, questions/negation)
- Diagnostic: A1 reading → A2 reading → vocabulary quiz → sound words; level = pronunciation 55% + vocabulary 45%
- Accounts: local profiles (username + PIN, hashed), progress per account, export/import code for other devices. Cloud login not set up yet.
- Custom passages with guarded browser Spanish TTS fallback
- Single-voice audio engine: rapid taps never overlap

## Deploy (GitHub Pages)
Repo: `speakup-spanish` (public). Upload `index.html`, `sw.js`, `README.md`, `manifest.webmanifest` to root and only 3 audio sprites `assets/audio/passages-sprite.m4a`, `assets/audio/scenes-sprite.m4a`, `assets/audio/words-sprite.m4a` + `assets/icon-192.png`, `assets/icon-512.png` preserving paths. (Individual passage/scene clips are packed into sprites; do not upload them.) Settings → Pages → Deploy from branch `main` / root.
Site: https://sichengformuse.github.io/speakup-spanish/
