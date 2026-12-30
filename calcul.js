// Socoteala, fără ecran și fără rețea: din alimentele recunoscute → cât mai adaugi, cât scazi.

// Porțiile GĂTITE de la centru, în grame pe farfurie. Pornesc din rețetele meniurilor centrului (4.12.2026):
// ciorba 350; friptură cu mămăligă 370 = 70 g mălai (≈ 260 g mămăligă) + 140 g carne crudă (≈ 100 g gătită);
// piure cu friptură 370; mâncărică 350; paste / pilaf 300; legume 200; pâine 100; salată 150.
// Toate se pot schimba din Setări; ce scrie ea acolo are întâietate.
export const CATEGORII = {
  ciorba:      { nume: 'Ciorbă / supă', tinta: 350 },
  carne:       { nume: 'Carne gătită (fără os)', tinta: 100 },
  mezel:       { nume: 'Mezeluri / cârnați', tinta: 80 },
  peste:       { nume: 'Pește gătit', tinta: 100 },
  oua:         { nume: 'Ouă', tinta: 100 },
  branza:      { nume: 'Brânză', tinta: 40 },
  cartofi:     { nume: 'Piure / cartofi', tinta: 270 },
  mamaliga:    { nume: 'Mămăligă', tinta: 260 },
  orez_paste:  { nume: 'Orez / paste (garnitură)', tinta: 200 },
  legume:      { nume: 'Legume gătite', tinta: 200 },
  leguminoase: { nume: 'Fasole / linte / năut', tinta: 200 },
  salata:      { nume: 'Salată / murături', tinta: 150 },
  sarmale:     { nume: 'Sarmale (fără mămăligă)', tinta: 200 },
  mancarica:   { nume: 'Mâncărică / tocană / musaca', tinta: 350 },
  fel_paste:   { nume: 'Paste / pilaf ca fel întreg', tinta: 300 },
  lapte_cereale: { nume: 'Lapte cu orez / griș / cereale', tinta: 300 },
  iaurt:       { nume: 'Iaurt', tinta: 150 },
  paine:       { nume: 'Pâine', tinta: 100 },
  fruct:       { nume: 'Fructe', tinta: 150 },
  desert:      { nume: 'Desert', tinta: 70 },
  sos:         { nume: 'Sos / smântână / unt', tinta: null },
  altele:      { nume: 'Altceva', tinta: null },
};
const PROTEICE = new Set(['carne', 'mezel', 'peste', 'oua', 'branza']);
const VERDE = new Set(['legume', 'salata']);

const rot = (x) => Math.round(x / 10) * 10;
const nr = (x) => { const n = typeof x === 'string' ? Number(x.replace(',', '.')) : Number(x); return Number.isFinite(n) ? n : 0; };
const intre = (x, a, b) => Math.min(b, Math.max(a, x));

/** Răspunsul modelului, curățat: nimic negativ, nicio categorie inventată, calorii care se potrivesc cu compoziția. */
export function curata(brut) {
  const alimente = (Array.isArray(brut?.alimente) ? brut.alimente : []).filter((a) => a && typeof a === 'object' && nr(a.grame) > 0).slice(0, 15).map((a) => {
    const grame = intre(Math.round(nr(a.grame)), 1, 2000);
    let p = intre(nr(a.proteine100), 0, 100), g = intre(nr(a.glucide100), 0, 100), l = intre(nr(a.lipide100), 0, 100);
    if (p + g + l > 100) { const s = 100 / (p + g + l); p *= s; g *= s; l *= s; }
    let kcal = intre(nr(a.kcal100), 0, 900);
    const dinMacro = 4 * p + 4 * g + 9 * l;
    if (dinMacro > 0 && (kcal === 0 || Math.abs(kcal - dinMacro) > Math.max(25, 0.3 * dinMacro))) kcal = dinMacro;
    return {
      nume: String(a.nume || 'aliment').slice(0, 80),
      categorie: Object.hasOwn(CATEGORII, a.categorie) ? a.categorie : 'altele',
      grame, min: Math.min(grame, Math.max(1, Math.round(nr(a.min) || grame * 0.75))), max: Math.max(grame, Math.min(2500, Math.round(nr(a.max) || grame * 1.25))),
      kcal100: kcal, p100: p, g100: g, l100: l,
    };
  });
  return { eMancare: brut?.e_mancare !== false && alimente.length > 0, fel: String(brut?.fel || '').slice(0, 120), observatii: String(brut?.observatii || '').slice(0, 300), alimente };
}

