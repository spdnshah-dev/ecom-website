import type { Product } from "./catalog";

/** Shopkart's own demo offers. Every offer shown on the site is applied by `applyOffers`. */

export type Coupon = {
  code: string;
  title: string;
  terms: string;
};

export const COUPONS: Coupon[] = [
  {
    code: "SHOPKART10",
    title: "Extra 10% off",
    terms: "On carts above ₹20,000. Up to ₹5,000 off.",
  },
  {
    code: "TABLET2K",
    title: "₹2,000 off tablets",
    terms: "On any tablet priced above ₹25,000. Once per order.",
  },
];

export const COMBO = {
  title: "Laptop + tablet combo",
  amount: 3000,
  terms: "₹3,000 off automatically when your cart has a laptop and a tablet.",
};

const SITEWIDE = { rate: 0.1, cap: 5000, minCart: 20000 };
const TABLET = { amount: 2000, minPrice: 25000 };

/** The SHOPKART10 saving on a single unit, used for "extra off with code" hints. */
export function couponSaving(price: number): number {
  if (price < SITEWIDE.minCart) return 0;
  return Math.min(Math.round(price * SITEWIDE.rate), SITEWIDE.cap);
}

export type OfferLine = { label: string; amount: number };

type OfferResult = {
  lines: OfferLine[];
  couponError?: string;
};

export function applyOffers(
  items: { product: Product; qty: number }[],
  coupon: string | null,
): OfferResult {
  const subtotal = items.reduce((s, i) => s + i.product.price_inr * i.qty, 0);
  const has = (cat: string) => items.some((i) => i.product.category === cat);
  const lines: OfferLine[] = [];
  let couponError: string | undefined;

  if (has("laptops") && has("tablets")) {
    lines.push({ label: COMBO.title, amount: COMBO.amount });
  }

  if (coupon === "SHOPKART10") {
    if (subtotal >= SITEWIDE.minCart) {
      lines.push({
        label: "Coupon SHOPKART10",
        amount: Math.min(Math.round(subtotal * SITEWIDE.rate), SITEWIDE.cap),
      });
    } else {
      couponError = "SHOPKART10 needs a cart above ₹20,000.";
    }
  } else if (coupon === "TABLET2K") {
    if (items.some((i) => i.product.category === "tablets" && i.product.price_inr > TABLET.minPrice)) {
      lines.push({ label: "Coupon TABLET2K", amount: TABLET.amount });
    } else {
      couponError = "TABLET2K needs a tablet priced above ₹25,000.";
    }
  } else if (coupon) {
    couponError = `${coupon} isn't a valid code.`;
  }

  return { lines, couponError };
}
