// Cât greșește citirea adevărată: pozele cântărite din probe/n5k → Gemini → eroarea la grame și calorii.
// GEMINI_API_KEY=... node test/masoara.mjs [model]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { priveste, MODELE } from '../public/ochi.js';
import { totaluri } from '../public/calcul.js';
const cheie = process.env.GEMINI_API_KEY; if (!cheie) { console.error('Lipsește GEMINI_API_KEY'); process.exit(1); }
const model = process.argv[2] || MODELE[2], rez = [];
// 14 deodată: atât încape în cota de 15 pe minut a modelelor ușoare, iar proba ține sub un minut
await Promise.all(JSON.parse(readFileSync('probe/n5k/adevar.json')).slice(0, 14).map(async (d) => {
  const jpg = `probe/n5k/${d.id}.jpg`;
  if (!readdirSync('probe/n5k').includes(`${d.id}.jpg`)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', `probe/n5k/${d.id}.png`, '-q:v', '2', jpg]);
  try {
    const r = await priveste(readFileSync(jpg).toString('base64'), { cheie, modele: [model], diametru: 26 }), t = totaluri(r.alimente);
    rez.push({ id: d.id, g: d.g, gEst: t.grame, kcal: d.kcal, kcalEst: t.kcal, alimente: r.alimente, adevar: d.ing });
    console.log(d.id, Math.round(d.g), '→', Math.round(t.grame), 'g |', Math.round(d.kcal), '→', Math.round(t.kcal), 'kcal');
  } catch (e) { console.log(d.id, 'EROARE', e.message); }
}));
const med = (v) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
if (rez.length) for (const [k, e] of [['g', 'gEst'], ['kcal', 'kcalEst']]) console.log(k, 'eroare mediană', Math.round(100 * med(rez.map((r) => Math.abs(r[e] - r[k]) / r[k]))) + '%', '| părtinire', Math.round(100 * (rez.reduce((s, r) => s + r[e], 0) / rez.reduce((s, r) => s + r[k], 0) - 1)) + '%');
writeFileSync(`probe/n5k/rezultat-${model}.json`, JSON.stringify(rez, null, 1));
