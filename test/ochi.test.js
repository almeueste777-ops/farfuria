import test from 'node:test';
import assert from 'node:assert/strict';
import { MODELE, priveste, prompt } from '../public/ochi.js';
const bun = { candidates: [{ content: { parts: [{ text: JSON.stringify({ e_mancare: true, fel: 'Piure', observatii: '', alimente: [{ nume: 'piure', categorie: 'cartofi', grame: 200, min: 150, max: 250, kcal100: 100, proteine100: 2, glucide100: 15, lipide100: 3.5 }] }) }] } }] };
const cu = (raspunsuri) => { const cerute = []; globalThis.fetch = async (u) => { cerute.push(u); const r = raspunsuri.shift(); if (r instanceof Error) throw r; return new Response(JSON.stringify(r.b ?? {}), { status: r.s }); }; return cerute; };

test('răspuns bun din prima', async () => { const c = cu([{ s: 200, b: bun }]); const r = await priveste('x', { cheie: 'k' }); assert.equal(r.alimente[0].grame, 200); assert.equal(c.length, 1); });
test('429, 503, 404 → trece la modelul următor', async () => { cu([{ s: 429 }, { s: 503 }, { s: 404 }, { s: 200, b: bun }]); assert.equal((await priveste('x', { cheie: 'k' })).model, MODELE[3]); });
test('cheie greșită → se oprește imediat', async () => { const c = cu([{ s: 400, b: { error: { message: 'API key not valid' } } }]); await assert.rejects(priveste('x', { cheie: 'k' }), { cod: 'cheie' }); assert.equal(c.length, 1); });
test('fără net → mesaj de net', async () => { cu([new TypeError('Failed to fetch')]); await assert.rejects(priveste('x', { cheie: 'k' }), { cod: 'retea' }); });
test('fără cheie → nu pleacă nimic', async () => { const c = cu([]); await assert.rejects(priveste('x', {}), { cod: 'cheie' }); assert.equal(c.length, 0); });
test('promptul poartă diametrul și corectura', () => { const p = prompt({ diametru: 24, corectura: 'ostropel' }); assert.match(p, /24 cm/); assert.match(p, /ostropel/); });
