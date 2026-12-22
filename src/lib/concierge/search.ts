import { allProducts, discountPercent, type Product } from "@/lib/catalog";
import {
  CATEGORY_SLUGS,
  SORTS,
  brandsIn,
  matchBrands,
  parseCategory,
  parseSort,
  parseUseCase,
  type Sort,
} from "./filters";
import { normalizeSpecs } from "./normalize";
import { tokenize, tokenMatches } from "./resolve";
import { failure, success, type ToolOutcome } from "./result";
import { spokenName, spokenRupees } from "./speech";
import { USE_CASES, tagsFor, type UseCase } from "./tags";
import { AS_OF, AS_OF_SPOKEN, PRICE_CAVEAT, categoryNoun, productCard, spokenPrice } from "./views";

export type SearchInput = {
  query?: string | null;
  category?: string | null;
  brand?: string | null;
  min_price?: number | null;
  max_price?: number | null;
  use_case?: string | null;
  min_ram_gb?: number | null;
  min_storage_gb?: number | null;
  sort?: string | null;
  limit?: number | null;
};

export const DEFAULT_LIMIT = 5;
export const MAX_LIMIT = 10;

// Filler words in spoken requests that say nothing about the product.
const QUERY_FILLER = new Set([
  "i", "want", "need", "looking", "look", "for", "with", "something", "some", "any", "buy", "get",
  "good", "best", "great", "nice", "decent", "that", "has", "have", "is", "in", "on", "to", "which",
  "what", "do", "you", "sell", "under", "below", "above", "over", "less", "more", "than", "around",
  "rupees", "rs", "inr", "lakh", "lakhs", "thousand", "k", "price", "priced", "can", "it", "my", "one",
]);

/** Words the visitor might use for a tag, added to each tagged product's searchable text. */
const TAG_WORDS: Record<UseCase, string> = {
  gaming: "gaming gamer games",
  thin_and_light: "thin light lightweight portable",
  budget: "budget cheap affordable value",
  premium: "premium flagship",
  high_refresh_display: "smooth high refresh",
  large_battery: "large big battery long",
  fast_charging: "fast charging quick",
  water_resistant: "water resistant waterproof",
  stylus: "stylus pen pencil drawing",
};

const CATEGORY_WORDS: Record<string, string> = {
  mobiles: "mobile mobiles phone phones smartphone",
  laptops: "laptop laptops notebook computer",
  tablets: "tablet tablets tab",
};

const HAYSTACK = new Map(
  allProducts.map((p) => {
    const text = [
      p.brand,
      p.name,
      CATEGORY_WORDS[p.category] ?? p.category,
      ...p.specs.map((s) => `${s.label} ${s.value}`),
      ...tagsFor(p).map((t) => TAG_WORDS[t]),
    ].join(" ");
    return [p.id, tokenize(text)];
  }),
);

function queryTokens(query: string): string[] {
  return tokenize(query, { spoken: true }).filter((t) => !QUERY_FILLER.has(t));
}

/** Query words this product's text does not contain. */
function missingWords(p: Product, words: string[]): string[] {
  const hay = HAYSTACK.get(p.id) ?? [];
  // A longer prefix than name resolution uses, so "pro" doesn't match "processor".
  return words.filter((w) => !hay.some((h) => tokenMatches(w, h, 5)));
}

type Filters = {
  words: string[];
  category: string | null;
  brands: string[] | null;
  brandInput: string | null;
  min_price: number | null;
  max_price: number | null;
  use_case: UseCase | null;
  min_ram_gb: number | null;
  min_storage_gb: number | null;
};

/** Plain-sentence reasons a product fails the filters. Empty means it matches. */
function mismatches(p: Product, f: Filters): string[] {
  const out: string[] = [];
  const specs = normalizeSpecs(p);
  if (f.category && p.category !== f.category) out.push(`it is a ${categoryNoun(p.category)}, not a ${categoryNoun(f.category)}`);
  if (f.brands && !f.brands.includes(p.brand)) out.push(`it is made by ${p.brand}, not ${f.brandInput}`);
  if (f.min_price !== null && p.price_inr < f.min_price)
    out.push(`it costs ${spokenRupees(p.price_inr)}, below your minimum of ${spokenRupees(f.min_price)}`);
  if (f.max_price !== null && p.price_inr > f.max_price)
    out.push(`it costs ${spokenRupees(p.price_inr)}, above your maximum of ${spokenRupees(f.max_price)}`);
  if (f.use_case && !tagsFor(p, specs).includes(f.use_case))
    out.push(`its listing does not support the ${f.use_case.replace(/_/g, " ")} tag`);
  if (f.min_ram_gb !== null) {
    if (specs.ram_gb === null) out.push("its RAM is not listed");
    else if (specs.ram_gb < f.min_ram_gb) out.push(`it has ${specs.ram_gb} gigabytes of RAM, below ${f.min_ram_gb}`);
  }
  if (f.min_storage_gb !== null) {
    if (specs.storage_gb === null) out.push("its storage is not listed");
    else if (specs.storage_gb < f.min_storage_gb)
      out.push(`it has ${specs.storage_gb} gigabytes of storage, below ${f.min_storage_gb}`);
  }
  if (f.words.length) {
    const missing = missingWords(p, f.words);
    if (missing.length) out.push(`its listing doesn't mention ${missing.join(", ")}`);
  }
  return out;
}

