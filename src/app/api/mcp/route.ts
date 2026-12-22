import { connection } from "next/server";
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import {
  AS_OF,
  AS_OF_SPOKEN,
  CATEGORY_SLUGS,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  MAX_QTY,
  SORTS,
  USE_CASES,
  calculateBestPrice,
  catalogOverview,
  compareProducts,
  getOffers,
  productDetails,
  searchCatalog,
  type ToolOutcome,
} from "@/lib/concierge";

/**
 * Shopkart's read-only MCP server for a voice concierge, over Streamable HTTP.
 * Stateless: every request builds a fresh server. All logic lives in
 * src/lib/concierge; this file only declares the tools and calls it.
 */

const INSTRUCTIONS = `You are connected to Shopkart, a demo Indian store selling phones, laptops and tablets. Your replies are spoken aloud.
- Prices are in Indian rupees and are as of ${AS_OF_SPOKEN} (${AS_OF}). They were collected from search results and may be out of date; say the date when you quote a price if the visitor asks how current it is.
- Never invent values. A field that is null, "not listed" or "not available" is missing from the catalogue: say you don't have that information. This covers stock, ratings, warranty, returns, delivery time, EMI and bank offers, variants and box contents.
- When image.exact_model is false, the site's photo is representative; don't describe it as the actual device.
- You cannot add to cart, apply coupons for the visitor or place orders. To buy, point the visitor to the product page URL the tools return.
- Use calculate_best_price for any order total, so your numbers match checkout. Only one coupon applies per order; the laptop plus tablet combo is automatic and stacks with it. Delivery is free on every order.
- When a tool says a name matches several products, ask the visitor which one they mean instead of picking.
- Start with get_catalog_overview if you need to know what the store sells.`;

/** Optional values arrive from LLMs as null as often as they are omitted. */
const optStr = (description: string) => z.string().nullable().optional().describe(description);
const optNum = (description: string) => z.number().nullable().optional().describe(description);

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

function toResult(outcome: ToolOutcome) {
  if (outcome.ok) {
    return { content: [{ type: "text" as const, text: outcome.text }], structuredContent: outcome.data };
  }
  return {
    isError: true,
    content: [{ type: "text" as const, text: outcome.error }],
    ...(outcome.data ? { structuredContent: { error: outcome.error, ...outcome.data } } : {}),
  };
}

/** Runs a concierge function and never lets an exception escape the tool. */
function safely(run: () => ToolOutcome) {
  try {
    return toResult(run());
  } catch (err) {
    console.error("concierge tool failed", err);
    return toResult({
      ok: false,
      error: "Something went wrong looking that up. Try again, or ask the visitor to rephrase.",
    });
  }
}

