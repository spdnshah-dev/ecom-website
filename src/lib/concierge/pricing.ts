import type { Product } from "@/lib/catalog";
import { applyOffers, COMBO, COUPONS, couponSaving, type OfferLine } from "@/lib/offers";
import { resolveProduct } from "./resolve";
import { failure, success, type ToolOutcome } from "./result";
import { spokenName, spokenRupees, speakable } from "./speech";
import { AS_OF, AS_OF_SPOKEN, PRICE_CAVEAT } from "./views";

/**
 * Offer and price calculations. Every saving comes from applyOffers (or
 * couponSaving) in src/lib/offers.ts, the same code the cart runs, so the
 * numbers the agent speaks match checkout.
 */

/**
 * The cart's quantity limit. src/lib/cart.ts exports MAX_QTY = 5, but it is a
 * client module, so the value is repeated here and a unit test keeps the two
 * equal.
 */
export const MAX_QTY = 5;

export type CartItem = { product: Product; qty: number };

export type PriceQuote = {
  coupon: string | null;
  subtotal_inr: number;
  savings: OfferLine[];
  total_savings_inr: number;
  total_inr: number;
  coupon_error: string | null;
};

/** Normalizes a coupon the way the cart does: trimmed and upper-cased. */
export function normalizeCoupon(code: string | null | undefined): string | null {
  const c = code?.trim().toUpperCase();
  return c ? c : null;
}

/**
 * Prices an order exactly as the cart's summary does: subtotal from selling
 * prices, saving lines from applyOffers, total = max(0, subtotal - savings).
 */
export function quote(items: CartItem[], coupon: string | null): PriceQuote {
  const code = normalizeCoupon(coupon);
  const subtotal = items.reduce((s, i) => s + i.product.price_inr * i.qty, 0);
  const { lines, couponError } = applyOffers(items, code);
  const saved = lines.reduce((s, l) => s + l.amount, 0);
  return {
    coupon: code,
    subtotal_inr: subtotal,
    savings: lines,
    total_savings_inr: saved,
    total_inr: Math.max(0, subtotal - saved),
    coupon_error: couponError ?? null,
  };
}

/** Tries every coupon (and no coupon) and returns all quotes plus the cheapest. */
export function bestQuote(items: CartItem[]): { best: PriceQuote; options: PriceQuote[] } {
  const options = [quote(items, null), ...COUPONS.map((c) => quote(items, c.code))];
  const valid = options.filter((o) => !o.coupon_error);
  // Lowest total wins; on a tie, no coupon beats a coupon, then catalogue order.
  const best = valid.reduce((a, b) => (b.total_inr < a.total_inr ? b : a));
  return { best, options };
}

export type OfferSummary = {
  type: "coupon" | "automatic";
  code: string | null;
  title: string;
  terms: string;
  spoken: string;
};

/** Every offer on the site, with its exact terms from offers.ts. */
export function listOffers(): OfferSummary[] {
  return [
    ...COUPONS.map((c) => ({
      type: "coupon" as const,
      code: c.code,
      title: c.title,
      terms: c.terms,
      spoken: speakable(`Code ${c.code}, ${c.title}. ${c.terms}`),
    })),
    {
      type: "automatic" as const,
      code: null,
      title: COMBO.title,
      terms: COMBO.terms,
      spoken: speakable(`${COMBO.title}, no code needed. ${COMBO.terms} It stacks with a coupon.`),
    },
  ];
}

export function getOffers(): ToolOutcome {
  const offers = listOffers();
  const text = [
    "Shopkart offers, taken from the site's own offer rules.",
    ...offers.map((o) => o.spoken),
    "Only one coupon code applies per order. The laptop plus tablet combo is automatic and stacks with a coupon. Delivery is free on every order.",
  ].join(" ");
  return success(text, {
    offers,
    one_coupon_per_order: true,
    combo_stacks_with_coupon: true,
    free_delivery: true,
  });
}

