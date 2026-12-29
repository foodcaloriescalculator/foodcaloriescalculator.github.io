# foodcaloriescalculator

A food label and recipe calculator. Copy the numbers from each label, enter how much you used, and get totals for the whole recipe and for each portion.

**Use it: https://foodcaloriescalculator.github.io**

- Labels per 100 g (or 100 ml) or per serving, amounts in grams or servings
- Energy in kcal or kJ, with a converter (1 kcal = 4.184 kJ)
- Totals per portion, per recipe, and per 100 g if you weigh the finished dish
- Label check: compares the printed energy with carbs x 4, protein x 4, fat x 9 and alcohol x 7
- Spots a likely mix-up of kJ and kcal
- Says which values were blank and counted as 0
- Saved in your browser only

## Limits

- There is no food database. You enter the values from your own labels.
- A failed label check is a prompt to reread the numbers, not proof of an error. Fiber, some sweeteners and rounding cause real gaps.
- Changes from cooking, other than the finished weight you enter, are not modelled.
- It gives no dietary advice, targets or goals.

## Develop

```sh
npm test        # needs Node 20 or later
npm start       # http://localhost:8000
```

The maths is in `core.js`, a plain ES module with no page code.

## License

MIT
