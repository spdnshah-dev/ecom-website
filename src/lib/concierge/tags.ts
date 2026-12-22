import { allProducts, type Product } from "@/lib/catalog";
import { normalizeSpecs, weightKg, type NormalizedSpecs } from "./normalize";

/**
 * Use-case tags, derived by fixed rules from each product's own data.
 * A tag is added only when the data supports it; a missing value never earns
 * a tag (for example, a laptop with no weight listed is never thin_and_light).
 *
 * - gaming: a laptop whose normalized has_dedicated_gpu is true (a listed
 *   NVIDIA, GeForce, RTX or Radeon RX graphics part).
 * - thin_and_light: weight is listed and is at most 1.5 kg for a laptop,
 *   550 g for a tablet or 190 g for a phone.
 * - budget: in the cheapest third of its category by selling price.
 * - premium: in the most expensive third of its category by selling price.
 *   Thirds are floor(count / 3) products, so 4 of each category's 12.
 * - high_refresh_display: listed refresh rate of 120 Hz or more.
 * - large_battery: listed capacity of at least 6,000 mAh for a phone,
 *   10,000 mAh for a tablet or 70 Wh for a laptop.
 * - fast_charging: listed wired charging of 65 W or more.
 * - water_resistant: a phone with IP68 or IP69 listed.
 * - stylus: a tablet whose specs or notes say it supports a stylus.
 */
export const USE_CASES = [
  "gaming",
  "thin_and_light",
  "budget",
  "premium",
  "high_refresh_display",
  "large_battery",
  "fast_charging",
  "water_resistant",
  "stylus",
] as const;

export type UseCase = (typeof USE_CASES)[number];

/** One plain sentence per tag, for the agent to explain why a product carries it. */
export const USE_CASE_RULES: Record<UseCase, string> = {
  gaming: "Laptop with a dedicated graphics card listed.",
  thin_and_light: "Weight is listed and is at most 1.5 kilograms for a laptop, 550 grams for a tablet or 190 grams for a phone.",
  budget: "In the cheapest third of its category by price.",
  premium: "In the most expensive third of its category by price.",
  high_refresh_display: "Display refresh rate of 120 hertz or more is listed.",
  large_battery: "Battery of at least 6,000 milliamp hours for a phone, 10,000 for a tablet, or 70 watt hours for a laptop.",
  fast_charging: "Wired charging of 65 watts or more is listed.",
  water_resistant: "Phone with an IP68 or IP69 rating listed.",
  stylus: "Tablet whose listing says it supports a stylus.",
};

const LIGHT_KG: Record<string, number> = { laptops: 1.5, tablets: 0.55, mobiles: 0.19 };
const LARGE_BATTERY: Record<string, { value: number; unit: "mAh" | "Wh" }> = {
  mobiles: { value: 6000, unit: "mAh" },
  tablets: { value: 10000, unit: "mAh" },
  laptops: { value: 70, unit: "Wh" },
};

/** Price rank thirds per category, computed once from the catalogue. */
function priceBands(): Map<string, "budget" | "premium"> {
  const bands = new Map<string, "budget" | "premium">();
  const byCategory = Map.groupBy(allProducts, (p) => p.category);
  for (const products of byCategory.values()) {
    const sorted = [...products].sort((a, b) => a.price_inr - b.price_inr);
    const third = Math.floor(sorted.length / 3);
    sorted.slice(0, third).forEach((p) => bands.set(p.id, "budget"));
    sorted.slice(sorted.length - third).forEach((p) => bands.set(p.id, "premium"));
  }
  return bands;
}

const BANDS = priceBands();

export function tagsFor(product: Product, specs: NormalizedSpecs = normalizeSpecs(product)): UseCase[] {
  const tags: UseCase[] = [];
  const { category } = product;

  if (category === "laptops" && specs.has_dedicated_gpu === true) tags.push("gaming");

  const kg = weightKg(specs.weight);
  if (kg !== null && LIGHT_KG[category] !== undefined && kg <= LIGHT_KG[category]) tags.push("thin_and_light");

  const band = BANDS.get(product.id);
  if (band) tags.push(band);

  if (specs.refresh_rate_hz !== null && specs.refresh_rate_hz >= 120) tags.push("high_refresh_display");

  const big = LARGE_BATTERY[category];
  if (specs.battery && big && specs.battery.unit === big.unit && specs.battery.value >= big.value) {
    tags.push("large_battery");
  }

  if (specs.charging_watts !== null && specs.charging_watts >= 65) tags.push("fast_charging");

  if (category === "mobiles" && specs.ip_rating && /IP6[89]/.test(specs.ip_rating)) tags.push("water_resistant");

  if (category === "tablets" && specs.stylus_support === true) tags.push("stylus");

  return tags;
}
