// Aduce în probe/n5k farfurii reale, cântărite aliment cu aliment (Nutrition5k, Google, CC BY 4.0).
// node test/ia-nutrition5k.mjs [câte]
import { mkdirSync, writeFileSync } from 'node:fs';
const B = 'https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset', cate = Number(process.argv[2] || 24);
const text = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); };
const ids = new Set((await text(`${B}/dish_ids/splits/depth_test_ids.txt`)).split(/\s+/).filter(Boolean));
const mese = (await text(`${B}/metadata/dish_metadata_cafe1.csv`)).trim().split('\n').map((l) => {
  const c = l.split(','), ing = [];
  for (let i = 6; i + 6 < c.length; i += 7) ing.push({ nume: c[i + 1], g: +c[i + 2] });
  return { id: c[0], kcal: +c[1], g: +c[2], p: +c[5], ing: ing.filter((x) => x.g >= 1) };
}).filter((d) => ids.has(d.id) && d.g >= 150 && d.kcal >= 100);
const pas = mese.length / cate, lista = [];
mkdirSync('probe/n5k', { recursive: true });
for (let k = 0; k < cate && k * pas < mese.length; k++) {
  const d = mese[Math.floor(k * pas)], r = await fetch(`${B}/imagery/realsense_overhead/${d.id}/rgb.png`);
  if (!r.ok) continue;
  writeFileSync(`probe/n5k/${d.id}.png`, Buffer.from(await r.arrayBuffer())); lista.push(d);
}
writeFileSync('probe/n5k/adevar.json', JSON.stringify(lista, null, 1));
console.log(lista.length, 'farfurii din', mese.length); for (const d of lista.slice(0, 8)) console.log(d.id, d.g, 'g', d.kcal, 'kcal', d.ing.map((x) => `${x.nume} ${Math.round(x.g)}`).join(', ').slice(0, 160));
