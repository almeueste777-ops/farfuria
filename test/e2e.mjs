// Proba în Edge ascuns, pe ecran de telefon. Gemini e înlocuit cu un răspuns pus de noi: se probează aplicația, NU ochiul.
// node test/e2e.mjs [url] [dosar-poze]
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
const dosar = process.argv[3] || 'probe/ecrane'; mkdirSync(dosar, { recursive: true });
const TIP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer((q, r) => { const p = new URL(q.url, 'http://x').pathname; try { const b = readFileSync('./public' + (p === '/' ? '/index.html' : p)); r.writeHead(200, { 'Content-Type': TIP[extname(p === '/' ? '.html' : p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const url = process.argv[2]?.startsWith('http') ? process.argv[2] : `http://127.0.0.1:${srv.address().port}/`;
const port = 9400 + Math.floor(Math.random() * 500), somn = (t) => new Promise((r) => setTimeout(r, t));
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${process.env.TEMP}/edge-farfuria-${port}`, 'about:blank'], { stdio: 'ignore' });
let picate = 0, ws;
const gata = (c) => { try { ws?.close(); } catch {} spawnSync('taskkill', ['/PID', String(edge.pid), '/T', '/F']); srv.close(); process.exit(c); };
setTimeout(() => { console.log('OPRIT: prea mult timp'); gata(1); }, 90000);
let tinte; for (let i = 0; i < 60; i++) { try { tinte = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tinte.length) break; } catch {} await somn(200); }
ws = new WebSocket(tinte.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
let id = 0; const asteapta = new Map(), erori = [], cereri = [];
const cdp = (method, params = {}) => new Promise((res, rej) => { const n = ++id; asteapta.set(n, res); setTimeout(() => rej(new Error('fără răspuns: ' + method)), 15000); ws.send(JSON.stringify({ id: n, method, params })); });
let raspuns = { status: 200, text: '' };
ws.onmessage = async (e) => {
  const m = JSON.parse(e.data);
  if (m.id) { asteapta.get(m.id)?.(m.result ?? m.error); return; }
  if (m.method === 'Runtime.exceptionThrown') erori.push(m.params.exceptionDetails.exception?.description);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/generativelanguage/.test(m.params.entry.url || '')) erori.push(m.params.entry.text);
  if (m.method === 'Fetch.requestPaused') {
    const { requestId, request } = m.params, cap = [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: '*' }];
    if (request.method === 'OPTIONS') return cdp('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: cap });
    cereri.push(request); await somn(300);
    cdp('Fetch.fulfillRequest', { requestId, responseCode: raspuns.status, responseHeaders: cap, body: Buffer.from(raspuns.text).toString('base64') });
  }
};
const js = async (x) => { const r = await cdp('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(x + ' → ' + r.exceptionDetails.exception?.description); return r.result.value; };
const pana = async (x) => { for (let i = 0; i < 60; i++) { if (await js(`!!(${x})`)) return true; await somn(150); } return false; };
const ok = (n, c, d = '') => { console.log(c ? 'OK  ' : 'PICĂ', n, c ? '' : d); if (!c) picate++; };
const foto = async (n) => { await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: n.startsWith('lung') ? 1500 : 844, deviceScaleFactor: 1, mobile: true }); await somn(200); writeFileSync(`${dosar}/${n}.png`, Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
const pune = async (f) => { const { root } = await cdp('DOM.getDocument'); const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector: '#f-camera' }); await cdp('DOM.setFileInputFiles', { nodeId, files: [resolve(f)] }); };
const zice = (o) => { raspuns = { status: 200, text: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] }) }; };
const vede = (s) => js(`document.querySelector('${s}').innerText`);
const al = (nume, categorie, grame, kcal100, proteine100, glucide100, lipide100) => ({ nume, categorie, grame, min: Math.round(grame * 0.75), max: Math.round(grame * 1.25), kcal100, proteine100, glucide100, lipide100 });
const FARF = { e_mancare: true, fel: 'Piure de cartofi cu friptură de porc și salată de varză', observatii: '', alimente: [al('Piure de cartofi', 'cartofi', 190, 106, 2, 16, 4), al('Friptură de porc <b>la tigaie</b>', 'carne', 160, 230, 27, 0, 13.5), al('Salată de varză', 'salata', 145, 45, 1.3, 5, 2.2)] };
try {
  for (const d of ['Runtime', 'Log', 'Page', 'DOM']) await cdp(d + '.enable');
  await cdp('Fetch.enable', { patterns: [{ urlPattern: '*generativelanguage*' }] });
  await foto('0'); await cdp('Page.navigate', { url }); await pana(`document.querySelector('#s-tinte input')`);
  await foto('1-start');
  ok('fără cheie, spune ce trebuie făcut', /cheia/.test(await vede('#cere-setari')));
  await js(`document.querySelector('#b-setari').click()`); await foto('2-setari');
  await js(`document.querySelector('#s-cheie').value='proba-cheie'; document.querySelector('#s-cheie').focus()`);
  for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  ok('Enter în Setări salvează cheia', await pana(`!document.querySelector('#setari').open && /proba-cheie/.test(localStorage.getItem('farfuria-setari'))`));
  zice(FARF); await pune(`probe/n5k/${readdirSync('probe/n5k').find((f) => f.endsWith('.png'))}`);
  ok('vine răspunsul', await pana(`!document.querySelector('#raspuns').hidden`)); await foto('3-centru');
  await foto('lung-centru');
  const corp = JSON.parse(cereri.at(-1).postData || '{}');
  ok('poza pleacă la Google ca JPEG', corp.contents?.[0].parts[0].inlineData.data.length > 5000, cereri.at(-1).url);
  ok('cheia nu stă în adresă', !cereri.at(-1).url.includes('proba-cheie'));
  const t = await vede('#alimente');
  ok('centru: +80 g piure, −60 g carne, salata bine', /\+80 g/.test(t) && /−60 g/.test(t) && /e bine/.test(t), t);
  ok('textul modelului nu devine HTML', await js(`!document.querySelector('#alimente b')`));
  await js(`document.querySelector('[data-pas="1−"]').click()`);
  ok('corectura cu − schimbă sfatul', /−50 g/.test(await vede('#alimente')), await vede('#alimente'));
  await js(`document.querySelector('[data-mod=mine]').click()`);
  ok('pentru mine, fără profil: cere datele', /Completează/.test(await vede('#verdict')));
  await js(`document.querySelector('#b-setari').click(); for (const [k,v] of Object.entries({sex:'f',ani:50,cm:165,kg:70,scop:'slabit'})) document.querySelector('#s-'+k).value=v; document.querySelector('#s-kg').dispatchEvent(new Event('input'))`);
  ok('necesarul apare în setări', /kcal/.test(await vede('#s-necesar')));
  await js(`document.querySelector('#s-necesar').scrollIntoView({block:'center'})`); await foto('4-profil');
  await js(`document.querySelector('#setari button[value=ok]').click()`); await somn(200);
  await js(`document.querySelector('[data-masa=pranz]').click()`);
  ok('pentru mine: sfat și țintă', /prânz îți trebuie/.test(await vede('#total')), await vede('#total')); await js('scrollTo(0,0)'); await foto('lung-mine');
  await js(`document.querySelector('#c-text').value='ostropel de pui'; document.querySelector('#corectura').requestSubmit()`);
  await somn(600); await pana(`!document.querySelector('#raspuns').hidden`);
  ok('corectura de nume ajunge la model', /ostropel de pui/.test(cereri.at(-1).postData));
  zice({ e_mancare: false, fel: '', alimente: [], observatii: '' }); await pune(`probe/n5k/${readdirSync('probe/n5k').find((f) => f.endsWith('.png'))}`);
  ok('poză fără mâncare → mesaj', await pana(`/Nu văd mâncare/.test(document.querySelector('#eroare').innerText)`)); await foto('5-eroare');
  raspuns = { status: 429, text: '{}' }; const inainte = cereri.length; await js(`document.querySelector('#b-iar').click()`);
  ok('cotă terminată → mesaj', await pana(`/pozele gratuite/.test(document.querySelector('#eroare').innerText)`)); ok('a încercat toate cele 4 modele', cereri.length - inainte === 4, cereri.length - inainte);
  ok('nimic nu iese din ecran pe lat', await js('document.documentElement.scrollWidth <= innerWidth'));
  await cdp('Page.reload'); await pana(`document.querySelector('#s-tinte input')`);
  ok('setările rămân după redeschidere', await js(`document.querySelector('[data-mod=mine]').getAttribute('aria-pressed')==='true' && document.querySelector('#cere-setari').hidden`));
  ok('service worker activ', await js(`Promise.race([navigator.serviceWorker.ready.then(()=>true), new Promise(r=>setTimeout(()=>r(false),8000))])`));
  if (url.includes('127.0.0.1')) { srv.closeAllConnections(); srv.close(); await cdp('Page.reload'); ok('se deschide și fără net', await pana(`document.querySelector('#s-tinte input')`)); }
  ok('nicio eroare în consolă', !erori.filter((x) => !/429|Failed to load/.test(x)).length, erori.join('\n'));
} catch (e) { console.log('PICĂ', e.message); picate++; }
console.log(picate ? `${picate} PICATE` : 'TOATE BUNE'); gata(picate ? 1 : 0);
