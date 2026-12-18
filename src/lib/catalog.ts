import catalog from "@/data/catalog.json";

export type Spec = { label: string; value: string };

export type ProductImage = {
  url: string;
  page_url: string;
  license: string;
  author: string;
  exact_model: boolean;
  caption: string;
};

export type Product = {
  id: string;
  name: string;
  brand: string;
  mrp_inr: number;
  price_inr: number;
  price_source_name: string;
  price_source_url: string;
  price_source_quote: string;
  specs: Spec[];
  description: string;
  image: ProductImage;
  notes?: string;
  /**
   * "search": price and specs taken from cited search results and confirmed by a second, independent search.
   * "search-unchecked": taken from cited search results; the second search has not run yet.
   */
  verification?: "search" | "search-unchecked";
  category: string;
};

export type Category = {
  slug: string;
  name: string;
  tagline: string;
  products: Product[];
};

type RawCatalog = {
  asOf: string;
  categories: {
    slug: string;
    name: string;
    tagline: string;
    products: Omit<Product, "category">[];
  }[];
};

const raw = catalog as RawCatalog;

export const CATALOG_AS_OF = raw.asOf;

// Categories without products are kept in catalog.json but not shown on the site.
export const categories: Category[] = raw.categories
  .filter((c) => c.products.length > 0)
  .map((c) => ({
    ...c,
    products: c.products.map((p) => ({ ...p, category: c.slug })),
  }));

export const allProducts: Product[] = categories.flatMap((c) => c.products);

export function getCategory(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}

export function getProduct(id: string): Product | undefined {
  return allProducts.find((p) => p.id === id);
}

export function discountPercent(p: Pick<Product, "mrp_inr" | "price_inr">): number {
  if (!p.mrp_inr || p.price_inr >= p.mrp_inr) return 0;
  return Math.round(((p.mrp_inr - p.price_inr) / p.mrp_inr) * 100);
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINR(value: number): string {
  return inr.format(value);
}

export function formatAsOf(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function searchProducts(query: string): Product[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return allProducts.filter((p) => {
    const hay = `${p.name} ${p.brand} ${p.category} ${p.specs
      .map((s) => s.value)
      .join(" ")}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}
