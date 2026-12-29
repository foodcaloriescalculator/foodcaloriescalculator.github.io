import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, crossCheck, ingredient, recipe, macroEnergy, kcalToKj, kjToKcal, fmtGrams } from '../core.js';
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const item = (o) => ({ basis: '100', unit: 'kcal', energy: '200', carbs: '20', protein: '10', fat: '8.9', alcohol: '', serving: '', amount: '50', amountUnit: 'g', ...o });

test('numbers: blanks, decimal commas, ambiguity and junk', () => {
  assert.equal(parseNumber(' '), null); assert.equal(parseNumber('2,5'), 2.5); assert.equal(parseNumber('0,125'), 0.125);
  assert.equal(parseNumber('.5'), 0.5); assert.equal(parseNumber('1,200.5'), 1200.5);
  assert.throws(() => parseNumber('1,200'), /1200 or 1.200/);
  for (const bad of ['-1', 'abc', '1e9', '1.2.3', '9999999', 'Infinity']) assert.throws(() => parseNumber(bad));
});
test('4-4-9-7 energy', () => assert.equal(macroEnergy({ carbs: 1, protein: 1, fat: 1, alcohol: 1 }), 24));
test('kcal and kJ convert both ways', () => { near(kcalToKj(100), 418.4); near(kjToKcal(418.4), 100); });
test('per 100 g label with grams and with servings', () => {
  near(ingredient(item()).total.kcal, 100);
  near(ingredient(item({ amount: '2', amountUnit: 'serving', serving: '30' })).total.kcal, 120);
});
test('per serving label with servings and with grams', () => {
  near(ingredient(item({ basis: 'serving', amount: '1.5', amountUnit: 'serving' })).total.carbs, 30);
  near(ingredient(item({ basis: 'serving', serving: '40', amount: '100' })).total.kcal, 500);
});
test('asks for serving size only when it is needed, never dividing by zero', () => {
  assert.match(ingredient(item({ basis: 'serving', amount: '100' })).needs, /serving size/);
  assert.match(ingredient(item({ basis: 'serving', serving: '0', amount: '100' })).needs, /serving size/);
  assert.match(ingredient(item({ amountUnit: 'serving' })).needs, /serving size/);
  assert.match(ingredient(item({ amount: '' })).needs, /amount/);
});
test('kJ labels are converted', () => near(ingredient(item({ energy: '836.8', unit: 'kJ', amount: '100' })).total.kcal, 200));
test('blank energy is estimated from the nutrients', () => {
  const r = ingredient(item({ energy: '', carbs: '10', protein: '5', fat: '2', amount: '100' }));
  assert.equal(r.estimated, true); near(r.total.kcal, 78);
});
test('cross-check finds typing slips', () => {
  const m = { carbs: 20, protein: 10, fat: 8.9, alcohol: null };
  assert.equal(crossCheck(200, m).status, 'close');
  assert.equal(crossCheck(840, m).status, 'maybe-kj');
  assert.equal(crossCheck(48, m).status, 'maybe-kcal');
  assert.equal(crossCheck(400, m).status, 'differs');
  assert.equal(crossCheck(0, { carbs: 0, protein: 0, fat: 0 }).status, 'close');
  assert.deepEqual(crossCheck(200, { ...m, fat: null }).blank, ['fat']);
});
test('flags nutrients heavier than the food', () => {
  assert.equal(ingredient(item({ carbs: '80', protein: '30' })).heavy, true);
  assert.equal(ingredient(item()).heavy, false);
});
test('recipe adds ingredients, splits portions and skips broken rows', () => {
  const r = recipe([item(), item({ amount: '150' }), item({ carbs: 'x' }), item({ energy: '', carbs: '', protein: '', fat: '' })], '4', '800');
  near(r.whole.kcal, 400); near(r.portion.kcal, 100); near(r.per100.kcal, 50);
  assert.equal(r.counted, 2); assert.match(r.items[2].error, /Carbs/); assert.equal(r.items[3].empty, true);
  assert.throws(() => recipe([], '0', '')); assert.throws(() => recipe([], '1', '0'));
  assert.equal(recipe([], '', '').portions, 1);
});
test('small amounts are not shown as zero', () => { assert.equal(fmtGrams(0.01), '<0.1 g'); assert.equal(fmtGrams(0), '0 g'); });
