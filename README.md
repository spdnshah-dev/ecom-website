# Shopkart

A demo Indian e-commerce store built with Next.js 16 (App Router, Cache Components) and Tailwind CSS 4.

## Pages

| Route | What it is |
| --- | --- |
| `/` | Home: category tiles, biggest discounts, a row per category |
| `/c/[slug]` | Category page with brand and price filters and sorting (10 categories) |
| `/p/[id]` | Product page: photo with credit, price with its source link, specs, add to cart |
| `/search?q=` | Search across name, brand and specs |
| `/cart` | Cart (stored in the browser's localStorage) |
| `/checkout`, `/checkout/success` | Address form with validation and a mock order. Nothing is charged. |
| `/credits` | Every image licence and price source |

## Catalogue data

All products live in `src/data/catalog.json`. Each product records:

- `mrp_inr`, `price_inr`, plus `price_source_name`, `price_source_url` and a verbatim `price_source_quote`
- `specs`, an original `description`
- `image`: a free-licence photo (Wikimedia Commons, Unsplash or Pexels) with `license`, `author`, `page_url`, and `exact_model` (false means a representative photo, labelled as such on the site)

No data is taken from Flipkart.

**Status:** the catalogue is not filled yet. Verifying prices and image licences needs network access to the source sites, which the build session did not have. `next build` fails until each category has at least one product, because Cache Components requires `generateStaticParams` to return results.

## Develop

```bash
npm install
npm run dev
```
