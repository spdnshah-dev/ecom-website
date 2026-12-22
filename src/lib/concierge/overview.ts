import { allProducts, categories } from "@/lib/catalog";
import { listOffers } from "./pricing";
import { success, type ToolOutcome } from "./result";
import { spokenNumber, speakable } from "./speech";
import { USE_CASE_RULES, USE_CASES } from "./tags";
import { AS_OF, AS_OF_SPOKEN, DELIVERY, PRICE_CAVEAT } from "./views";

export function catalogOverview(origin: string): ToolOutcome {
  const cats = categories.map((c) => {
    const prices = c.products.map((p) => p.price_inr);
    return {
      slug: c.slug,
      name: c.name,
      tagline: c.tagline,
      product_count: c.products.length,
      brands: [...new Set(c.products.map((p) => p.brand))].sort(),
      price_range_inr: { min: Math.min(...prices), max: Math.max(...prices) },
      url: `${origin}/c/${c.slug}`,
    };
  });
  const offers = listOffers().map((o) => o.spoken);

  const text = [
    `Shopkart sells ${allProducts.length} products in ${cats.length} categories.`,
    ...cats.map(
      (c) =>
        `${c.name}: ${c.product_count} products from ${c.brands.length} brands, ${spokenNumber(c.price_range_inr.min)} to ${spokenNumber(c.price_range_inr.max)} rupees.`,
    ),
    `Offers: ${offers.join(" ")}`,
    "Delivery is free on every order.",
    `Prices are as of ${AS_OF_SPOKEN}.`,
  ].join(" ");

  return success(text, {
    store: "Shopkart",
    product_count: allProducts.length,
    categories: cats,
    offers,
    delivery: DELIVERY,
    use_cases: USE_CASES.map((u) => ({ tag: u, rule: USE_CASE_RULES[u] })),
    as_of: AS_OF,
    as_of_spoken: AS_OF_SPOKEN,
    price_caveat: PRICE_CAVEAT,
    can_place_orders: false,
    note: speakable("The concierge can't add to cart or place orders. Send visitors to a product page to buy."),
  });
}