export function totaluri(alimente) {
  const t = { grame: 0, kcal: 0, p: 0, g: 0, l: 0 };
  for (const a of alimente) { const k = a.grame / 100; t.grame += a.grame; t.kcal += a.kcal100 * k; t.p += a.p100 * k; t.g += a.g100 * k; t.l += a.l100 * k; }
  return t;
}

/** O diferență merită spusă doar dacă trece de 10% din porție și de 10 g. */
const conteaza = (dif, tinta) => Math.abs(dif) >= 10 && Math.abs(dif) > 0.1 * tinta;

/** CENTRU: fiecare aliment față de porția lui. Două bucăți din aceeași categorie (două fripturi) se adună. */
export function sfatCentru(alimente, tinte = {}) {
  const suma = {};
  for (const a of alimente) suma[a.categorie] = (suma[a.categorie] || 0) + a.grame;
  const sfaturi = alimente.map((a) => {
    const t = tinte[a.categorie] ?? CATEGORII[a.categorie].tinta;
    if (!t) return { dif: 0, tinta: null };
    const total = suma[a.categorie], dif = t - total;
    if (!conteaza(dif, t)) return { dif: 0, tinta: t };
    return { dif: rot(dif * (a.grame / total)), tinta: t, impreuna: total !== a.grame };
  });
  return { sfaturi, adaugiri: [], mesaj: '' };
}

/** Necesarul zilei: Mifflin–St Jeor × mișcare, apoi scopul. Fără slăbit sub greutatea sănătoasă. */
export function necesarZi(p) {
  const kg = nr(p.kg), cm = nr(p.cm), ani = nr(p.ani);
  if (!(kg >= 30 && kg <= 300 && cm >= 120 && cm <= 230 && ani >= 18 && ani <= 110) || !['f', 'm'].includes(p.sex)) return null;
  const imc = kg / (cm / 100) ** 2;
  const baza = 10 * kg + 6.25 * cm - 5 * ani + (p.sex === 'm' ? 5 : -161);
  const mentinere = baza * ({ mica: 1.3, medie: 1.5, mare: 1.7 }[p.miscare] || 1.3);
  let scop = p.scop, nota = '';
  if (scop === 'slabit' && imc < 20) { scop = 'mentinere'; nota = 'Greutatea ta e deja mică pentru înălțime, așa că socotesc pentru menținere, nu pentru slăbit.'; }
  let kcal = mentinere;
  if (scop === 'slabit') kcal = Math.min(mentinere, Math.max(mentinere - 500, p.sex === 'm' ? 1500 : 1200));
  if (scop === 'ingrasat') kcal = mentinere + 300;
  const kgPtProteine = Math.min(kg, 27 * (cm / 100) ** 2);
  return { kcal: Math.round(kcal), proteine: Math.round(Math.min(kgPtProteine * (scop === 'slabit' ? 1.4 : 1.2), kcal * 0.25 / 4)), imc, nota };
}
// Împărțirea pe mese: aceeași ca în regulile nutriționistului (25 / 10 / 35 / 10 / 20).
export const MESE = { dimineata: { nume: 'Mic dejun', parte: 0.25 }, gustare: { nume: 'Gustare', parte: 0.1 }, pranz: { nume: 'Prânz', parte: 0.35 }, cina: { nume: 'Cină', parte: 0.2 } };
export function masaDupaOra(h) { return h >= 5 && h < 11 ? 'dimineata' : h >= 12 && h < 16 ? 'pranz' : h >= 18 && h < 22 ? 'cina' : 'gustare'; }
export function tintaMesei(zi, masa) { const f = MESE[masa].parte; return { masa, kcal: zi.kcal * f, p: zi.proteine * f, legume: masa === 'pranz' || masa === 'cina' ? 150 : 0 }; }

const DULCI = new Set(['fruct', 'desert', 'lapte_cereale', 'iaurt']);