function buildHandler(origin: string) {
  return createMcpHandler(
    (server) => {
      server.registerTool(
        "get_catalog_overview",
        {
          title: "Catalogue overview",
          description:
            "What Shopkart sells: each category with its tagline, product count, brands and price range, every active offer in one line, the use-case tags you can filter by, and the date prices were collected. Call this first, or when the visitor asks what the store sells or which brands it carries. It takes no input and returns no individual products.",
          inputSchema: z.object({}),
          annotations: READ_ONLY,
        },
        async () => safely(() => catalogOverview(origin)),
      );

      server.registerTool(
        "search_products",
        {
          title: "Search products",
          description: `Find products by any mix of filters; all filters combine. Returns compact cards (id, name, spoken name, brand, price with as-of date, a one-sentence spoken_summary, two or three headline specs, tags, product page URL), ${DEFAULT_LIMIT} by default and ${MAX_LIMIT} at most, plus the total match count. Use it for open requests like "a gaming laptop under 1 lakh" or "Samsung phones". Put prices in min_price and max_price, not in the query. If nothing matches it says so and returns the closest few products with the reason each one differs. For one product's full specs, offers and alternatives use get_product_details instead.`,
          inputSchema: z.object({
            query: optStr("Free-text words to match against name, brand, specs and tags, for example \"oled\" or \"snapdragon\"."),
            category: optStr(`One of: ${CATEGORY_SLUGS.join(", ")}. "phones", "laptop" and "tablet" are accepted too.`),
            brand: optStr("Brand name, for example Samsung, Apple, Lenovo."),
            min_price: optNum("Lowest selling price in rupees."),
            max_price: optNum("Highest selling price in rupees. 1 lakh is 100000."),
            use_case: optStr(`One of: ${USE_CASES.join(", ")}.`),
            min_ram_gb: optNum("Minimum RAM in gigabytes. Products whose RAM isn't listed are excluded."),
            min_storage_gb: optNum("Minimum storage in gigabytes. 1 terabyte is 1024. Products whose storage isn't listed are excluded."),
            sort: optStr(`One of: ${SORTS.join(", ")}. Default is best match for a query, otherwise cheapest first.`),
            limit: optNum(`How many results, 1 to ${MAX_LIMIT}. Default ${DEFAULT_LIMIT}.`),
          }),
          annotations: READ_ONLY,
        },
        async (args) => safely(() => searchCatalog(args, origin)),
      );

      server.registerTool(
        "get_product_details",
        {
          title: "Product details",
          description:
            "Everything the catalogue knows about one product: normalized specs (null when not listed), the original specs list, description, price block with as-of date, price notes and price source, use-case tags, the fields the store has no data on (stock, reviews, warranty and so on) marked not available, the offers this product qualifies for on its own with the resulting price, the product page URL, and up to 3 alternatives in the same category at a similar price. Accepts a product id or a spoken name such as \"galaxy s25\" or \"the legion\". If the name matches several products it returns the candidates so you can ask which one.",
          inputSchema: z.object({
            product: z.string().describe("A product id from another tool, or the product's name as the visitor said it."),
          }),
          annotations: READ_ONLY,
        },
        async ({ product }) => safely(() => productDetails(product, origin)),
      );

      server.registerTool(
        "compare_products",
        {
          title: "Compare products",
          description:
            "Side-by-side comparison of 2 or 3 products, by id or spoken name. Returns every normalized field for each product (marked \"not listed\" when the catalogue lacks it), the list of fields that differ, each price and the price gap to the cheapest. It gives no verdict; help the visitor weigh what matters to them. Use it when the visitor is choosing between named products.",
          inputSchema: z.object({
            products: z.array(z.string()).describe("2 or 3 product ids or names."),
          }),
          annotations: READ_ONLY,
        },
        async ({ products }) => safely(() => compareProducts(products, origin)),
      );

      server.registerTool(
        "get_offers",
        {
          title: "Offers",
          description:
            "Every coupon code and automatic offer on the site with its exact terms, as the checkout applies them. Call it when the visitor asks about discounts, coupons or deals in general. To work out what a specific order would cost, use calculate_best_price.",
          inputSchema: z.object({}),
          annotations: READ_ONLY,
        },
        async () => safely(() => getOffers()),
      );

      server.registerTool(
        "calculate_best_price",
        {
          title: "Calculate best price",
          description: `Works out an order's total exactly as Shopkart's checkout does. Give the items (product id or name, and quantity 1 to ${MAX_QTY}) and optionally a coupon code. Without a code it tries every coupon and returns the cheapest result and which code to use. Returns the subtotal, each saving line, the final total and, if a code doesn't apply, the reason. Only one coupon applies per order; the laptop plus tablet combo is automatic and stacks with it. It does not place an order or add to a cart.`,
          inputSchema: z.object({
            items: z
              .array(
                z.object({
                  product: z.string().describe("Product id or name."),
                  qty: optNum(`Quantity, 1 to ${MAX_QTY}. Default 1.`),
                }),
              )
              .describe("The products in the order."),
            coupon: optStr("A coupon code to apply. Leave empty to find the best one."),
          }),
          annotations: READ_ONLY,
        },
        async (args) => safely(() => calculateBestPrice(args)),
      );
    },
    {
      serverInfo: { name: "shopkart-concierge", version: "1.0.0" },
      instructions: INSTRUCTIONS,
    },
  );
}

async function handler(request: Request): Promise<Response> {
  // Wait for a real request: this route must never be prerendered or cached.
  await connection();
  const origin = new URL(request.url).origin;
  return buildHandler(origin)(request);
}

export { handler as GET, handler as POST };
