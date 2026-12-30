import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORII, curata, masaDupaOra, necesarZi, sfatCentru, sfatPersonal, tintaMesei, totaluri } from '../public/calcul.js';
const A = (categorie, grame, kcal100 = 100, p100 = 5, nume = categorie) => ({ nume, categorie, grame, min: grame, max: grame, kcal100, p100, g100: 0, l100: 0 });

test('centru: piure puțin, carne multă', () => {
  const { sfaturi } = sfatCentru([A('cartofi', 200), A('carne', 150)]);
  assert.deepEqual(sfaturi.map((s) => s.dif), [70, -50]);
});
test('centru: la câteva grame distanță e bine', () => assert.equal(sfatCentru([A('ciorba', 330)]).sfaturi[0].dif, 0));
test('centru: porția scrisă de ea are întâietate', () => assert.equal(sfatCentru([A('ciorba', 330)], { ciorba: 400 }).sfaturi[0].dif, 70));
test('centru: două bucăți de carne se socotesc împreună', () => {
  const { sfaturi } = sfatCentru([A('carne', 100), A('carne', 100)]);
  assert.deepEqual(sfaturi.map((s) => s.dif), [-50, -50]);
});
test('centru: sosul nu are porție, deci niciun sfat', () => assert.equal(sfatCentru([A('sos', 500)]).sfaturi[0].tinta, null));

const F = { sex: 'f', ani: 50, cm: 165, kg: 70, miscare: 'mica', scop: 'mentinere' };
test('necesar: Mifflin–St Jeor', () => assert.equal(necesarZi(F).kcal, Math.round((700 + 1031.25 - 250 - 161) * 1.3)));
test('necesar: date lipsă sau minor → nimic', () => { assert.equal(necesarZi({ ...F, kg: '' }), null); assert.equal(necesarZi({ ...F, ani: 15 }), null); });
test('necesar: nu slăbește pe cine e deja slab și nu coboară sub 1200', () => {
  assert.ok(necesarZi({ ...F, kg: 50, scop: 'slabit' }).nota);
  assert.ok(necesarZi({ ...F, ani: 85, cm: 150, kg: 60, scop: 'slabit' }).kcal >= 1200);
});
test('necesar: slăbitul nu cere niciodată mai mult decât menținerea', () => {
  for (const kg of [45, 50, 60, 80]) for (const ani of [20, 60, 100]) for (const cm of [140, 150, 170]) {
    const p = { ...F, kg, ani, cm }; assert.ok(necesarZi({ ...p, scop: 'slabit' }).kcal <= necesarZi(p).kcal);
  }
});

