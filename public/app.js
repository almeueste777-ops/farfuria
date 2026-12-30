import { CATEGORII, MESE, masaDupaOra, necesarZi, sfatCentru, sfatPersonal, tintaMesei, totaluri } from './calcul.js';
import { priveste } from './ochi.js';

const $ = (s) => document.querySelector(s);
const CHEIE = 'farfuria-setari';
const IMPLICIT = { mod: 'centru', cheie: '', diametru: 26, tinte: {}, profil: { sex: '', ani: '', cm: '', kg: '', miscare: 'mica', scop: 'mentinere' } };
let setari = structuredClone(IMPLICIT);
try { const s = JSON.parse(localStorage.getItem(CHEIE) || '{}'); setari = { ...setari, ...s, profil: { ...IMPLICIT.profil, ...s.profil }, tinte: { ...s.tinte } }; } catch { /* setări stricate: pornesc de la început */ }
// pe același calculator, cheia Google pusă deja în Pray Names merge și aici
if (!setari.cheie) try { const p = JSON.parse(localStorage.getItem('pray-names-setari') || '{}'); if (p.furnizor === 'gemini' && p.cheie) setari.cheie = p.cheie; } catch { /* nu e */ }
const salveaza = () => { try { localStorage.setItem(CHEIE, JSON.stringify(setari)); return true; } catch { return false; } };

let poza = null;      // base64, fără antet
let rezultat = null;  // { fel, alimente, observatii }
let masa = masaDupaOra(new Date().getHours()), masaAleasa = 0;
let cerere = 0;       // o poză nouă anulează răspunsul celei vechi

const grame = (n) => `${Math.round(n)} g`;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function deseneazaCadrul() {
  document.querySelectorAll('[data-mod]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mod === setari.mod));
  $('#bara-masa').hidden = setari.mod !== 'mine';
  document.querySelectorAll('[data-masa]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.masa === masa));
  const lipsa = !setari.cheie ? 'Înainte de prima poză trebuie pusă cheia Google, gratuită.' : setari.mod === 'mine' && !necesarZi(setari.profil) ? 'Ca să știu cât îți trebuie, completează vârsta, înălțimea și greutatea.' : '';
  $('#cere-setari').hidden = !lipsa; $('#cere-setari span').textContent = lipsa;
}

function arata(ce) { // 'start' | 'asteapta' | 'eroare' | 'raspuns'
  $('#start').hidden = ce !== 'start'; $('#rezultat').hidden = ce === 'start'; $('#alta').hidden = ce === 'start' || ce === 'asteapta';
  for (const x of ['asteapta', 'eroare', 'raspuns']) $('#' + x).hidden = x !== ce;
}

/** Micșorează poza (telefonul o întoarce singur după cum a fost ținut) → JPEG de cel mult 1280 px. */
async function pregateste(fisier) {
  const url = URL.createObjectURL(fisier);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.88);
  } finally { URL.revokeObjectURL(url); }
}

async function laPoza(ev) {
  const f = ev.target.files[0]; ev.target.value = '';
  if (!f) return;
  const nr = ++cerere;
  let data;
  try { data = await pregateste(f); } catch { if (nr === cerere) { $('#poza').hidden = true; poza = null; esec('Nu pot deschide poza asta. Fă alta, direct cu butonul din aplicație.'); } return; }
  if (nr !== cerere) return;
  poza = data.split(',')[1]; $('#poza').src = data; $('#poza').hidden = false; $('#c-text').value = '';
  if (Date.now() - masaAleasa > 3600e3) masa = masaDupaOra(new Date().getHours());
  await analizeaza('');
}
function esec(text) { arata('eroare'); $('#eroare p').textContent = text; $('#b-iar').hidden = !poza; }

let ultimaCorectura = '';
async function analizeaza(corectura) {
  ultimaCorectura = corectura;
  const nr = ++cerere; arata('asteapta'); deseneazaCadrul();
  try {
    const r = await priveste(poza, { cheie: setari.cheie, diametru: setari.diametru, corectura });
    if (nr !== cerere) return;
    if (!r.eMancare) return esec('Nu văd mâncare în poză. Fă alta, cu toată farfuria.');
    rezultat = r; arata('raspuns'); deseneazaRaspuns(); scrollTo(0, 0);
  } catch (e) {
    if (nr !== cerere) return;
    esec(e.cod ? e.message : 'Ceva nu a mers. Mai încearcă o dată.');
    if (e.cod === 'cheie') deschideSetari();
  }
}

