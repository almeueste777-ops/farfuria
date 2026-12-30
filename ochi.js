// „Ochiul”: poza farfuriei → alimente cu grame, prin Gemini (nivelul gratuit), direct din telefon.
import { CATEGORII, curata } from './calcul.js';

// Întâi modelele mai atente (20 de poze pe zi fiecare), apoi cele ușoare (500 pe zi). Cotele: contul ei, 4.11.2026.
export const MODELE = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

export function prompt({ diametru = 26, corectura = '' } = {}) {
  return `Ești un bucătar-nutriționist cu ochi foarte bun la porții, obișnuit cu mâncarea românească. Primești poza unei farfurii.
Spune ce fel de mâncare este și câte grame are FIECARE aliment, așa cum se vede acum pe farfurie (gătit, partea care se mănâncă, fără oase).

Cum estimezi gramele, în ordinea asta:
1. Scara: farfuria întinsă are diametrul de ${diametru} cm. Dacă e un castron sau altă farfurie, judecă după tacâmuri (lingura 20 cm, furculița 19 cm), pahar, mână.
2. Pentru fiecare aliment: suprafața în cm² × înălțimea medie în cm = volumul în ml. Ține cont de unghiul pozei și de ce e ascuns sub alte alimente.
3. Volumul × densitatea: piure 1,0; mămăligă 1,0; orez sau paste fierte 0,75; carne gătită 1,0; salată crudă 0,3; legume gătite 0,65; ciorbă 1,0; pâine 0,3.
4. Verifică dacă rezultatul e firesc. Nu rotunji spre o „porție standard”: spune ce SE VEDE, chiar dacă e foarte puțin sau foarte mult.

Reguli:
- Alimentele care stau separat (piure, friptură, salată) sunt rânduri separate. Un fel amestecat (mâncărică, musaca, paste cu sos, ciorbă) este UN singur rând.
- Sarmalele cu mămăligă: două rânduri.
- "categorie" este una dintre: ${Object.entries(CATEGORII).map(([k, v]) => `${k} (${v.nume})`).join('; ')}.
- "min" și "max": între ce valori ești aproape sigur că se află gramajul adevărat. Fii cinstit, nu strânge intervalul.
- Valorile nutritive sunt la 100 g de aliment gătit, cu grăsimea folosită la gătit.
- Denumirile sunt în română, simple, cu diacritice.
- Dacă în poză nu e mâncare: "e_mancare": false și lista goală.
- "observatii": o propoziție scurtă numai dacă ceva împiedică estimarea (poză neclară, mâncare ascunsă, farfuria tăiată din poză); altfel "".
${corectura ? `\nCel care a făcut poza spune despre mâncare: ${JSON.stringify(corectura.slice(0, 200))}. Ia denumirea de acolo ca adevărată și estimează din nou.` : ''}`;
}

const N = { type: 'NUMBER' }, S = { type: 'STRING' };
const SCHEMA = {
  type: 'OBJECT', required: ['e_mancare', 'fel', 'alimente', 'observatii'],
  properties: {
    e_mancare: { type: 'BOOLEAN' }, fel: S, observatii: S,
    alimente: { type: 'ARRAY', items: { type: 'OBJECT',
      required: ['nume', 'categorie', 'grame', 'min', 'max', 'kcal100', 'proteine100', 'glucide100', 'lipide100'],
      properties: { nume: S, categorie: { type: 'STRING', enum: Object.keys(CATEGORII) }, grame: N, min: N, max: N, kcal100: N, proteine100: N, glucide100: N, lipide100: N } } },
  },
};

export class EroareOchi extends Error { constructor(cod, mesaj) { super(mesaj); this.cod = cod; } }

async function cere(model, base64, cfg) {
  let r;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(cfg.ms),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.cheie },
      body: JSON.stringify({
        contents: [{ parts: [{ inlineData: { mimeType: 'image/jpeg', data: base64 } }, { text: prompt(cfg) }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0 },
      }),
    });
  } catch (e) {
    if (e.name === 'TimeoutError') throw new EroareOchi('urmatorul', 'Google răspunde prea greu acum. Mai încearcă o dată.');
    throw new EroareOchi('retea', 'Nu am ajuns la internet. Verifică semnalul și apasă „Încearcă din nou”.');
  }
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    if (r.status === 401 || r.status === 403 || /API_KEY_INVALID|API key not valid/i.test(t)) throw new EroareOchi('cheie', 'Google nu primește cheia. Deschide Setări și lipește-o din nou, întreagă.');
    if (r.status === 429) throw new EroareOchi('urmatorul', 'S-au terminat pozele gratuite pentru moment. Mai încearcă peste un minut; cota pe zi se reface la ora 10 dimineața.');
    if (r.status === 404 || r.status >= 500) throw new EroareOchi('urmatorul', 'Google e aglomerat acum. Mai încearcă peste un minut.');
    throw new EroareOchi('alta', `Google a răspuns cu eroarea ${r.status}. ${t.slice(0, 160)}`);
  }
  const j = await r.json().catch(() => null), c = j?.candidates?.[0];
  const text = (c?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
  try { return curata(JSON.parse(text)); } catch { throw new EroareOchi('urmatorul', 'Nu am primit un răspuns întreg pentru poza asta. Mai încearcă o dată.'); }
}

/** Încearcă modelele pe rând; se oprește la primul care răspunde. */
export async function priveste(base64, cfg) {
  if (!cfg.cheie) throw new EroareOchi('cheie', 'Lipsește cheia Google. Se pune o singură dată, în Setări.');
  let ultima; const sfarsit = Date.now() + 75000; // cu totul, nu pe fiecare model
  for (const model of cfg.modele || MODELE) {
    try { return { ...(await cere(model, base64, { ...cfg, ms: Math.min(40000, sfarsit - Date.now()) })), model }; }
    catch (e) { ultima = e; if (e.cod !== 'urmatorul' || sfarsit - Date.now() < 5000) throw e; }
  }
  throw ultima;
}
