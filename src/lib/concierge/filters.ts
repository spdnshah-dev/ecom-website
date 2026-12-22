import { allProducts, categories } from "@/lib/catalog";
import { tokenize, tokenMatches } from "./resolve";
import { USE_CASES, type UseCase } from "./tags";

/** Validation of the loose inputs a voice agent sends: aliases in, canonical values out. */

const CATEGORY_ALIASES: Record<string, string[]> = {
  mobiles: ["mobile", "mobiles", "phone", "phones", "smartphone", "smartphones", "cell phone", "cellphone"],
  laptops: ["laptop", "laptops", "notebook", "notebooks", "computer", "computers"],
  tablets: ["tablet", "tablets", "tab", "tabs", "pad", "pads"],
};

export const CATEGORY_SLUGS = categories.map((c) => c.slug);

export function parseCategory(input: string): string | null {
  const s = input.trim().toLowerCase();
  if (CATEGORY_SLUGS.includes(s)) return s;
  for (const [slug, aliases] of Object.entries(CATEGORY_ALIASES)) if (aliases.includes(s)) return slug;
  return null;
}

export function brandsIn(category: string | null): string[] {
  return [...new Set(allProducts.filter((p) => !category || p.category === category).map((p) => p.brand))].sort();
}

/** Brands matching a spoken brand: "redmi" matches "Xiaomi (Redmi)", "xiaomi" matches both Xiaomi brands. */
export function matchBrands(input: string, category: string | null): string[] {
  const q = tokenize(input);
  if (!q.length) return [];
  return brandsIn(category).filter((b) => {
    const tokens = tokenize(b);
    return q.every((t) => tokens.some((bt) => tokenMatches(t, bt)));
  });
}

const USE_CASE_ALIASES: Record<string, UseCase> = {
  games: "gaming",
  gamer: "gaming",
  thin: "thin_and_light",
  light: "thin_and_light",
  lightweight: "thin_and_light",
  portable: "thin_and_light",
  thin_light: "thin_and_light",
  cheap: "budget",
  affordable: "budget",
  value: "budget",
  flagship: "premium",
  high_end: "premium",
  high_refresh: "high_refresh_display",
  high_refresh_rate: "high_refresh_display",
  smooth_display: "high_refresh_display",
  battery: "large_battery",
  big_battery: "large_battery",
  battery_life: "large_battery",
  long_battery: "large_battery",
  fast_charge: "fast_charging",
  quick_charging: "fast_charging",
  waterproof: "water_resistant",
  water_resistance: "water_resistant",
  pen: "stylus",
  pencil: "stylus",
  drawing: "stylus",
};

export function parseUseCase(input: string): UseCase | null {
  const s = input.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((USE_CASES as readonly string[]).includes(s)) return s as UseCase;
  return USE_CASE_ALIASES[s] ?? null;
}

export const SORTS = ["price_asc", "price_desc", "discount"] as const;
export type Sort = (typeof SORTS)[number];

export function parseSort(input: string): Sort | null {
  const s = input.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((SORTS as readonly string[]).includes(s)) return s as Sort;
  if (["cheapest", "low_to_high", "price_low_to_high", "lowest_price"].includes(s)) return "price_asc";
  if (["most_expensive", "high_to_low", "price_high_to_low", "highest_price"].includes(s)) return "price_desc";
  if (["discount_desc", "biggest_discount", "best_discount", "deals"].includes(s)) return "discount";
  return null;
}
