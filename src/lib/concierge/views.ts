import {
  CATALOG_AS_OF,
  allProducts,
  discountPercent,
  getCategory,
  type Product,
} from "@/lib/catalog";
import { normalizeSpecs, type NormalizedSpecs } from "./normalize";
import { spokenDate, spokenName, spokenNumber, spokenRupees, speakable, wordCount } from "./speech";
import { tagsFor, type UseCase } from "./tags";

/** Shapes the concierge returns for a product: compact cards and full details. */

export const AS_OF = CATALOG_AS_OF;
export const AS_OF_SPOKEN = spokenDate(CATALOG_AS_OF);
export const PRICE_CAVEAT = `Prices were collected from search results on ${AS_OF_SPOKEN} and may be out of date.`;

export type PriceBlock = {
  price_inr: number;
  mrp_inr: number;
  discount_percent: number;
  /** "no discount" or "17 percent off". Never "0 percent off". */
  discount: string;
  saving_inr: number;
  as_of: string;
  as_of_spoken: string;
};

export function priceBlock(p: Product): PriceBlock {
  const pct = discountPercent(p);
  return {
    price_inr: p.price_inr,
    mrp_inr: p.mrp_inr,
    discount_percent: pct,
    discount: pct > 0 ? `${pct} percent off` : "no discount",
    saving_inr: Math.max(0, p.mrp_inr - p.price_inr),
    as_of: AS_OF,
    as_of_spoken: AS_OF_SPOKEN,
  };
}

/** "82,900 rupees, no discount" or "137,490 rupees, 29 percent off the list price of 192,390". */
export function spokenPrice(p: Product): string {
  const { discount_percent, discount } = priceBlock(p);
  return discount_percent > 0
    ? `${spokenRupees(p.price_inr)}, ${discount} the list price of ${spokenNumber(p.mrp_inr)}`
    : `${spokenRupees(p.price_inr)}, ${discount}`;
}

export function productUrl(origin: string, id: string): string {
  return `${origin.replace(/\/$/, "")}/p/${id}`;
}

export type ImageInfo = { exact_model: boolean; note: string };

export function imageInfo(p: Product): ImageInfo {
  if (!p.image.url) return { exact_model: false, note: "The site has no photo of this product." };
  return p.image.exact_model
    ? { exact_model: true, note: "The site's photo shows this exact model." }
    : {
        exact_model: false,
        note: "The site's photo is a representative image, not this exact model. Do not describe the photo as the actual device.",
      };
}