/** PENTRU MINE: caloriile mesei au întâietate; în limita lor, legume, apoi proteină, iar restul închide socoteala. */
export function sfatPersonal(alimente, tinta) {
  if (!alimente.length) return { sfaturi: [], adaugiri: [], mesaj: '' };
  const t0 = totaluri(alimente), adaugiri = [], factor = alimente.map(() => 1);
  // gustarea și farfuria doar dulce (măr, orez cu lapte): numai cantitatea, nu cer carne sau salată lângă ele
  const simpla = tinta.masa === 'gustare' || alimente.every((a) => DULCI.has(a.categorie));
  const verdeAcum = alimente.filter((a) => VERDE.has(a.categorie)).reduce((s, a) => s + a.grame, 0);
  const areLegumeInFel = alimente.some((a) => ['mancarica', 'ciorba', 'sarmale'].includes(a.categorie));
  const lipsaVerde = !simpla && tinta.legume && !areLegumeInFel && verdeAcum < 0.8 * tinta.legume ? tinta.legume - verdeAcum : 0;
  const putinaProteina = !simpla && tinta.p - t0.p > 0.2 * tinta.p && tinta.p - t0.p >= 5;
  const areProteina = alimente.some((a) => PROTEICE.has(a.categorie));
  let kcalFix = 0;

  if (lipsaVerde) {
    if (verdeAcum) alimente.forEach((a, k) => { if (VERDE.has(a.categorie)) factor[k] = tinta.legume / verdeAcum; });
    else { adaugiri.push({ nume: 'salată sau legume', grame: rot(lipsaVerde) }); kcalFix += lipsaVerde * 0.3; }
  }
  // proteină nouă pe farfurie numai cât încape în caloriile rămase
  if (putinaProteina && !areProteina) {
    const dim = tinta.masa === 'dimineata', loc = (tinta.kcal - t0.kcal - kcalFix) / 1.4;
    const g = rot(Math.min(loc, (tinta.p - t0.p) / (dim ? 0.12 : 0.2), 150));
    if (g >= 30) { adaugiri.push({ nume: dim ? 'ou, brânză de vaci sau iaurt' : 'carne slabă, pește sau ou', grame: g }); kcalFix += g * 1.4; }
  }

  const bineKcal = Math.abs(t0.kcal + kcalFix - tinta.kcal) <= 0.1 * tinta.kcal;
  if (!bineKcal || (putinaProteina && areProteina)) {
    const tip = alimente.map((a) => (VERDE.has(a.categorie) ? 'v' : !simpla && PROTEICE.has(a.categorie) ? 'p' : 'r'));
    const suma = (camp, care) => alimente.reduce((s, a, k) => s + (tip[k] === care ? a[camp] * a.grame / 100 * factor[k] : 0), 0);
    const [kP, kR, kV, pP, pR, pV] = [suma('kcal100', 'p'), suma('kcal100', 'r'), suma('kcal100', 'v'), suma('p100', 'p'), suma('p100', 'r'), suma('p100', 'v')];
    const preaMult = t0.kcal > 1.1 * tinta.kcal;
    // la farfuria prea plină nu crește nimic; mezelul și brânza nu se cer niciodată în plus
    const doarGrase = alimente.every((a, k) => tip[k] !== 'p' || a.categorie === 'mezel' || a.categorie === 'branza');
    const maxP = preaMult || doarGrase ? 1 : 2, maxR = preaMult ? 1 : 2;
    let fp = 1, fr = 1;
    for (let n = 0; n < 60; n++) {
      if (pP > 0) fp = intre((tinta.p - pV - pR * fr) / pP, 0.5, maxP);
      if (kR > 0) fr = intre((tinta.kcal - kcalFix - kV - kP * fp) / kR, 0.4, maxR);
    }
    if (kP > 0 && kcalFix + kV + kP * fp + kR * fr > 1.05 * tinta.kcal) fp = intre((tinta.kcal - kcalFix - kV - kR * fr) / kP, 0.5, fp);
    alimente.forEach((a, k) => { if (tip[k] === 'p') factor[k] = a.categorie === 'mezel' || a.categorie === 'branza' ? Math.min(1, fp) : fp; if (tip[k] === 'r') factor[k] = fr; });
  }

  const sfaturi = alimente.map((a, k) => { const dif = a.grame * (factor[k] - 1); return { dif: conteaza(dif, a.grame) ? rot(dif) : 0 }; });
  const t1 = totaluri(alimente.map((a, k) => ({ ...a, grame: a.grame + sfaturi[k].dif }))), dif = t1.kcal + kcalFix - tinta.kcal;
  let mesaj = '';
  if (dif > 0.2 * tinta.kcal && dif >= 50) mesaj = `Rămâne cam cu ${rot(dif)} kcal peste masa asta. Mănâncă mai ușor la masa următoare.`;
  else if (-dif > 0.2 * tinta.kcal && -dif >= 50) mesaj = -dif > 200 ? `Mai lipsesc cam ${rot(-dif)} kcal: pune și o garnitură sau încă un fel.` : `Mai lipsesc cam ${rot(-dif)} kcal: poți pune și o felie de pâine sau un fruct.`;
  else if (putinaProteina && !adaugiri.some((x) => x.grame && /ou/.test(x.nume)) && t1.p < 0.7 * tinta.p) mesaj = 'E puțină proteină. La masa următoare pune mai multă carne slabă, pește, ou sau brânză de vaci.';
  return { sfaturi, adaugiri, mesaj };
}
