import type { GroceryCategory } from '../types';

/** Recipe lookups are case- and space-insensitive. */
export const dishKey = (dish: string) => dish.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Own-property lookup: a dish named "constructor" or "toString" must not read
 * Object.prototype members as if they were ingredient lists.
 */
export function recipeFor(recipes: Record<string, string[]>, dish: string): string[] {
  const key = dishKey(dish);
  const list = Object.hasOwn(recipes, key) ? recipes[key] : undefined;
  return Array.isArray(list) ? list : [];
}

const KEYWORDS: [GroceryCategory, RegExp][] = [
  ['Frozen', /\b(frozen|ice cream)\b/i],
  ['Household', /\b(soap|detergent|tissue|towel|foil|wrap|bags?|sponge|cleaner)\b/i],
  ['Dairy', /\b(milk|curd|yogurt|yoghurt|cheese|feta|mozzarella|parmesan|butter|ghee|cream)\b/i],
  ['Protein', /\b(paneer|eggs?|chicken|fish|tofu|tempeh|mutton|prawns?|beef)\b/i],
  [
    'Produce',
    /\b(spinach|palak|tomato(es)?|onions?|garlic|ginger|lemons?|limes?|cucumber|carrots?|peppers?|zucchini|mushrooms?|lettuce|coriander|chillies|curry leaves|drumsticks?|pumpkin|avocados?|bananas?|apples?|berries|pomegranate|potato(es)?|herbs?|fruit|veg)/i,
  ],
];

export function guessCategory(name: string): GroceryCategory {
  for (const [cat, re] of KEYWORDS) if (re.test(name)) return cat;
  return 'Pantry';
}

/** "2 avocados" → { qty: '2', name: 'Avocados' }; "Milk 1 L" stays as typed. */
export function parseGroceryLine(raw: string): { name: string; qty: string } {
  const text = raw.trim();
  // Linear-time pattern: the old `\s*…\s+(.+)$` backtracked cubically on long runs of spaces.
  const m = text.match(/^(\d+(?:[.,]\d+)?(?:\s?(?:kg|g|l|ml|x|pcs|dozen)\b)?)\s+(\S[\s\S]*)$/i);
  const qty = m ? m[1] : '';
  const name = m ? m[2] : text;
  return { qty, name: name.charAt(0).toUpperCase() + name.slice(1) };
}

/** Split a pasted list on new lines or commas. */
export const splitIngredients = (text: string) =>
  text
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
