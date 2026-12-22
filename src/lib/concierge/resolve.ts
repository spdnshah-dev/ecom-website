import { allProducts, getProduct, type Product } from "@/lib/catalog";

/**
 * Resolves product references that arrive from speech recognition:
 * "iphone seventeen", "galaxy s25", "the legion", "one plus thirteen".
 * Case-insensitive, tolerant of missing words and small misspellings.
 */

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

// Brand and product words that speech recognisers often split in two.
const JOINS: [RegExp, string][] = [
  [/\bone\s+plus\b/g, "oneplus"],
  [/\bi\s+phone\b/g, "iphone"],
  [/\bi\s+pad\b/g, "ipad"],
  [/\bmac\s+book\b/g, "macbook"],
  [/\breal\s+me\b/g, "realme"],
  [/\bi\s*q\s*o\s*o\b/g, "iqoo"],
  [/\bzen\s+book\b/g, "zenbook"],
  [/\bidea\s+pad\b/g, "ideapad"],
  [/\bomni\s+book\b/g, "omnibook"],
  [/\bx\s+p\s+s\b/g, "xps"],
  [/\br\s+o\s+g\b/g, "rog"],
  [/\bm\s+s\s+i\b/g, "msi"],
  [/\bh\s+p\b/g, "hp"],
];

const STOPWORDS = new Set([
  "the", "a", "an", "of", "and", "please", "show", "me", "tell", "about", "model", "new",
]);

/** Converts runs of number words to digits: "fifty six" -> "56", "seventeen" -> "17". */
function numberWords(tokens: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t in TENS) {
      const next = tokens[i + 1];
      if (next && next in UNITS && UNITS[next] < 10) {
        out.push(String(TENS[t] + UNITS[next]));
        i++;
      } else out.push(String(TENS[t]));
    } else if (t in UNITS) out.push(String(UNITS[t]));
    else out.push(t);
  }
  return out;
}

/** Lower-cases, spells "+" as "plus", splits letter-digit boundaries ("s25" -> "s 25"). */
export function tokenize(text: string, { spoken = false } = {}): string[] {
  let s = text.toLowerCase().replace(/\+/g, " plus ").replace(/[^a-z0-9.\s]/g, " ");
  for (const [re, joined] of JOINS) s = s.replace(re, joined);
  let tokens = s.split(/\s+/).filter(Boolean);
  if (spoken) tokens = numberWords(tokens);
  return tokens
    .flatMap((t) => t.replace(/\.$/, "").split(/(?<=[a-z])(?=\d)|(?<=\d)(?=[a-z])/))
    .filter((t) => t && !STOPWORDS.has(t));
}

/** Optimal string alignment distance (Levenshtein plus adjacent transpositions). */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

const isNumber = (t: string) => /^\d+(\.\d+)?$/.test(t);

/** Whether a spoken token matches a catalogue token. Numbers must match exactly. */
export function tokenMatches(query: string, target: string, minPrefix = 3): boolean {
  if (query === target) return true;
  if (isNumber(query) || isNumber(target)) return false;
  if (query.length >= minPrefix && target.startsWith(query)) return true;
  if (query.length < 4) return false;
  return editDistance(query, target) <= (query.length >= 7 ? 2 : 1);
}

type Indexed = { product: Product; tokens: string[] };

const INDEX: Indexed[] = allProducts.map((product) => ({
  product,
  tokens: tokenize(`${product.brand} ${product.name}`),
}));

type Scored = { product: Product; score: number; missedNumbers: number; matched: number; total: number };

function score(query: string[], entry: Indexed): Scored {
  let matched = 0;
  let fuzzy = 0;
  let missedNumbers = 0;
  let adjacency = 0;
  let prev = -2;
  for (const q of query) {
    // An exact token beats a fuzzy one, so "ipad" prefers iPads over OnePlus "pad".
    const exact = entry.tokens.indexOf(q);
    const at = exact >= 0 ? exact : entry.tokens.findIndex((t) => tokenMatches(q, t));
    if (at >= 0) {
      matched++;
      if (exact < 0) fuzzy++;
      if (at === prev + 1) adjacency++;
      prev = at;
    } else {
      if (isNumber(q)) missedNumbers++;
      prev = -2;
    }
  }
  // Numbers carry the model ("s25" vs "s24"), so they weigh double.
  const numberHits = query.filter((q) => isNumber(q) && entry.tokens.includes(q)).length;
  return {
    product: entry.product,
    score: matched - fuzzy * 0.25 + numberHits + adjacency * 0.5,
    missedNumbers,
    matched,
    total: query.length,
  };
}

export type Resolution =
  | { status: "found"; product: Product }
  | { status: "ambiguous"; candidates: Product[] }
  | { status: "not_found"; nearest: Product[] };

/** Resolves an id or a spoken name to one product, a list of candidates, or the nearest names. */
export function resolveProduct(input: string): Resolution {
  const raw = input.trim();
  const byId = getProduct(raw) ?? getProduct(raw.toLowerCase());
  if (byId) return { status: "found", product: byId };

  const query = tokenize(raw, { spoken: true });
  if (!query.length) return { status: "not_found", nearest: nearestNames(raw) };

  const scored = INDEX.map((e) => score(query, e));
  // A candidate must match every number spoken and at least half of all words.
  const viable = scored
    .filter((s) => s.missedNumbers === 0 && s.matched > 0 && s.matched >= Math.ceil(s.total / 2))
    .sort((a, b) => b.score - a.score);

  if (!viable.length) return { status: "not_found", nearest: nearestNames(raw) };

  const best = viable[0].score;
  const top = viable.filter((s) => s.score === best);
  if (top.length === 1) return { status: "found", product: top[0].product };
  return { status: "ambiguous", candidates: top.slice(0, 6).map((s) => s.product) };
}

/** Up to three products whose names are closest to the input, for "did you mean". */
export function nearestNames(input: string, count = 3): Product[] {
  const query = tokenize(input, { spoken: true });
  const grams = trigrams(query.join(" "));
  return INDEX.map((e) => {
    const s = score(query, e);
    const sim = dice(grams, trigrams(e.tokens.join(" ")));
    return { product: e.product, rank: s.matched * 2 + sim };
  })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, count)
    .map((r) => r.product);
}

function trigrams(s: string): Set<string> {
  const padded = `  ${s} `;
  const out = new Set<string>();
  for (let i = 0; i < padded.length - 2; i++) out.add(padded.slice(i, i + 3));
  return out;
}

function dice(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let common = 0;
  for (const g of a) if (b.has(g)) common++;
  return (2 * common) / (a.size + b.size);
}
