import { test } from "node:test";
import assert from "node:assert/strict";
import { getProduct, type Product } from "@/lib/catalog";
import { applyOffers } from "@/lib/offers";
import { MAX_QTY as CART_MAX_QTY } from "@/lib/cart";
import { MAX_QTY, bestQuote, calculateBestPrice, quote } from "../pricing";

const P = (id: string) => {
  const p = getProduct(id);
  assert.ok(p, id);
  return p;
};

/** What the cart would show, computed straight from applyOffers. */
function expected(items: { product: Product; qty: number }[], coupon: string | null) {
  const subtotal = items.reduce((s, i) => s + i.product.price_inr * i.qty, 0);
  const { lines, couponError } = applyOffers(items, coupon);
  const total = Math.max(0, subtotal - lines.reduce((s, l) => s + l.amount, 0));
  return { subtotal, lines, couponError: couponError ?? null, total };
}

function assertMatches(out: ReturnType<typeof calculateBestPrice>, exp: ReturnType<typeof expected>) {
  assert.ok(out.ok, out.ok ? "" : out.error);
  assert.equal(out.data.subtotal_inr, exp.subtotal);
  assert.deepEqual(out.data.savings, exp.lines);
  assert.equal(out.data.total_inr, exp.total);
  assert.equal(out.data.coupon_error, exp.couponError);
}

const IPHONE = "mobiles-apple-iphone-17-256gb";
const XIAOMI_PAD = "tablets-xiaomi-pad-7-8-128"; // 27,999: above TABLET2K's 25,000
const LEGION = "laptops-lenovo-legion-5-2025-rtx5050";
const IPAD_AIR = "tablets-apple-ipad-air-m4-11-128gb-wifi";

test("MAX_QTY matches the cart's limit", () => {
  assert.equal(MAX_QTY, CART_MAX_QTY);
});

test("single phone above 20,000 rupees", () => {
  const items = [{ product: P(IPHONE), qty: 1 }];
  assertMatches(calculateBestPrice({ items: [{ product: IPHONE, qty: 1 }], coupon: "SHOPKART10" }), expected(items, "SHOPKART10"));
  // No code given: the best is SHOPKART10, and it equals applyOffers with that code.
  const best = calculateBestPrice({ items: [{ product: "iphone seventeen" }] });
  assertMatches(best, expected(items, "SHOPKART10"));
  assert.ok(best.ok);
  assert.equal(best.data.best_coupon, "SHOPKART10");
});

test("single phone below 20,000 rupees", () => {
  // No phone in the catalogue costs under 20,000, so use a copy of a real phone at 19,999.
  const cheapPhone: Product = { ...P("mobiles-redmi-note-14-pro-5g-8gb-128gb"), price_inr: 19999, mrp_inr: 19999 };
  const items = [{ product: cheapPhone, qty: 1 }];
  for (const code of [null, "SHOPKART10", "TABLET2K"]) {
    const q = quote(items, code);
    const exp = expected(items, code);
    assert.equal(q.total_inr, exp.total);
    assert.deepEqual(q.savings, exp.lines);
    assert.equal(q.coupon_error, exp.couponError);
  }
  assert.equal(quote(items, "SHOPKART10").coupon_error, "SHOPKART10 needs a cart above ₹20,000.");
  assert.equal(bestQuote(items).best.coupon, null);

  // A real item under 20,000 through the tool itself (Galaxy Tab A11, 12,999).
  const tab = "tablets-samsung-galaxy-tab-a11-4-64-wifi";
  assertMatches(calculateBestPrice({ items: [{ product: tab }], coupon: "shopkart10" }), expected([{ product: P(tab), qty: 1 }], "SHOPKART10"));
  const best = calculateBestPrice({ items: [{ product: tab }] });
  assertMatches(best, expected([{ product: P(tab), qty: 1 }], null));
  assert.ok(best.ok);
  assert.equal(best.data.best_coupon, null);
});

test("tablet above 25,000 rupees", () => {
  const items = [{ product: P(XIAOMI_PAD), qty: 1 }];
  assertMatches(calculateBestPrice({ items: [{ product: XIAOMI_PAD }], coupon: "TABLET2K" }), expected(items, "TABLET2K"));
  const best = calculateBestPrice({ items: [{ product: XIAOMI_PAD }] });
  const options = [null, "SHOPKART10", "TABLET2K"].map((c) => expected(items, c)).filter((e) => !e.couponError);
  const cheapest = Math.min(...options.map((o) => o.total));
  assert.ok(best.ok);
  assert.equal(best.data.total_inr, cheapest);
  assertMatches(best, expected(items, best.data.best_coupon as string | null));
});

test("laptop plus tablet: combo applies automatically and stacks with a coupon", () => {
  const items = [
    { product: P(LEGION), qty: 1 },
    { product: P(IPAD_AIR), qty: 1 },
  ];
  assertMatches(calculateBestPrice({ items: [{ product: LEGION }, { product: IPAD_AIR }], coupon: "SHOPKART10" }), expected(items, "SHOPKART10"));
  assertMatches(calculateBestPrice({ items: [{ product: LEGION }, { product: IPAD_AIR }], coupon: "TABLET2K" }), expected(items, "TABLET2K"));
  const best = calculateBestPrice({ items: [{ product: "the legion" }, { product: "ipad air" }] });
  assert.ok(best.ok);
  assertMatches(best, expected(items, best.data.best_coupon as string | null));
  const labels = (best.data.savings as { label: string }[]).map((l) => l.label);
  assert.ok(labels.includes("Laptop + tablet combo"));
  assert.equal(labels.filter((l) => l.startsWith("Coupon")).length, 1, "only one coupon per order");
});

test("invalid coupon returns applyOffers' error and the total without a coupon", () => {
  const items = [{ product: P(IPHONE), qty: 2 }];
  const out = calculateBestPrice({ items: [{ product: IPHONE, qty: 2 }], coupon: "FREESTUFF" });
  assertMatches(out, expected(items, "FREESTUFF"));
  assert.ok(out.ok);
  assert.equal(out.data.coupon_error, "FREESTUFF isn't a valid code.");
});

test("bad items are reported, not thrown", () => {
  const ambiguous = calculateBestPrice({ items: [{ product: "macbook" }] });
  assert.equal(ambiguous.ok, false);
  const missing = calculateBestPrice({ items: [{ product: "toaster oven" }] });
  assert.equal(missing.ok, false);
  const tooMany = calculateBestPrice({ items: [{ product: IPHONE, qty: 9 }] });
  assert.equal(tooMany.ok, false);
  assert.equal(calculateBestPrice({ items: [] }).ok, false);
});
