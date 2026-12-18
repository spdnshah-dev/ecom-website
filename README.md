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

## Develop

```bash
npm install
npm run dev
```
