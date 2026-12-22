import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG_AS_OF, allProducts } from "@/lib/catalog";
import { resolveProduct } from "../resolve";
import { spokenSummary } from "../views";
import { searchCatalog } from "../search";
import { productDetails } from "../details";
import { compareProducts } from "../compare";
import { catalogOverview } from "../overview";
import { getOffers } from "../pricing";
import { tagsFor } from "../tags";

const ORIGIN = "https://shopkart.example";

test("spoken summaries are short and free of symbols", () => {
  for (const p of allProducts) {
    const s = spokenSummary(p);
    assert.ok(s.split(/\s+/).length <= 35, `${p.id}: ${s}`);
    assert.match(s, /^[A-Za-z0-9 ,.']+$/, `${p.id}: ${s}`);
    assert.doesNotMatch(s, /\b(GB|TB|Hz|mAh|MP|Wh)\b/, `${p.id}: ${s}`);
    assert.ok(!s.includes("0 percent"), `${p.id}: ${s}`);
  }
});

test("names resolve from speech", () => {
  const found = (q: string, id: string) => {
    const r = resolveProduct(q);
    assert.equal(r.status, "found", q);
    if (r.status === "found") assert.equal(r.product.id, id, q);
  };
  found("iphone seventeen", "mobiles-apple-iphone-17-256gb");
  found("galaxy s25", "mobiles-samsung-galaxy-s25-12gb-256gb");
  found("the legion", "laptops-lenovo-legion-5-2025-rtx5050");
  found("one plus thirteen", "mobiles-oneplus-13-12gb-256gb");
  found("Galaxi A fifty six", "mobiles-samsung-galaxy-a56-5g-8gb-128gb");
  found("pixle ten", "mobiles-google-pixel-10-12gb-256gb");
  found("ipad pro", "tablets-apple-ipad-pro-m5-11-256gb-wifi");
  found("mobiles-vivo-v50-8gb-128gb", "mobiles-vivo-v50-8gb-128gb");

  const macbook = resolveProduct("macbook");
  assert.equal(macbook.status, "ambiguous");
  if (macbook.status === "ambiguous") assert.equal(macbook.candidates.length, 2);
  const ipad = resolveProduct("ipad");
  assert.equal(ipad.status, "ambiguous");
  if (ipad.status === "ambiguous") assert.ok(ipad.candidates.every((p) => p.brand === "Apple"));
  assert.equal(resolveProduct("galaxy s24").status, "not_found"); // numbers must match
  assert.equal(resolveProduct("toaster").status, "not_found");
});

test("every price-bearing response carries the as-of date", () => {
  const outs = [
    catalogOverview(ORIGIN),
    searchCatalog({ category: "laptops" }, ORIGIN),
    productDetails("galaxy s25", ORIGIN),
    compareProducts(["iphone 17", "pixel 10"], ORIGIN),
  ];
  for (const o of outs) {
    assert.ok(o.ok);
    assert.equal(o.data.as_of ?? (o.data.price as { as_of: string }).as_of, CATALOG_AS_OF);
    assert.ok(o.text.includes("18 December 2026"));
  }
});

test("search: filters combine, limit defaults to 5 and caps at 10", () => {
  const def = searchCatalog({}, ORIGIN);
  assert.ok(def.ok);
  assert.equal((def.data.results as unknown[]).length, 5);
  const big = searchCatalog({ limit: 50 }, ORIGIN);
  assert.ok(big.ok);
  assert.equal((big.data.results as unknown[]).length, 10);

  const gaming = searchCatalog({ category: "laptop", use_case: "gaming", max_price: 100000, sort: "price_asc" }, ORIGIN);
  assert.ok(gaming.ok);
  const results = gaming.data.results as { price: { price_inr: number }; tags: string[]; category: string }[];
  assert.ok(results.length > 0);
  for (const r of results) {
    assert.equal(r.category, "laptops");
    assert.ok(r.tags.includes("gaming"));
    assert.ok(r.price.price_inr <= 100000);
  }
  assert.deepEqual(
    results.map((r) => r.price.price_inr),
    [...results.map((r) => r.price.price_inr)].sort((a, b) => a - b),
  );
});

test("search with no match says so and explains the closest options", () => {
  const out = searchCatalog({ category: "tablets", use_case: "stylus", max_price: 20000 }, ORIGIN);
  assert.ok(out.ok);
  assert.equal(out.data.total_matches, 0);
  const closest = out.data.closest_matches as { differs_because: string[] }[];
  assert.ok(closest.length > 0 && closest.length <= 3);
  for (const c of closest) assert.ok(c.differs_because.length > 0);
  assert.match(out.text, /^Nothing in the catalogue matches/);
});

test("invalid inputs return a helpful error instead of throwing", () => {
  const bad = searchCatalog({ category: "toasters", use_case: "cooking", sort: "random" }, ORIGIN);
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.match(bad.error, /mobiles, laptops, tablets/);
    assert.match(bad.error, /gaming/);
    assert.match(bad.error, /price_asc/);
  }
  assert.equal(searchCatalog({ min_price: 50000, max_price: 10000 }, ORIGIN).ok, false);
  assert.equal(compareProducts(["iphone 17"], ORIGIN).ok, false);
  assert.equal(compareProducts(["iphone 17", "iphone seventeen"], ORIGIN).ok, false);
  assert.equal(productDetails("", ORIGIN).ok, false);
});

test("details include not-available fields, delivery, notes, source and image flag", () => {
  const out = productDetails("legion", ORIGIN);
  assert.ok(out.ok);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- loose access to a nested test fixture
  const d = out.data as Record<string, any>;
  for (const key of ["stock_availability", "ratings_and_reviews", "warranty", "returns", "delivery_time", "emi_and_bank_offers", "colour_and_storage_variants", "box_contents"]) {
    assert.equal(d.not_available[key].value, "not available", key);
  }
  assert.equal(d.delivery.free_delivery, true);
  assert.equal(d.price.discount_percent, 29);
  assert.ok(d.price.notes);
  assert.ok(d.price.source_url.startsWith("http"));
  assert.equal(d.image.exact_model, false);
  assert.equal(d.url, `${ORIGIN}/p/laptops-lenovo-legion-5-2025-rtx5050`);
  assert.ok(d.alternatives.length <= 3 && d.alternatives.every((a: { category: string }) => a.category === "laptops"));
  assert.ok(d.offers.combo);

  const iphone = productDetails("iphone 17", ORIGIN);
  assert.ok(iphone.ok);
  assert.equal((iphone.data.price as { discount: string }).discount, "no discount");
});

test("compare marks missing fields and lists only differing ones", () => {
  const out = compareProducts(["macbook air", "dell xps"], ORIGIN);
  assert.ok(out.ok);
  const fields = out.data.fields as { field: string; values: Record<string, unknown>; differs: boolean }[];
  const battery = fields.find((f) => f.field === "battery")!;
  assert.deepEqual(Object.values(battery.values), ["not listed", "not listed"]);
  assert.equal(battery.differs, false);
  assert.ok((out.data.differing_fields as string[]).includes("weight"));
  assert.ok(!(out.data.differing_fields as string[]).includes("battery"));
});

test("offers come from offers.ts and tags follow their rules", () => {
  const out = getOffers();
  assert.ok(out.ok);
  const codes = (out.data.offers as { code: string | null }[]).map((o) => o.code);
  assert.deepEqual(codes, ["SHOPKART10", "TABLET2K", null]);

  for (const p of allProducts) {
    const tags = tagsFor(p);
    if (tags.includes("gaming")) assert.equal(p.category, "laptops");
    assert.ok(!(tags.includes("budget") && tags.includes("premium")));
  }
  const counts = (tag: string, cat: string) => allProducts.filter((p) => p.category === cat && tagsFor(p).includes(tag as never)).length;
  for (const cat of ["mobiles", "laptops", "tablets"]) {
    assert.equal(counts("budget", cat), 4);
    assert.equal(counts("premium", cat), 4);
  }
});
