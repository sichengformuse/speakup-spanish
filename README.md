# Sonoro ES 🇪🇸

Spanish pronunciation practice for A1–C1 (beginner A1–A2 aiming B1, plus B2/C1), sister site to Sonoro EN.

- 30 passages (A1/A2/B1/B2/C1, 6 each) with pre-generated Kokoro Spanish neural voice (ef_dora / em_alex), sentence highlighting, English/Chinese captions toggle
- Word tap: isolated word audio + English/Chinese translation, manual add to Words (never auto-added)
- Record whole passage or section by section; phoneme-level scoring with Spanish G2P (ñ, ll/y, rr, j/g, c/z, silent h, b/v) and honest recognition fallback. No measurement = no invented score.
- Scenes: 15 AI roleplays incl. business/C1, free speech (no fixed lines), guardrails, Help-me-out in simple English/Chinese, neural NPC voice, phoneme report per sentence
- Sound drills: 10 Spanish sound sets, one word at a time
- Grammar tab: 21 topics with conjugation tables + mini-tests (ser/estar, present, irregulars, gender, gustar, preterite, imperfect, future, object pronouns, por/para, basic subjunctive, questions/negation)
- Diagnostic: A1 reading → A2 reading → vocabulary quiz → sound words; level = pronunciation 55% + vocabulary 45%
- Accounts: one Profile page for username/password or Google sign-in with optional Firebase cloud sync; local data remains available offline.
- Custom passages with guarded browser Spanish TTS fallback
- Single-voice audio engine: rapid taps never overlap

## Deploy (GitHub Pages)
Repo: `speakup-spanish` (public). Upload `index.html`, `sw.js`, `README.md`, `manifest.webmanifest`, `firebase-config.js` to root, `assets/phoneme/engine-es.js`, and audio sprites `assets/audio/passages-sprite.m4a`, `assets/audio/scenes-sprite.m4a`, `assets/audio/words-sprite.m4a` + `assets/icon-192.png`, `assets/icon-512.png` preserving paths. (Individual passage/scene clips are packed into sprites; do not upload them.) Settings → Pages → Deploy from branch `main` / root.

## Beta readiness

- First visit guide plus persistent Beta / Guía / Privacidad / Términos links.
- Privacy/terms cover local storage, microphone/browser recognition, optional Firebase sync, model downloads, children, beta limits, account safety and deletion controls.
- Performance hints match EN: preconnect, lazy/async images, off-screen card containment, lazy heavy models.
- Before paid/public launch: add support contact, operator/jurisdiction, child-consent and refund review, and legal review.

## Credits
- Pronunciation grading: Pronunciada (Apache-2.0), ZIPA model CC BY 4.0; see assets/pronunciada/NOTICE.
- Dynamic Spanish voice: Canora Spanish fp32, voice lucia (EmpirioLabs, Apache-2.0, https://huggingface.co/empiriolabsai/canora-spanish), ~311MB first download then cached, via kokoro-js/onnxruntime-web (MIT); Piper es_ES-sharvard (female speaker), CC BY 3.0, fallback if Canora fails to load.

## Free public beta launch (sonoro-free-launch-v1)

- Email reminders: Worker + KV + Brevo free tier (300/day), double opt-in,
  unsubscribe link in every email, test only to confirmed addresses.
  Owner setup before it can send: create Brevo account, verify a sender
  (single sender works without a domain; authenticated domain is better),
  set Worker secret `BREVO_API_KEY` and var `EMAIL_FROM`, redeploy Worker.
  Until then the app honestly reports email is not set up yet.
- Abuse/cost guards: Worker per-IP rate limits (AI 60/10min, voice 30/10min,
  email sign-up 5/hour, test 3/hour) and daily caps (AI 2000, voice 500,
  email 250; env-tunable). Best-effort, not a WAF.
- Privacy/Terms updated for cloud AI/voice, email reminders and quotas.
  Support email + operator legal name/jurisdiction are honest placeholders
  to fill before any paid launch; no payments in the free beta.