function deseneazaRaspuns() {
  const { alimente } = rezultat, zi = necesarZi(setari.profil), personal = setari.mod === 'mine';
  const tinta = personal && zi ? tintaMesei(zi, masa) : null;
  const s = !alimente.length ? { sfaturi: [], adaugiri: [], mesaj: '' } : personal ? (zi ? sfatPersonal(alimente, tinta) : null) : sfatCentru(alimente, setari.tinte);
  $('#fel').textContent = rezultat.fel || 'Farfuria ta';
  const sfaturi = s ? s.sfaturi : [];
  const plus = sfaturi.some((x) => x.dif > 0) || s?.adaugiri.length, minus = sfaturi.some((x) => x.dif < 0);
  const faraPortie = !personal && alimente.length && sfaturi.every((x) => !x.tinta);
  $('#verdict').textContent = !alimente.length ? 'Ai scos toate alimentele.' : !s ? 'Completează vârsta, înălțimea și greutatea în Setări ca să-ți spun cât.' : faraPortie ? 'Pentru mâncarea asta nu am o porție trecută.'
    : plus && minus ? 'Mai pune dintr-una și ia din alta:' : plus ? 'Mai trebuie puțin:' : minus ? 'E prea mult, ia din ea:' : s.mesaj ? 'Ce e în farfurie poate rămâne așa.' : 'E bine așa. Nu schimba nimic.';
  $('#alimente').replaceChildren(...alimente.map((a, i) => rand(a, i, sfaturi[i])));
  $('#adaugiri').replaceChildren(...(s?.adaugiri || []).map((x) => el('li', '', `Adaugă cam ${x.grame} g ${x.nume}`)));
  $('#mesaj').textContent = [s?.mesaj, personal && zi?.nota].filter(Boolean).join(' ');
  const t = totaluri(alimente);
  $('#total').textContent = `Acum în farfurie: ${grame(t.grame)}, ${Math.round(t.kcal)} kcal, ${Math.round(t.p)} g proteine.` + (tinta ? ` Pentru ${MESE[masa].nume.toLowerCase()} îți trebuie cam ${Math.round(tinta.kcal)} kcal și ${Math.round(tinta.p)} g proteine.` : '');
  $('#observatii').textContent = rezultat.observatii;
}

function rand(a, i, s) {
  const li = el('li');
  const d = s?.dif || 0;
  const chip = !s || (s.tinta === null) ? el('span', 'sfat bine', '') : d > 0 ? el('span', 'sfat plus', `+${d} g`) : d < 0 ? el('span', 'sfat minus', `−${-d} g`) : el('span', 'sfat bine', 'e bine');
  if (d) chip.setAttribute('aria-label', d > 0 ? `mai adaugă ${d} grame` : `scade ${-d} grame`);
  const detalii = [a.corectat ? 'corectat de tine' : `între ${a.min} și ${a.max} g`];
  if (s?.tinta) detalii.push(`porția ${s.tinta} g${s.impreuna ? ' împreună' : ''}`);
  const pasi = el('div', 'pasi');
  const buton = (semn, eticheta, fa) => { const b = el('button', '', semn); b.type = 'button'; b.setAttribute('aria-label', `${eticheta}: ${a.nume}`); b.dataset.pas = i + semn; b.onclick = () => { fa(); deseneazaRaspuns(); document.querySelector(`[data-pas="${i}${semn}"]`)?.focus({ preventScroll: true }); }; return b; };
  const pas = a.grame < 50 ? 5 : 10;
  pasi.append(
    buton('−', a.grame <= 5 ? 'Scoate' : `Sunt mai puțin cu ${pas} g`, () => { if (a.grame <= 5) rezultat.alimente.splice(i, 1); else { a.grame = Math.max(5, (Math.ceil(a.grame / pas) - 1) * pas); a.corectat = true; } }),
    el('output', '', grame(a.grame)),
    buton('+', `Sunt mai mult cu ${pas} g`, () => { a.grame = Math.min(2000, (Math.floor(a.grame / pas) + 1) * pas); a.corectat = true; }));
  li.append(el('span', 'nume', a.nume), chip, el('span', 'detaliu', detalii.join(', ')), pasi);
  return li;
}

