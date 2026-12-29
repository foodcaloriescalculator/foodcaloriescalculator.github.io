import { recipe, parseNumber, kcalToKj, kjToKcal, fmtEnergy, fmtGrams } from './core.js';
const $ = (id) => document.getElementById(id);
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const KEY = 'food-label-recipe', LIMIT = 60;
const blank = () => ({ name: '', basis: '100', serving: '', unit: 'kcal', energy: '', carbs: '', protein: '', fat: '', alcohol: '', amount: '', amountUnit: 'g' });
const CHOICES = { basis: ['100', 'serving'], unit: ['kcal', 'kJ'], amountUnit: ['g', 'serving'] };
let rows = [blank()], uid = 0, last = null;

function field(row, key, label, cls, text) {
  const d = el('div', null, cls), l = el('label', label), i = el('input');
  i.id = `i${uid++}`; l.htmlFor = i.id; i.value = row[key]; i.autocomplete = 'off'; i.maxLength = text ? 80 : 14;
  if (!text) i.inputMode = 'decimal';
  i.oninput = () => { row[key] = i.value; update(); };
  d.append(l, i); return d;
}
function choice(row, key, label, names) {
  const s = el('select'); s.setAttribute('aria-label', label);
  s.append(...CHOICES[key].map((v, n) => { const o = el('option', names[n]); o.value = v; return o; }));
  s.value = row[key]; s.onchange = () => { row[key] = s.value; update(); }; return s;
}
function withChoice(div, select) { const p = el('div', null, 'pair'); p.append(div.querySelector('input'), select); div.append(p); return div; }

function draw(focusLast) {
  $('items').replaceChildren(...rows.map((row, n) => {
    const f = el('fieldset', null, 'item'); f.setAttribute('aria-label', `Ingredient ${n + 1}`);
    const top = el('div', null, 'top'), rm = el('button', 'Remove', 'rm'), grid = el('div', null, 'grid'), basis = el('div', null, 'g6'), bl = el('label', 'Label values are for');
    rm.type = 'button'; rm.setAttribute('aria-label', `Remove ingredient ${n + 1}`);
    rm.onclick = () => { rows.splice(n, 1); if (!rows.length) rows = [blank()]; draw(); $('add').focus(); };
    top.append(field(row, 'name', `Ingredient ${n + 1}`, '', true), rm);
    const bs = choice(row, 'basis', 'Label values are for', ['100 g or 100 ml', 'One serving']); bs.id = `b${uid++}`; bl.htmlFor = bs.id; basis.append(bl, bs);
    grid.append(basis, field(row, 'serving', 'Serving size, g or ml', 'g6'),
      withChoice(field(row, 'energy', 'Energy', 'g4'), choice(row, 'unit', 'Energy unit', ['kcal', 'kJ'])),
      field(row, 'fat', 'Fat, g', 'g4'), field(row, 'carbs', 'Carbs, g', 'g4'), field(row, 'protein', 'Protein, g', 'g4'), field(row, 'alcohol', 'Alcohol, g', 'g4'),
      withChoice(field(row, 'amount', 'Amount used', 'g4'), choice(row, 'amountUnit', 'Amount unit', ['g or ml', 'servings'])));
    f.append(top, grid, el('div', null, 'out')); return f;
  }));
  $('add').disabled = rows.length >= LIMIT;
  update();
  if (focusLast) $('items').lastElementChild.querySelector('input').focus();
}
function notes(r) {
  if (r.error) return [el('p', r.error, 'err')];
  if (r.empty) return r.touched ? [el('p', 'Enter the energy or nutrients from the label.', 'sum')] : [];
  const out = [], p = el('p', null, 'sum');
  if (r.needs) p.textContent = r.needs;
  else p.append(el('b', `${fmtEnergy(r.total.kcal)} kcal`), ` in this amount${r.estimated ? ', estimated from the nutrients' : ''}. `);
  const c = r.check;
  if (c.status === 'close') p.append(` Label check passed: the nutrients give ${fmtEnergy(c.estimate)} kcal where the label says ${fmtEnergy(c.estimate + c.diff)}.`);
  out.push(p);
  if (c.status === 'maybe-kj') out.push(el('p', 'the energy looks like a kJ number entered as kcal.', 'warn'));
  else if (c.status === 'maybe-kcal') out.push(el('p', 'the energy looks like a kcal number entered as kJ.', 'warn'));
  else if (c.status === 'differs') out.push(el('p', `the nutrients give ${fmtEnergy(c.estimate)} kcal where the label says ${fmtEnergy(c.estimate + c.diff)}. Reread the numbers, or see the note on fiber.`, 'warn'));
  if (r.heavy) out.push(el('p', 'the nutrients weigh more than the food itself.', 'warn'));
  return out;
}
function update() {
  const body = $('facts').tBodies[0]; $('rerr').textContent = '';
  let r; try { r = recipe(rows, $('portions').value, $('weight').value); } catch (e) { $('rerr').textContent = e.message; body.replaceChildren(); $('flags').textContent = ''; last = null; save(); return; }
  last = r;
  [...$('items').children].forEach((f, n) => f.querySelector('.out').replaceChildren(...notes(r.items[n])));
  const cols = [r.portion, r.whole, r.per100].filter(Boolean); $('h100').hidden = !r.per100;
  const line = (name, get) => { const tr = el('tr'), th = el('th', name); th.scope = 'row'; tr.append(th, ...cols.map((c) => el('td', get(c)))); return tr; };
  body.replaceChildren(line('kcal', (c) => fmtEnergy(c.kcal)), line('kJ', (c) => fmtEnergy(kcalToKj(c.kcal))), ...[['Fat', 'fat'], ['Carbs', 'carbs'], ['Protein', 'protein'], ['Alcohol', 'alcohol']].map(([n, k]) => line(n, (c) => fmtGrams(c[k]))));
  const label = (n) => rows[n].name.trim() || `ingredient ${n + 1}`, flags = [];
  const out = r.items.flatMap((i, n) => (i.error || i.needs || (i.empty && i.touched)) ? [label(n)] : []);
  const part = r.items.flatMap((i, n) => i.total && i.blank.length ? [`${label(n)} (${i.blank.join(', ')})`] : []);
  if (!r.counted) flags.push('Fill in an ingredient to see totals.');
  if (out.length) flags.push(`Not counted yet: ${out.join(', ')}.`);
  if (part.length) flags.push(`Blank values counted as 0: ${part.join('; ')}.`);
  $('flags').textContent = flags.join(' '); $('copy').disabled = !r.counted; save();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify({ rows, portions: $('portions').value, weight: $('weight').value })); } catch {} }
