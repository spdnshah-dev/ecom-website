# Shopkart

A demo Indian store for phones, laptops and tablets, built with Next.js 16 (App Router, Cache Components) and Tailwind CSS 4.

## Pages

| Route | What it is |
| --- | --- |
| `/` | Home: offer carousel, coupon strip, categories, price drops, coupon shelves, brands |
| `/c/[slug]` | Category with brand and price filters and sorting |
| `/p/[id]` | Product: photo with credit, price with its source, specs, add to cart |
| `/search?q=` | Search across name, brand and specs |
| `/cart` | Cart with coupon codes and automatic offers (saved in localStorage) |
| `/checkout` | Address form with validation and a mock order. Nothing is charged. |
| `/credits` | Every image licence and price source |

## Offers

All offers are defined in `src/lib/offers.ts` and applied by `applyOffers`, so the cart total always matches what the site advertises:

- `SHOPKART10`: 10% off carts above ₹20,000, up to ₹5,000
- `TABLET2K`: ₹2,000 off when the cart has a tablet above ₹25,000
- Laptop + tablet combo: ₹3,000 off automatically
- Free delivery on every order

## Catalogue

`src/data/catalog.json` holds 36 products (12 each in mobiles, laptops and tablets). Each product records its MRP and selling price in INR with the source name, URL and the search-result text the price came from, plus specs, an original description and a Wikimedia Commons photo (`exact_model: false` means a representative photo, labelled on the site).

Prices were collected from search results on 18 Dec 2026 and were not read on the source pages, so they may be out of date. No data comes from Flipkart.

## MCP server

The site also serves a read-only [MCP](https://modelcontextprotocol.io) server for a voice shopping concierge.

- **Endpoint:** `/api/mcp` (for example `http://localhost:3000/api/mcp` or `https://<deployment>/api/mcp`)
- **Transport:** Streamable HTTP, stateless, no authentication. It deploys with the site; nothing extra to configure on Vercel.
- **Code:** the route is `src/app/api/mcp/route.ts`; all logic is in `src/lib/concierge/`, as pure functions that read `src/lib/catalog.ts` and `src/lib/offers.ts`. Prices and savings come from `discountPercent` and `applyOffers`, the same code the cart uses, so the agent's numbers match checkout.

Every tool returns a short text block written to be spoken aloud, plus `structuredContent`. Every price comes with the catalogue's as-of date.

| Tool | What it does |
| --- | --- |
| `get_catalog_overview` | Categories with taglines, product counts, brands and price ranges, active offers, use-case tags and the as-of date. |
| `search_products` | Filters by query, category, brand, price range, use case, minimum RAM and storage, with sorting. Returns 5 compact cards by default, 10 at most. When nothing matches, returns the closest products and how each one differs. |
| `get_product_details` | One product by id or spoken name: normalized and original specs, price with notes and source, tags, offers on its own, alternatives, and the fields the catalogue doesn't have, marked "not available". |
| `compare_products` | 2 or 3 products side by side: every normalized field, which fields differ, and the price gap. No verdict. |
| `get_offers` | Every coupon and automatic offer with its exact terms. |
| `calculate_best_price` | Prices an order with `applyOffers`. Without a coupon it tries every code and picks the cheapest; the laptop plus tablet combo stacks with it. |

Product names are matched the way speech recognition delivers them ("iphone seventeen", "galaxy s25", "the legion"). When a name fits several products, the tool returns the candidates instead of picking one.

### Test it

```bash
npm test               # unit tests for the concierge logic
npm run dev            # then, in a second terminal:
npm run mcp:smoke      # calls every tool over Streamable HTTP; pass a URL to test a deployment
```

To explore it by hand with the [MCP Inspector](https://github.com/modelcontextprotocol/inspector), start the dev server and run:

```bash
npx @modelcontextprotocol/inspector
```

In the Inspector, set **Transport Type** to **Streamable HTTP**, enter `http://localhost:3000/api/mcp` as the URL, click **Connect**, then open **Tools** to list and call them. The Inspector also has a CLI mode:

```bash
npx @modelcontextprotocol/inspector --cli http://localhost:3000/api/mcp --transport http --method tools/call --tool-name get_product_details --tool-arg product="galaxy s25"
```

To connect from a Python notebook, see [docs/connect-from-kaggle.md](docs/connect-from-kaggle.md).

## Develop

```bash
npm install
npm run dev
```
