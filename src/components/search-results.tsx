"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { categories, searchProducts } from "@/lib/catalog";
import { ProductGrid } from "./product-card";

export function SearchResults() {
  const q = (useSearchParams().get("q") ?? "").trim();
  const results = searchProducts(q);

  if (!q) {
    return <p className="text-ink-soft">Type a product, brand or spec in the search box above.</p>;
  }

  return (
    <>
      <h1 className="mb-1 text-3xl font-semibold tracking-[-0.02em] text-ink">
        Results for “{q}”
      </h1>
      <p className="mb-6 text-sm text-muted" aria-live="polite">
        {results.length} product{results.length === 1 ? "" : "s"}
      </p>
      {results.length ? (
        <ProductGrid products={results} eager={4} />
      ) : (
        <div className="rounded-lg bg-surface px-6 py-14">
          <p className="font-medium text-ink">No products match “{q}”.</p>
          <p className="mt-1 text-sm text-muted">Check the spelling, or browse a category:</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/c/${c.slug}`}
                  className="inline-flex h-10 items-center rounded-full border border-line px-4 text-sm text-ink-soft hover:border-accent hover:text-accent"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