const T = tintaMesei(necesarZi(F), 'pranz');
const aplica = (al, s) => totaluri(al.map((a, i) => ({ ...a, grame: a.grame + s.sfaturi[i].dif })));
test('personal: farfurie prea plină → scade garnitura, ajunge lângă țintă', () => {
  const al = [A('cartofi', 500, 110, 2), A('carne', 150, 200, 27), A('salata', 150, 30, 1)];
  const s = sfatPersonal(al, T), t = aplica(al, s);
  assert.ok(s.sfaturi[0].dif < 0); assert.ok(Math.abs(t.kcal - T.kcal) < 0.12 * T.kcal, `${t.kcal} vs ${T.kcal}`);
});
test('personal: farfurie săracă → adaugă; fără legume → le cere', () => {
  const al = [A('cartofi', 120, 110, 2), A('carne', 60, 200, 27)];
  const s = sfatPersonal(al, T);
  assert.ok(s.sfaturi.every((x) => x.dif > 0)); assert.match(s.adaugiri[0].nume, /legume/);
});
test('personal: fără proteină → cere proteină', () => assert.ok(sfatPersonal([A('orez_paste', 300, 130, 2.5), A('salata', 150, 30, 1)], T).adaugiri.some((x) => /carne/.test(x.nume))));
test('personal: farfurie potrivită → nimic', () => {
  const k = T.kcal, al = [A('cartofi', 200, (k - 200 - 45) / 2, 2), A('carne', 100, 200, 27), A('salata', 150, 30, 1)];
  assert.ok(sfatPersonal(al, T).sfaturi.every((x) => x.dif === 0));
});
test('personal: pe orice farfurie, sfatul nu scoate mai mult decât este și dă numai numere întregi la minte', () => {
  let x = 7; const r = () => (x = (x * 16807) % 2147483647) / 2147483647, cat = Object.keys(CATEGORII);
  for (let n = 0; n < 5000; n++) {
    const al = Array.from({ length: 1 + Math.floor(r() * 5) }, () => A(cat[Math.floor(r() * cat.length)], 5 + Math.round(r() * 600), 15 + r() * 500, r() * 30));
    const s = sfatPersonal(al, T);
    al.forEach((a, i) => { assert.ok(Number.isFinite(s.sfaturi[i].dif)); assert.ok(a.grame + s.sfaturi[i].dif > 0); });
    assert.ok(s.adaugiri.every((y) => y.grame > 0));
    const inainte = totaluri(al).kcal, dupa = aplica(al, s).kcal, verde = (c) => c === 'legume' || c === 'salata';
    if (inainte > 1.1 * T.kcal) { al.forEach((a, i) => assert.ok(s.sfaturi[i].dif <= 0 || verde(a.categorie))); assert.ok(s.adaugiri.every((y) => /legume/.test(y.nume))); }
    al.forEach((a, i) => assert.ok(s.sfaturi[i].dif <= 0 || !['mezel', 'branza'].includes(a.categorie)));
    assert.ok(!(/peste masa/.test(s.mesaj) && dupa < T.kcal));
  }
});
test('curata: gunoiul de la model nu trece', () => {
  const c = curata({ e_mancare: true, fel: 'X', alimente: [{ nume: 'a', categorie: '__proto__', grame: '120', kcal100: 5, proteine100: 10, glucide100: 20, lipide100: 5 }, { nume: 'b', grame: -4 }, null] });
  assert.equal(c.alimente.length, 1); assert.equal(c.alimente[0].categorie, 'altele'); assert.equal(c.alimente[0].kcal100, 165);
  assert.ok(c.alimente[0].min <= 120 && c.alimente[0].max >= 120);
  assert.equal(curata(null).eMancare, false); assert.equal(curata({ e_mancare: true, alimente: [] }).eMancare, false);
});
test('masa după oră', () => assert.deepEqual([8, 11, 13, 17, 19, 23].map(masaDupaOra), ['dimineata', 'gustare', 'pranz', 'gustare', 'cina', 'gustare']));

// găsirile auditului din 31.12.2026: femeie 55 ani, 165 cm, 75 kg, slăbit
const EA = necesarZi({ sex: 'f', ani: 55, cm: 165, kg: 75, miscare: 'mica', scop: 'slabit' });
const la = (masa, al) => sfatPersonal(al, tintaMesei(EA, masa));
const farfurii = {
  'ciorbă + pâine': ['pranz', [A('ciorba', 350, 45, 2.5), A('paine', 100, 260, 8)]],
  'fasole + cârnați': ['pranz', [A('leguminoase', 300, 130, 7), A('mezel', 120, 320, 14)]],
  'pâine + brânză': ['dimineata', [A('paine', 100, 260, 8), A('branza', 50, 270, 17)]],
  'măr la gustare': ['gustare', [A('fruct', 150, 52, 0.3)]],
  'orez cu lapte': ['dimineata', [A('lapte_cereale', 300, 120, 3.5)]],
  'desert': ['pranz', [A('desert', 150, 350, 5)]],
  'doar brânză': ['dimineata', [A('branza', 150, 265, 18)]],
  'omletă': ['cina', [A('oua', 120, 180, 12), A('branza', 40, 270, 17), A('paine', 60, 260, 8), A('salata', 100, 30, 1)]],
};
for (const [n, [masa, al]] of Object.entries(farfurii)) test('audit: ' + n, () => {
  const s = la(masa, al), adauga = s.adaugiri.some((x) => !/legume/.test(x.nume)) || s.sfaturi.some((x, i) => x.dif > 0 && al[i].categorie !== 'salata');
  if (process.env.ARATA) console.log(n, s.sfaturi.map((x) => x.dif), s.adaugiri, s.mesaj);
  assert.ok(!(adauga && /peste masa/.test(s.mesaj)));
  if (['gustare'].includes(masa) || /orez|desert/.test(n)) assert.equal(s.adaugiri.length, 0);
});
test('audit: doar salată la cine are nevoie de mult → garnitură, nu o felie de pâine', () => {
  const z = necesarZi({ sex: 'm', ani: 30, cm: 180, kg: 85, miscare: 'mare', scop: 'ingrasat' });
  assert.match(sfatPersonal([A('salata', 100, 30, 1)], tintaMesei(z, 'pranz')).mesaj, /garnitură/);
});
