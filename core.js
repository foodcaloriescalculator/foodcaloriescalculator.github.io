export const KJ_PER_KCAL = 4.184;
export const FACTORS = { carbs: 4, protein: 4, fat: 9, alcohol: 7 };
export const NUTRIENTS = Object.keys(FACTORS);
export const MAX = 1e6;
export const kcalToKj = (v) => v * KJ_PER_KCAL;
export const kjToKcal = (v) => v / KJ_PER_KCAL;

// Returns null for blank. Accepts a decimal comma. Throws a readable message for anything else.
export function parseNumber(text, label = 'This value') {
  let s = String(text ?? '').trim().replace(/[\s\u00a0]/g, '');
  if (!s) return null;
  if (/^[1-9]\d{0,2},\d{3}$/.test(s)) throw new Error(`${label}: "${s}" could mean two things. Write ${s.replace(',', '')} or ${s.replace(',', '.')}.`);
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) && s.includes('.')) s = s.replace(/,/g, '');
  s = s.replace(',', '.');
  if (/^-/.test(s)) throw new Error(`${label} can't be negative.`);
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) throw new Error(`${label} needs to be a number.`);
  const n = Number(s);
  if (n > MAX) throw new Error(`${label} is too large.`);
  return n;
}

export const macroEnergy = (v) => NUTRIENTS.reduce((sum, k) => sum + (v[k] ?? 0) * FACTORS[k], 0);

// Compares the energy on a label with 4-4-9-7. Values are for the same amount of food.
export function crossCheck(kcal, macros) {
  const blank = ['carbs', 'protein', 'fat'].filter((k) => macros[k] == null);
  if (kcal == null || blank.length) return { status: 'skipped', blank, noEnergy: kcal == null };
  const estimate = macroEnergy(macros), diff = kcal - estimate, big = Math.max(kcal, estimate);
  const near = (a, b) => b > 0 && Math.abs(a - b) / b < 0.15;
  let status = Math.abs(diff) <= Math.max(10, big * 0.2) ? 'close' : 'differs';
  if (status === 'differs' && near(kcal, estimate * KJ_PER_KCAL)) status = 'maybe-kj';
  if (status === 'differs' && near(kcal * KJ_PER_KCAL, estimate)) status = 'maybe-kcal';
  return { status, estimate, diff };
}

// raw: strings straight from the form. Returns totals for the amount used.
export function ingredient(raw) {
  const g = (k, label) => parseNumber(raw[k], label);
  const per100 = raw.basis !== 'serving';
  const serving = g('serving', 'Serving size'), amount = g('amount', 'Amount used');
  const macros = Object.fromEntries(NUTRIENTS.map((k) => [k, g(k, k[0].toUpperCase() + k.slice(1))]));
  const typed = g('energy', 'Energy');
  const kcal = typed == null ? null : raw.unit === 'kJ' ? kjToKcal(typed) : typed;
  if (kcal == null && NUTRIENTS.every((k) => macros[k] == null)) return { empty: true, touched: amount != null };
  const check = crossCheck(kcal, macros);
  const mass = NUTRIENTS.reduce((a, k) => a + (macros[k] ?? 0), 0);
  const limit = per100 ? 100 : serving;
  const heavy = !!limit && mass > limit * 1.02 + (per100 ? 0 : 1);
  if (amount == null) return { check, heavy, needs: 'Enter the amount used.' };
  const inServings = raw.amountUnit === 'serving';
  if (inServings === per100 && !serving) return { check, heavy, needs: 'Enter the serving size in grams to convert between grams and servings.' };
  const factor = per100 ? (inServings ? amount * serving : amount) / 100 : inServings ? amount : amount / serving;
  const estimated = kcal == null;
  const total = { kcal: (estimated ? macroEnergy(macros) : kcal) * factor };
  for (const k of NUTRIENTS) total[k] = (macros[k] ?? 0) * factor;
  return { total, estimated, check, heavy, blank: ['carbs', 'protein', 'fat'].filter((k) => macros[k] == null) };
}

export function recipe(raws, portionsText, weightText) {
  const portions = parseNumber(portionsText, 'Portions') ?? 1;
  if (portions <= 0) throw new Error('Portions must be more than zero.');
  const weight = parseNumber(weightText, 'Finished weight');
  if (weight === 0) throw new Error('Finished weight must be more than zero.');
  const whole = { kcal: 0, carbs: 0, protein: 0, fat: 0, alcohol: 0 };
  const items = raws.map((r) => { try { return ingredient(r); } catch (e) { return { error: e.message }; } });
  for (const i of items) if (i.total) for (const k in whole) whole[k] += i.total[k];
  const scale = (d) => Object.fromEntries(Object.entries(whole).map(([k, v]) => [k, v / d]));
  return { items, whole, portion: scale(portions), per100: weight ? scale(weight / 100) : null, portions, counted: items.filter((i) => i.total).length };
}

export const fmtEnergy = (n) => Math.round(n).toLocaleString('en-US');
export const fmtGrams = (n) => (n > 0 && n < 0.05 ? '<0.1' : (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString('en-US')) + ' g';