/** Offers a single unit of this product qualifies for on its own, with the resulting price. */
export function offersForProduct(product: Product) {
  const alone = [{ product, qty: 1 }];
  const coupons = COUPONS.map((c) => {
    const q = quote(alone, c.code);
    return {
      code: c.code,
      applies: !q.coupon_error,
      saving_inr: q.total_savings_inr,
      price_after_inr: q.total_inr,
      reason: q.coupon_error,
    };
  });
  const comboWith =
    product.category === "laptops" ? "a tablet" : product.category === "tablets" ? "a laptop" : null;
  return {
    coupons,
    /** SHOPKART10's saving on one unit, the same hint the site shows next to prices. */
    shopkart10_saving_inr: couponSaving(product.price_inr),
    combo: comboWith
      ? {
          title: COMBO.title,
          saving_inr: COMBO.amount,
          note: speakable(`${COMBO.terms} Add ${comboWith} to the same order to get it.`),
        }
      : null,
  };
}

type ItemInput = { product: string; qty?: number | null };

function spokenLine(l: OfferLine): string {
  return `${speakable(l.label)}, minus ${spokenRupees(l.amount)}`;
}

export function calculateBestPrice(input: { items: ItemInput[]; coupon?: string | null }): ToolOutcome {
  if (!input.items?.length) {
    return failure("Give at least one item, for example items: [{ product: 'iphone 17', qty: 1 }].");
  }

  const items: CartItem[] = [];
  for (const [i, item] of input.items.entries()) {
    const qty = item.qty ?? 1;
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      return failure(`Item ${i + 1} has quantity ${qty}. Quantity must be a whole number from 1 to ${MAX_QTY}, the cart's limit.`);
    }
    const r = resolveProduct(String(item.product ?? ""));
    if (r.status === "ambiguous") {
      return failure(
        `Item ${i + 1}, "${item.product}", matches several products: ${r.candidates.map(spokenName).join("; ")}. Ask the visitor which one they mean, then call again with its id.`,
        { item: i + 1, candidates: r.candidates.map((p) => ({ id: p.id, name: p.name })) },
      );
    }
    if (r.status === "not_found") {
      return failure(
        `Item ${i + 1}, "${item.product}", is not in the catalogue. The nearest names are: ${r.nearest.map(spokenName).join("; ")}.`,
        { item: i + 1, nearest: r.nearest.map((p) => ({ id: p.id, name: p.name })) },
      );
    }
    const existing = items.find((x) => x.product.id === r.product.id);
    if (existing) existing.qty += qty;
    else items.push({ product: r.product, qty });
  }

  const requested = normalizeCoupon(input.coupon);
  const items_out = items.map((i) => ({
    id: i.product.id,
    name: i.product.name,
    qty: i.qty,
    unit_price_inr: i.product.price_inr,
    line_total_inr: i.product.price_inr * i.qty,
  }));

  if (requested) {
    const q = quote(items, requested);
    const parts = [
      `Subtotal ${spokenRupees(q.subtotal_inr)}.`,
      ...q.savings.map((l) => `${spokenLine(l)}.`),
      q.coupon_error ? `The code could not be applied: ${speakable(q.coupon_error)}` : "",
      `Final total ${spokenRupees(q.total_inr)}, with free delivery. Prices as of ${AS_OF_SPOKEN}.`,
    ];
    return success(parts.filter(Boolean).join(" "), {
      items: items_out,
      ...q,
      evaluated_all_coupons: false,
      as_of: AS_OF,
      price_caveat: PRICE_CAVEAT,
    });
  }

  const { best, options } = bestQuote(items);
  const others = options
    .filter((o) => o.coupon)
    .map((o) => ({ coupon: o.coupon, total_inr: o.total_inr, coupon_error: o.coupon_error }));
  const bestText = best.coupon
    ? `The best code is ${best.coupon}.`
    : "No coupon code lowers this order's price.";
  const text = [
    bestText,
    `Subtotal ${spokenRupees(best.subtotal_inr)}.`,
    ...best.savings.map((l) => `${spokenLine(l)}.`),
    `Final total ${spokenRupees(best.total_inr)}, with free delivery. Prices as of ${AS_OF_SPOKEN}.`,
  ].join(" ");
  return success(text, {
    items: items_out,
    best_coupon: best.coupon,
    ...best,
    coupons_tried: others,
    evaluated_all_coupons: true,
    as_of: AS_OF,
    price_caveat: PRICE_CAVEAT,
  });
}
