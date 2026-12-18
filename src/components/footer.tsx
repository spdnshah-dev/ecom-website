import Link from "next/link";
import { CATALOG_AS_OF, categories, formatAsOf } from "@/lib/catalog";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
        <div className="max-w-md">
          <p className="text-lg font-semibold tracking-tight text-ink">
            shop<span className="text-accent">kart</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            Shopkart is a demo store. Prices come from search results citing Indian sources,
            collected on {formatAsOf(CATALOG_AS_OF)}, and may have changed. Orders placed here are not real and
            nothing is charged.
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Shop</p>
          <ul className="mt-3 space-y-2 text-sm">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/c/${c.slug}`} className="text-ink-soft hover:text-accent">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">About</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/credits" className="text-ink-soft hover:text-accent">
                Image credits and price sources
              </Link>
            </li>
            <li>
              <Link href="/cart" className="text-ink-soft hover:text-accent">
                Your cart
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
