import Link from "next/link";
import {
  CATALOG_AS_OF,
  allProducts,
  categories,
  discountPercent,
  formatAsOf,
} from "@/lib/catalog";
import { ProductGrid } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { ChevronRight } from "@/components/icons";

export default function Home() {
  const deals = [...allProducts]
    .filter((p) => discountPercent(p) > 0)
    .sort((a, b) => discountPercent(b) - discountPercent(a))
    .slice(0, 10);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <section className="pb-12 pt-10 sm:pt-16">
        <h1 className="max-w-3xl text-4xl font-semibold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[56px]">
          {allProducts.length} real products across{" "}
          {categories.filter((c) => c.products.length > 0).length} categories.
        </h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-soft">
          Every price links to the Indian source it was cited from, collected on{" "}
          {formatAsOf(CATALOG_AS_OF)}. Browse, compare specs and build a cart.
        </p>
      </section>

      <section aria-labelledby="cats-heading">
        <h2 id="cats-heading" className="sr-only">
          Shop by category
        </h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((c, i) => {
            const cover = c.products.find((p) => p.image.exact_model) ?? c.products[0];
            return (
              <li key={c.slug}>
                <Link
                  href={`/c/${c.slug}`}
                  className="group flex h-full flex-col rounded-lg bg-surface p-4 transition-colors hover:bg-white focus-visible:bg-white"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    {cover ? (
                      <ProductImage
                        src={cover.image.url}
                        alt=""
                        priority={i < 5}
                        className="h-full w-full transition-transform duration-200 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="h-full w-full rounded-md bg-canvas" />
                    )}
                  </div>
                  <p className="mt-3 font-medium text-ink group-hover:text-accent">{c.name}</p>
                  <p className="text-sm text-muted">
                    {c.products.length ? `${c.products.length} products` : "Coming soon"}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {deals.length > 0 && (
        <section aria-labelledby="deals-heading" className="mt-20">
          <SectionHead id="deals-heading" title="Biggest discounts right now" />
          <p className="-mt-2 mb-4 text-sm text-muted">
            Compared with each product&apos;s MRP on its cited source.
          </p>
          <ProductGrid products={deals} />
        </section>
      )}

      {categories.filter((c) => c.products.length > 0).map((c) => (
        <section key={c.slug} aria-labelledby={`row-${c.slug}`} className="mt-20">
          <SectionHead
            id={`row-${c.slug}`}
            title={c.name}
            subtitle={c.tagline}
            href={`/c/${c.slug}`}
            linkLabel={`See all ${c.products.length}`}
          />
          <ProductGrid products={c.products.slice(0, 5)} />
        </section>
      ))}
    </div>
  );
}

function SectionHead({
  id,
  title,
  subtitle,
  href,
  linkLabel,
}: {
  id: string;
  title: string;
  subtitle?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 border-b border-line pb-3">
      <div>
        <h2 id={id} className="text-2xl font-semibold tracking-tight text-ink">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {href && (
        <Link
          href={href}
          className="flex shrink-0 items-center gap-1 text-sm font-medium text-accent hover:text-accent-strong"
        >
          {linkLabel}
          <ChevronRight size={16} />
        </Link>
      )}
    </div>
  );
}
