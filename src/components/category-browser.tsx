"use client";

import { useMemo, useState } from "react";
import { discountPercent, formatINR, type Product } from "@/lib/catalog";
import { ProductGrid } from "./product-card";

type Sort = "relevance" | "price-asc" | "price-desc" | "discount";

const SORTS: { value: Sort; label: string }[] = [
  { value: "relevance", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "discount", label: "Biggest discount" },
];

function priceBands(products: Product[]) {
  const prices = products.map((p) => p.price_inr).sort((a, b) => a - b);
  if (prices.length < 4) return [];
  const q = (f: number) => prices[Math.floor((prices.length - 1) * f)];
  const round = (n: number) => {
    const mag = 10 ** Math.max(2, Math.floor(Math.log10(n)) - 1);
    return Math.round(n / mag) * mag;
  };
  const cuts = Array.from(new Set([round(q(1 / 3)), round(q(2 / 3))])).filter((c) => c > 0);
  const bands: { id: string; label: string; min: number; max: number }[] = [];
  let lo = 0;
  for (const c of cuts) {
    bands.push({
      id: `${lo}-${c}`,
      label: lo === 0 ? `Under ${formatINR(c)}` : `${formatINR(lo)} – ${formatINR(c)}`,
      min: lo,
      max: c,
    });
    lo = c;
  }
  bands.push({ id: `${lo}+`, label: `${formatINR(lo)} and above`, min: lo, max: Infinity });
  return bands;
}

export function CategoryBrowser({ products }: { products: Product[] }) {
  const brands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand))).sort((a, b) => a.localeCompare(b)),
    [products],
  );
  const bands = useMemo(() => priceBands(products), [products]);

  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [band, setBand] = useState<string>("all");
  const [sort, setSort] = useState<Sort>("relevance");

  const shown = useMemo(() => {
    const b = bands.find((x) => x.id === band);
    const list = products.filter(
      (p) =>
        (picked.size === 0 || picked.has(p.brand)) &&
        (!b || (p.price_inr >= b.min && p.price_inr < b.max)),
    );
    const sorted = [...list];
    if (sort === "price-asc") sorted.sort((a, b) => a.price_inr - b.price_inr);
    if (sort === "price-desc") sorted.sort((a, b) => b.price_inr - a.price_inr);
    if (sort === "discount") sorted.sort((a, b) => discountPercent(b) - discountPercent(a));
    return sorted;
  }, [products, picked, band, bands, sort]);

  const toggleBrand = (brand: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(brand)) next.delete(brand);
      else next.add(brand);
      return next;
    });

  const filtered = picked.size > 0 || band !== "all";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside aria-label="Filters" className="min-w-0 lg:sticky lg:top-48 lg:self-start">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Filters</h2>
          {filtered && (
            <button
              type="button"
              onClick={() => {
                setPicked(new Set());
                setBand("all");
              }}
              className="text-sm font-medium text-accent hover:text-accent-strong"
            >
              Clear all
            </button>
          )}
        </div>

        <fieldset className="mt-5 min-w-0">
          <legend className="text-xs font-medium uppercase tracking-wide text-muted">Brand</legend>
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto lg:flex-col lg:gap-0">
            {brands.map((b) => (
              <label
                key={b}
                className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-md border border-line px-3 text-sm text-ink-soft has-[:checked]:border-accent has-[:checked]:text-ink lg:min-h-9 lg:border-0 lg:px-0"
              >
                <input
                  type="checkbox"
                  checked={picked.has(b)}
                  onChange={() => toggleBrand(b)}
                  className="size-4 accent-[var(--color-accent)]"
                />
                {b}
              </label>
            ))}
          </div>
        </fieldset>

        {bands.length > 0 && (
          <fieldset className="mt-6 min-w-0">
            <legend className="text-xs font-medium uppercase tracking-wide text-muted">Price</legend>
            <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto lg:flex-col lg:gap-0">
              {[{ id: "all", label: "Any price" }, ...bands].map((b) => (
                <label
                  key={b.id}
                  className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-md border border-line px-3 text-sm text-ink-soft has-[:checked]:border-accent has-[:checked]:text-ink lg:min-h-9 lg:border-0 lg:px-0"
                >
                  <input
                    type="radio"
                    name="price"
                    checked={band === b.id}
                    onChange={() => setBand(b.id)}
                    className="size-4 accent-[var(--color-accent)]"
                  />
                  {b.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </aside>

      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted" aria-live="polite">
            {shown.length} of {products.length} products
          </p>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            Sort by
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {shown.length > 0 ? (
          <ProductGrid products={shown} eager={4} />
        ) : (
          <div className="rounded-lg bg-surface px-6 py-16 text-center">
            <p className="font-medium text-ink">No products match these filters.</p>
            <p className="mt-1 text-sm text-muted">Try another brand or price range.</p>
          </div>
        )}
      </div>
    </div>
  );
}