function sortProducts(products: Product[], sort: Sort | null, words: string[]): Product[] {
  const byPrice = (a: Product, b: Product) => a.price_inr - b.price_inr;
  const list = [...products];
  if (sort === "price_desc") return list.sort((a, b) => b.price_inr - a.price_inr);
  if (sort === "discount") return list.sort((a, b) => discountPercent(b) - discountPercent(a) || byPrice(a, b));
  if (sort === "price_asc" || !words.length) return list.sort(byPrice);
  // Relevance: products whose name holds more of the query words come first.
  const nameHits = (p: Product) => {
    const name = tokenize(`${p.brand} ${p.name}`);
    return words.filter((w) => name.some((t) => tokenMatches(w, t))).length;
  };
  return list.sort((a, b) => nameHits(b) - nameHits(a) || byPrice(a, b));
}

const SORT_PHRASE: Record<Sort, string> = {
  price_asc: "cheapest first",
  price_desc: "most expensive first",
  discount: "biggest discount first",
};

function badNumber(name: string, v: number | null | undefined): string | null {
  if (v === null || v === undefined) return null;
  return Number.isFinite(v) && v >= 0 ? null : `${name} must be a positive number of ${name.includes("price") ? "rupees" : "gigabytes"}.`;
}

export function searchCatalog(input: SearchInput, origin: string): ToolOutcome {
  // Validate every input first, so the agent can fix them all in one retry.
  const errors: string[] = [];

  const category = input.category ? parseCategory(input.category) : null;
  if (input.category && !category) errors.push(`Category "${input.category}" is not valid. Use one of: ${CATEGORY_SLUGS.join(", ")}.`);

  let brands: string[] | null = null;
  if (input.brand) {
    brands = matchBrands(input.brand, category);
    if (!brands.length) {
      errors.push(
        `Brand "${input.brand}" is not sold${category ? ` in ${category}` : ""}. Brands available: ${brandsIn(category).join(", ")}.`,
      );
    }
  }

  const use_case = input.use_case ? parseUseCase(input.use_case) : null;
  if (input.use_case && !use_case) errors.push(`Use case "${input.use_case}" is not valid. Use one of: ${USE_CASES.join(", ")}.`);

  const sort = input.sort ? parseSort(input.sort) : null;
  if (input.sort && !sort) errors.push(`Sort "${input.sort}" is not valid. Use one of: ${SORTS.join(", ")}.`);

  for (const [name, v] of [
    ["min_price", input.min_price],
    ["max_price", input.max_price],
    ["min_ram_gb", input.min_ram_gb],
    ["min_storage_gb", input.min_storage_gb],
  ] as const) {
    const e = badNumber(name, v);
    if (e) errors.push(e);
  }
  const min_price = input.min_price ?? null;
  const max_price = input.max_price ?? null;
  if (min_price !== null && max_price !== null && min_price > max_price) {
    errors.push(`min_price ${min_price} is above max_price ${max_price}. Swap them or remove one.`);
  }

  if (input.limit !== null && input.limit !== undefined && (!Number.isInteger(input.limit) || input.limit < 1)) {
    errors.push(`limit must be a whole number from 1 to ${MAX_LIMIT}.`);
  }
  if (errors.length) return failure(errors.join(" "));

  const limit = Math.min(input.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const filters: Filters = {
    words: input.query ? queryTokens(input.query) : [],
    category,
    brands,
    brandInput: input.brand ?? null,
    min_price,
    max_price,
    use_case,
    min_ram_gb: input.min_ram_gb ?? null,
    min_storage_gb: input.min_storage_gb ?? null,
  };

  const evaluated = allProducts.map((p) => ({ product: p, reasons: mismatches(p, filters) }));
  const matches = sortProducts(
    evaluated.filter((e) => !e.reasons.length).map((e) => e.product),
    sort,
    filters.words,
  );
  const applied = {
    query: input.query ?? null,
    query_words_used: filters.words,
    category,
    brands,
    min_price,
    max_price,
    use_case,
    min_ram_gb: filters.min_ram_gb,
    min_storage_gb: filters.min_storage_gb,
    sort: sort ?? (filters.words.length ? "relevance" : "price_asc"),
    limit,
  };

  if (matches.length) {
    const shown = matches.slice(0, limit);
    const order = sort ? SORT_PHRASE[sort] : filters.words.length ? "best match first" : "cheapest first";
    const text = [
      `Found ${matches.length} matching ${matches.length === 1 ? "product" : "products"}${matches.length > shown.length ? `, here are ${shown.length}` : ""}, ${order}.`,
      ...shown.map((p, i) => `${i + 1}. ${spokenName(p)}, ${spokenPrice(p)}.`),
      `Prices as of ${AS_OF_SPOKEN}.`,
    ].join(" ");
    return success(text, {
      total_matches: matches.length,
      returned: shown.length,
      results: shown.map((p) => productCard(p, origin)),
      filters: applied,
      as_of: AS_OF,
      price_caveat: PRICE_CAVEAT,
    });
  }

  // Nothing matches: offer the products that miss by the fewest constraints.
  const target = max_price ?? min_price;
  const closest = evaluated
    .sort(
      (a, b) =>
        a.reasons.length - b.reasons.length ||
        (target !== null ? Math.abs(a.product.price_inr - target) - Math.abs(b.product.price_inr - target) : 0) ||
        a.product.price_inr - b.product.price_inr,
    )
    .slice(0, 3);

  const text = [
    "Nothing in the catalogue matches all of that.",
    "The closest options are:",
    ...closest.map((c, i) => `${i + 1}. ${spokenName(c.product)}, ${spokenPrice(c.product)}, but ${c.reasons.join(" and ")}.`),
    `Prices as of ${AS_OF_SPOKEN}.`,
  ].join(" ");
  return success(text, {
    total_matches: 0,
    returned: 0,
    results: [],
    closest_matches: closest.map((c) => ({ ...productCard(c.product, origin), differs_because: c.reasons })),
    filters: applied,
    as_of: AS_OF,
    price_caveat: PRICE_CAVEAT,
  });
}