// ── setări ──
const PROFIL = ['sex', 'ani', 'cm', 'kg', 'miscare', 'scop'];
const profilDinEcran = () => Object.fromEntries(PROFIL.map((k) => [k, $('#s-' + k).value]));
function arataNecesar() { const z = necesarZi(profilDinEcran()); $('#s-necesar').textContent = z ? `Îți trebuie cam ${z.kcal} kcal și ${z.proteine} g proteine pe zi. ${z.nota}` : ''; }
function deschideSetari() {
  $('#s-cheie').value = setari.cheie; $('#s-diametru').value = setari.diametru;
  for (const k of PROFIL) $('#s-' + k).value = setari.profil[k];
  for (const i of document.querySelectorAll('[data-tinta]')) i.value = setari.tinte[i.dataset.tinta] ?? CATEGORII[i.dataset.tinta].tinta ?? '';
  arataNecesar(); $('#setari').returnValue = ''; if (!$('#setari').open) $('#setari').showModal();
}
$('#s-tinte').append(...Object.entries(CATEGORII).filter(([, c]) => c.tinta).map(([k, c]) => { const l = el('label', '', c.nume + ' '), i = el('input'); Object.assign(i, { type: 'number', min: 5, max: 1500, inputMode: 'numeric' }); i.dataset.tinta = k; l.append(i); return l; }));
$('#s-initiale').onclick = () => document.querySelectorAll('[data-tinta]').forEach((i) => { i.value = CATEGORII[i.dataset.tinta].tinta; });
for (const k of PROFIL) $('#s-' + k).addEventListener('input', arataNecesar);
$('#setari').addEventListener('close', () => {
  if ($('#setari').returnValue !== 'ok') return;
  const cheieNoua = $('#s-cheie').value.replace(/\s+/g, ''), schimbata = cheieNoua !== setari.cheie;
  setari.cheie = cheieNoua; setari.diametru = Number($('#s-diametru').value) || 26; setari.profil = profilDinEcran(); setari.tinte = {};
  for (const i of document.querySelectorAll('[data-tinta]')) { const v = Number(i.value); if (v > 0 && v !== CATEGORII[i.dataset.tinta].tinta) setari.tinte[i.dataset.tinta] = v; }
  if (!salveaza()) alert('Telefonul nu mă lasă să păstrez setările (navigare privată?). Merg doar până închizi aplicația.');
  deseneazaCadrul();
  if (!$('#raspuns').hidden) deseneazaRaspuns();
  else if (schimbata && cheieNoua && poza && !$('#eroare').hidden) analizeaza(ultimaCorectura);
});

// ── legături ──
$('#bara-masa').append(...Object.entries(MESE).map(([k, m]) => { const b = el('button', '', m.nume); b.type = 'button'; b.dataset.masa = k; b.onclick = () => { masa = k; masaAleasa = Date.now(); deseneazaCadrul(); if (!$('#raspuns').hidden) deseneazaRaspuns(); }; return b; }));
document.querySelectorAll('[data-mod]').forEach((b) => { b.onclick = () => { setari.mod = b.dataset.mod; salveaza(); deseneazaCadrul(); if (!$('#raspuns').hidden) deseneazaRaspuns(); }; });
$('#s-renunta').onclick = () => $('#setari').close();
$('#b-setari').onclick = deschideSetari; $('#cere-setari button').onclick = deschideSetari;
$('#f-camera').onchange = laPoza; $('#f-galerie').onchange = laPoza;
$('#b-iar').onclick = () => analizeaza(ultimaCorectura);
$('#corectura').onsubmit = (e) => { e.preventDefault(); const t = $('#c-text').value.trim(); if (t) analizeaza(t); };
deseneazaCadrul();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
