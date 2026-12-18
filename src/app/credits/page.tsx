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
        Product photos are free-licence images from Wikimedia Commons, Unsplash or Pexels and are
        credited below. Where no free photo of the exact model exists, a representative photo is
        used and labelled. Prices were read from the linked sources on {formatAsOf(CATALOG_AS_OF)}.
      </p>

      {categories.map((c) => (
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
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
