# Farfuria
PWA: faci poza farfuriei → recunoaște mâncarea, apreciază gramele → spune cât mai adaugi sau cât scazi.
Live: https://farfuria.almeueste777.workers.dev/

- `calcul.js` – socoteala (porțiile de la centru, necesarul personal, sfatul). Fără ecran, fără rețea.
- `ochi.js` – promptul, schema și apelul la Gemini (patru modele încercate pe rând).
- `app.js`, `index.html`, `style.css` – ecranul. `sw.js` – crește `CACHE` la fiecare publicare.

Probe:
- `npm test` – socoteala și erorile API (sub 1 s).
- `node test/ia-nutrition5k.mjs 24` – aduce în `probe/` farfurii cântărite (Nutrition5k, CC BY 4.0).
- `node test/e2e.mjs [url]` – aplicația în Edge ascuns; Gemini e înlocuit cu un răspuns pus de noi.
- `GEMINI_API_KEY=... node test/masoara.mjs [model]` – cât greșește ochiul adevărat pe 14 farfurii cântărite (sub un minut).
- Publicare: `npx wrangler deploy` din rădăcină (merge doar `public/`), după ce probele trec.
