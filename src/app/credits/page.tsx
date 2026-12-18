import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG_AS_OF, categories, formatAsOf, formatINR } from "@/lib/catalog";

export const metadata: Metadata = { title: "Image credits and price sources" };

export default function CreditsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-[-0.02em] text-ink">
        Image credits and price sources
      </h1>
      <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">
        Product photos are freely licensed images from Wikimedia Commons, credited below; follow
        each link for the exact licence and author. Where no free photo of the exact model exists, a
        representative photo is used and labelled. Prices come from search results citing the
        linked sources, collected on {formatAsOf(CATALOG_AS_OF)}, and were not read on the pages
        themselves. Each product page says whether its price has also been confirmed by a second,
        independent search.
      </p>

      {categories.filter((c) => c.products.length > 0).map((c) => (
        <section key={c.slug} className="mt-12" aria-labelledby={`cr-${c.slug}`}>
          <h2 id={`cr-${c.slug}`} className="border-b border-line pb-2 text-xl font-semibold text-ink">
            {c.name}
          </h2>
          <ul className="divide-y divide-line">
            {c.products.map((p) => (
              <li key={p.id} className="grid gap-1 py-3 text-sm sm:grid-cols-[1.2fr_1fr_1fr] sm:gap-4">
                <Link href={`/p/${p.id}`} className="font-medium text-ink hover:text-accent">
                  {p.name}
                </Link>
                <span className="text-ink-soft">
                  {formatINR(p.price_inr)} ·{" "}
                  <a
                    href={p.price_source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-line underline-offset-2 hover:text-accent"
                  >
                    {p.price_source_name}
                  </a>
                </span>
                {p.image.url ? (
                <span className="text-ink-soft">
                  {p.image.exact_model ? "" : "Representative · "}
                  {p.image.author} ·{" "}
                  <a
                    href={p.image.page_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-line underline-offset-2 hover:text-accent"
                  >
                    {p.image.license}
                  </a>
                </span>
                ) : (
                  <span className="text-muted">No free photo found</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