$('add').onclick = () => { rows.push(blank()); draw(true); };
const hasData = () => rows.some((r) => ['name', 'energy', 'carbs', 'protein', 'fat', 'alcohol', 'amount'].some((k) => r[k]));
$('clear').onclick = () => { if (hasData() && !confirm('Clear every ingredient?')) return; rows = [blank()]; $('portions').value = '1'; $('weight').value = ''; draw(); };
$('example').onclick = () => {
  if (hasData() && !confirm('Replace your ingredients with the example?')) return;
  rows = [{ ...blank(), name: 'Example flour (made-up label)', energy: '350', carbs: '72', protein: '11', fat: '1.5', amount: '500' },
    { ...blank(), name: 'Example oil (made-up label)', basis: 'serving', serving: '15', unit: 'kJ', energy: '565', carbs: '0', protein: '0', fat: '15', amount: '2', amountUnit: 'serving' }];
  $('portions').value = '8'; $('weight').value = '800'; draw();
};
$('portions').oninput = $('weight').oninput = update;
$('copy').onclick = async () => {
  const t = (n, c) => `${n}: ${fmtEnergy(c.kcal)} kcal, ${fmtEnergy(kcalToKj(c.kcal))} kJ, fat ${fmtGrams(c.fat)}, carbs ${fmtGrams(c.carbs)}, protein ${fmtGrams(c.protein)}, alcohol ${fmtGrams(c.alcohol)}`;
  const text = [t('Per portion', last.portion), t(`Whole recipe (${last.portions} portions)`, last.whole), last.per100 && t('Per 100 g finished', last.per100), $('flags').textContent].filter(Boolean).join('\n');
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = "Couldn't copy"; }
  setTimeout(() => { $('copy').textContent = 'Copy as text'; }, 1600);
};
function convert(from, to, fn) {
  $('cerr').textContent = '';
  try { const n = parseNumber($(from).value, from === 'ckcal' ? 'kcal' : 'kJ'); $(to).value = n == null ? '' : String(Math.round(fn(n) * 10) / 10); } catch (e) { $(to).value = ''; $('cerr').textContent = e.message; }
}
$('ckcal').oninput = () => convert('ckcal', 'ckj', kcalToKj); $('ckj').oninput = () => convert('ckj', 'ckcal', kjToKcal);
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (Array.isArray(s?.rows) && s.rows.length) {
    rows = s.rows.slice(0, LIMIT).map((r) => { const b = blank(); for (const k in b) if (typeof r?.[k] === 'string' && (!CHOICES[k] || CHOICES[k].includes(r[k]))) b[k] = r[k].slice(0, 80); return b; });
    if (typeof s.portions === 'string') $('portions').value = s.portions; if (typeof s.weight === 'string') $('weight').value = s.weight;
  }
} catch {}
draw(); convert('ckcal', 'ckj', kcalToKj);
