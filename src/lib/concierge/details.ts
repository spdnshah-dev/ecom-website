import { type Product } from "@/lib/catalog";
import { normalizeSpecs } from "./normalize";
import { offersForProduct } from "./pricing";
import { resolveProduct } from "./resolve";
import { failure, success, type ToolOutcome } from "./result";
import { spokenName, spokenRupees, speakable } from "./speech";
import { USE_CASE_RULES, tagsFor } from "./tags";
import {
  AS_OF_SPOKEN,
  DELIVERY,
  PRICE_CAVEAT,
  alternatives,
  categoryName,
  imageInfo,
  notAvailableFields,
  priceBlock,
  productCard,
  productUrl,
  spokenPrice,
  spokenSummary,
} from "./views";

const candidateList = (ps: Product[]) => ps.map((p) => ({ id: p.id, name: p.name, spoken_name: spokenName(p) }));

/**
 * Resolves an id or spoken name, or returns the failure the agent should act on:
 * the candidates to choose between, or the nearest names.
 */
export function resolveOrExplain(input: string, label = "Product"): { product: Product } | { outcome: ToolOutcome } {
  if (!input?.trim()) return { outcome: failure(`${label} is empty. Give a product id or a product name.`) };
  const r = resolveProduct(input);
  if (r.status === "found") return { product: r.product };
  if (r.status === "ambiguous") {
    return {
      outcome: failure(
        `"${input}" matches ${r.candidates.length} products: ${r.candidates.map(spokenName).join("; ")}. Ask the visitor which one they mean, then call again with that product's id.`,
        { status: "ambiguous", candidates: candidateList(r.candidates) },
      ),
    };
  }
  return {
    outcome: failure(
      `No product matches "${input}". The nearest names are: ${r.nearest.map(spokenName).join("; ")}. Ask the visitor if they meant one of these.`,
      { status: "not_found", nearest: candidateList(r.nearest) },
    ),
  };
}

export function productDetails(input: string, origin: string): ToolOutcome {
  const resolved = resolveOrExplain(input);
  if ("outcome" in resolved) return resolved.outcome;
  const p = resolved.product;

  const specs = normalizeSpecs(p);
  const tags = tagsFor(p, specs);
  const offers = offersForProduct(p);
  const alts = alternatives(p);
  const colours = p.specs.find((s) => /^colou?rs?$/i.test(s.label.trim()));
  const notAvailable = notAvailableFields();
  if (colours) {
    notAvailable.colour_and_storage_variants = {
      value: "not available",
      note: `The specs list these colours: ${colours.value}. The site has no colour picker and lists only this one configuration, so don't promise a colour or another storage size.`,
    };
  }

  const applying = offers.coupons.filter((c) => c.applies);
  const offerText = applying.length
    ? applying
        .map((c) => `With code ${c.code} it comes to ${spokenRupees(c.price_after_inr)}, saving ${spokenRupees(c.saving_inr)}.`)
        .join(" ")
    : "No coupon applies to it on its own.";

  const text = [
    spokenSummary(p, specs),
    offerText,
    offers.combo ? offers.combo.note : "",
    `Price as of ${AS_OF_SPOKEN}${p.notes ? `. Price note: ${speakable(p.notes)}` : "."}`,
  ]
    .filter(Boolean)
    .join(" ");

  return success(text, {
    id: p.id,
    name: p.name,
    spoken_name: spokenName(p),
    brand: p.brand,
    category: p.category,
    category_name: categoryName(p.category),
    url: productUrl(origin, p.id),
    spoken_summary: spokenSummary(p, specs),
    description: p.description,
    price: {
      ...priceBlock(p),
      spoken: spokenPrice(p),
      notes: p.notes ?? null,
      source_name: p.price_source_name,
      source_url: p.price_source_url,
      caveat: PRICE_CAVEAT,
    },
    specs: specs,
    original_specs: p.specs,
    tags: tags.map((t) => ({ tag: t, rule: USE_CASE_RULES[t] })),
    offers: {
      ...offers,
      note: "These are the offers this product qualifies for on its own. Use calculate_best_price for a whole order.",
    },
    delivery: DELIVERY,
    not_available: notAvailable,
    image: imageInfo(p),
    alternatives: alts.map((a) => productCard(a, origin)),
    null_fields_note: "A null spec means the catalogue doesn't list it. Say it isn't listed; do not fill it in.",
  });
}