/** "a" or "an" as the word is spoken: "an 11 inch", "an 8 gigabyte", "an A19 chip", "a 6.3 inch". */
function article(word: string): string {
  if (/^(8|11|18)(?!\d)|^8\d{1,2}(?!\d)|^8,?\d{3}(?!\d)|^18,?\d{3}(?!\d)|^11,?\d{3}(?!\d)/.test(word)) return "an";
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

const firstClause = (s: string) => s.split(/[,(]/)[0].replace(/\s+with\s+.*$/i, "").trim();

/** Short spoken phrases for the most useful facts, in priority order per category. */
function featurePhrases(p: Product, s: NormalizedSpecs): string[] {
  const display =
    s.display_size_inches !== null
      ? `${article(String(s.display_size_inches))} ${s.display_size_inches} inch${s.display_type ? ` ${s.display_type}` : ""} display${
          s.refresh_rate_hz ? ` at ${s.refresh_rate_hz} hertz` : ""
        }`
      : null;
  const chipName = s.processor ? firstClause(s.processor) : null;
  const chip = chipName
    ? `${article(chipName)} ${chipName}${/\bchip\b/i.test(chipName) ? "" : " processor"}`
    : null;
  const memory =
    s.ram_gb !== null && s.storage_gb !== null
      ? `${s.ram_gb} gigabytes of RAM with ${capacity(s.storage_gb)} of storage`
      : s.ram_gb !== null
        ? `${s.ram_gb} gigabytes of RAM`
        : s.storage_gb !== null
          ? `${capacity(s.storage_gb)} of storage`
          : null;
  const battery = s.battery
    ? `${article(String(s.battery.value))} ${spokenNumber(s.battery.value)} ${s.battery.unit === "mAh" ? "milliamp hour" : "watt hour"} battery`
    : null;
  const camera = s.main_camera_mp ? `${article(String(s.main_camera_mp))} ${s.main_camera_mp} megapixel main camera` : null;
  const gpu = s.has_dedicated_gpu && s.graphics ? firstClause(s.graphics).replace(/\s+\d+GB.*$/i, "") + " graphics" : null;

  const order: Record<string, (string | null)[]> = {
    mobiles: [display, chip, memory, battery, camera],
    laptops: [chip, gpu, memory, display],
    tablets: [display, chip, memory, battery],
  };
  return (order[p.category] ?? [display, chip, memory]).filter((x): x is string => Boolean(x)).map(speakable);
}

const capacity = (gb: number) => (gb >= 1024 && gb % 1024 === 0 ? `${gb / 1024} terabyte` : `${gb} gigabytes`);

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

const MAX_SUMMARY_WORDS = 35;

/** One or two plain sentences, at most 35 words, safe for text-to-speech. */
export function spokenSummary(p: Product, s: NormalizedSpecs = normalizeSpecs(p)): string {
  const name = spokenName(p);
  const price = `It costs ${speakable(spokenPrice(p))}.`;
  const features = featurePhrases(p, s);
  for (let n = Math.min(3, features.length); n >= 0; n--) {
    const first = n ? `The ${name} has ${joinList(features.slice(0, n))}.` : `The ${name}.`;
    const text = `${first} ${price}`;
    if (wordCount(text) <= MAX_SUMMARY_WORDS) return text;
  }
  return price;
}

/** Two or three short spec strings for a search card. */
export function headlineSpecs(p: Product, s: NormalizedSpecs = normalizeSpecs(p)): string[] {
  return featurePhrases(p, s)
    .slice(0, 3)
    .map((f) => f.replace(/^an? /, ""));
}

export type ProductCard = {
  id: string;
  name: string;
  spoken_name: string;
  brand: string;
  category: string;
  price: PriceBlock;
  spoken_summary: string;
  headline_specs: string[];
  tags: UseCase[];
  url: string;
  image: ImageInfo;
};

export function productCard(p: Product, origin: string): ProductCard {
  const specs = normalizeSpecs(p);
  return {
    id: p.id,
    name: p.name,
    spoken_name: spokenName(p),
    brand: p.brand,
    category: p.category,
    price: priceBlock(p),
    spoken_summary: spokenSummary(p, specs),
    headline_specs: headlineSpecs(p, specs),
    tags: tagsFor(p, specs),
    url: productUrl(origin, p.id),
    image: imageInfo(p),
  };
}

/** Facts the catalogue does not hold. The agent must say it doesn't know rather than guess. */
const NOT_AVAILABLE_FIELDS = {
  stock_availability: "stock or availability",
  ratings_and_reviews: "ratings or reviews",
  warranty: "warranty terms",
  returns: "the returns policy",
  delivery_time: "delivery times",
  emi_and_bank_offers: "EMI or bank offers",
  colour_and_storage_variants: "other colours or storage variants on sale",
  box_contents: "what comes in the box",
} as const;

export type NotAvailable = { value: "not available"; note: string };

export function notAvailableFields(): Record<keyof typeof NOT_AVAILABLE_FIELDS, NotAvailable> {
  return Object.fromEntries(
    Object.entries(NOT_AVAILABLE_FIELDS).map(([key, what]) => [
      key,
      {
        value: "not available",
        note: `Shopkart's catalogue has no information on ${what}. Say you don't have that information; do not guess.`,
      },
    ]),
  ) as Record<keyof typeof NOT_AVAILABLE_FIELDS, NotAvailable>;
}

export const DELIVERY = {
  free_delivery: true,
  note: "Free delivery on every order, with no minimum, as stated on the site. Delivery times are not available.",
};

/** Other products in the same category whose price is closest to this one. */
export function alternatives(p: Product, count = 3): Product[] {
  return allProducts
    .filter((o) => o.category === p.category && o.id !== p.id)
    .sort((a, b) => Math.abs(a.price_inr - p.price_inr) - Math.abs(b.price_inr - p.price_inr))
    .slice(0, count);
}

export function categoryName(slug: string): string {
  return getCategory(slug)?.name ?? slug;
}

/** Singular spoken category noun. */
export function categoryNoun(slug: string): string {
  return ({ mobiles: "phone", laptops: "laptop", tablets: "tablet" } as Record<string, string>)[slug] ?? "product";
}
