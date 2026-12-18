import Link from "next/link";
import { categories } from "@/lib/catalog";
import { SearchIcon } from "./icons";
import { CartLink } from "./cart-link";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
      <p className="bg-ink px-4 py-2 text-center text-xs text-white sm:text-sm">
        Extra 10% off with code <span className="font-semibold">SHOPKART10</span>
        <span className="hidden sm:inline"> · Free delivery on every order</span>
      </p>
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:gap-8 sm:px-6">
        <Link
          href="/"
          className="shrink-0 text-xl font-semibold tracking-tight text-ink"
          aria-label="Shopkart home"
        >
          shop<span className="text-accent">kart</span>
        </Link>

        <form action="/search" role="search" className="relative min-w-0 flex-1">
          <label htmlFor="site-search" className="sr-only">
            Search products
          </label>
          <SearchIcon
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            id="site-search"
            name="q"
            type="search"
            placeholder="Search phones, laptops, tablets…"
            className="h-11 w-full rounded-lg border border-line bg-canvas pl-10 pr-3 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </form>

        <CartLink />
      </div>

      <nav aria-label="Categories" className="border-t border-line">
        <ul className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2 sm:px-4">
          {categories.map((c) => (
            <li key={c.slug} className="shrink-0">
              <Link
                href={`/c/${c.slug}`}
                className="block px-3 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:text-accent focus-visible:text-accent"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
