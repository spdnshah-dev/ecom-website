import Link from "next/link";
import {
  allProducts,
  categories,
  discountPercent,
  formatINR,
  getProduct,
  type Product,
} from "@/lib/catalog";
import { COMBO, COUPONS, couponSaving } from "@/lib/offers";
import { HeroCarousel, type Slide } from "@/components/hero-carousel";
import { ProductShelf } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { ChevronRight } from "@/components/icons";

function buildSlides(): Slide[] {
  const slides: Slide[] = [];

  const iphone = getProduct("mobiles-apple-iphone-17-256gb");
  if (iphone) {
    const save = couponSaving(iphone.price_inr);
    slides.push({
      id: "iphone",
      eyebrow: "Coupon SHOPKART10",
      title: `iPhone 17 at ${formatINR(iphone.price_inr - save)}`,
      body: `${formatINR(save)} off the ${formatINR(iphone.price_inr)} price with code SHOPKART10 at checkout.`,
      cta: { label: "Shop iPhone 17", href: `/p/${iphone.id}` },
      image: { src: iphone.image.url, alt: iphone.name },
      tone: "bg-hero-1",
    });
  }

  const drop = [...allProducts].sort((a, b) => discountPercent(b) - discountPercent(a))[0];
  if (drop && discountPercent(drop) > 0) {
    slides.push({
      id: "drop",
      eyebrow: `${discountPercent(drop)}% off MRP`,
      title: `${formatINR(drop.mrp_inr - drop.price_inr)} off ${drop.name.split(" (")[0]}`,
      body: `Now ${formatINR(drop.price_inr)}, down from an MRP of ${formatINR(drop.mrp_inr)}.`,
      cta: { label: "See the deal", href: `/p/${drop.id}` },
      image: { src: drop.image.url, alt: drop.image.caption || drop.name },
      tone: "bg-hero-2",
    });
  }

  const ipad = getProduct("tablets-apple-ipad-a16-128gb-wifi");
  if (ipad) {
    slides.push({
      id: "tablets",
      eyebrow: "Coupon TABLET2K",
      title: `iPad at ${formatINR(ipad.price_inr - 2000)}`,
      body: "₹2,000 off any tablet above ₹25,000. Add a laptop too and save ₹3,000 more.",
      cta: { label: "Shop tablets", href: "/c/tablets" },
      image: { src: ipad.image.url, alt: ipad.name },
      tone: "bg-hero-3",
    });
  }

  return slides;
}

export default function Home() {
  const priceDrops = allProducts
    .filter((p) => discountPercent(p) > 0)
    .sort((a, b) => discountPercent(b) - discountPercent(a));
  const flagshipPhones = allProducts
    .filter((p) => p.category === "mobiles" && couponSaving(p.price_inr) >= 5000)
    .sort((a, b) => b.price_inr - a.price_inr);
  const under30k = allProducts
    .filter((p) => p.price_inr < 30000)
    .sort((a, b) => a.price_inr - b.price_inr);
  const brands = Array.from(new Set(allProducts.map((p) => p.brand))).sort((a, b) =>
    a.localeCompare(b),
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6">
      <HeroCarousel slides={buildSlides()} />
      <OfferStrip />

      <section aria-labelledby="cats-heading" className="mt-14">
        <SectionHead id="cats-heading" title="Shop by category" />
        <ul className="grid gap-3 sm:grid-cols-3">
          {categories.map((c) => {
            const cover = c.products.find((p) => p.image.exact_model) ?? c.products[0];
            const from = Math.min(...c.products.map((p) => p.price_inr));
            return (
              <li key={c.slug}>
                <Link
                  href={`/c/${c.slug}`}
                  className="group flex items-center gap-4 rounded-lg bg-surface p-4 ring-1 ring-transparent transition-shadow hover:shadow-[0_6px_24px_-12px_rgb(0_0_0/0.25)] hover:ring-line"
                >
                  <div className="size-24 shrink-0">
                    <ProductImage src={cover.image.url} alt="" className="h-full w-full" />
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-ink group-hover:text-accent">{c.name}</p>
                    <p className="text-sm text-muted">
                      {c.products.length} products · from {formatINR(from)}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <Shelf id="drops" title="Price drops" subtitle="Below MRP on the cited source." products={priceDrops} />
      <Shelf
        id="flagship"
        title="Flagship phones, ₹5,000 off with SHOPKART10"
        subtitle="The coupon takes 10% off, up to ₹5,000, on carts above ₹20,000."
        products={flagshipPhones}
        href="/c/mobiles"
      />
      <Shelf
        id="budget"
        title="Under ₹30,000"
        subtitle="Sorted from the lowest price."
        products={under30k}
      />
      {categories.map((c) => (
        <Shelf
          key={c.slug}
          id={`top-${c.slug}`}
          title={`More in ${c.name}`}
          products={c.products.slice(0, 5)}
          href={`/c/${c.slug}`}
          linkLabel={`See all ${c.products.length}`}
        />
      ))}

      <section aria-labelledby="brands-heading" className="mt-14">
        <SectionHead id="brands-heading" title="Shop by brand" />
        <ul className="flex flex-wrap gap-2">
          {brands.map((b) => (
            <li key={b}>
              <Link
                href={`/search?q=${encodeURIComponent(b)}`}
                className="inline-flex h-11 items-center rounded-full border border-line bg-surface px-5 text-sm font-medium text-ink-soft hover:border-accent hover:text-accent"
              >
                {b}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function OfferStrip() {
  const offers = [
    { title: "Free delivery", body: "On every order, no minimum.", code: undefined },
    ...COUPONS.map((c) => ({ title: c.title, body: c.terms, code: c.code })),
    { title: COMBO.title, body: COMBO.terms, code: undefined },
  ];
  return (
    <section aria-label="Offers" className="mt-4">
      <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-4">
        {offers.map((o) => (
          <li
            key={o.title}
            className="w-[72%] shrink-0 snap-start rounded-lg border border-dashed border-accent/40 bg-surface p-4 sm:w-auto"
          >
            <p className="font-semibold text-ink">{o.title}</p>
            <p className="mt-1 text-sm leading-snug text-muted">{o.body}</p>
            {o.code && (
              <p className="mt-3 inline-block rounded bg-accent/10 px-2 py-1 font-mono text-xs font-semibold tracking-wide text-accent">
                {o.code}
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Demo offers, applied in the cart. Nothing is charged.</p>
    </section>
  );
}

function Shelf({
  id,
  title,
  subtitle,
  products,
  href,
  linkLabel = "See all",
}: {
  id: string;
  title: string;
  subtitle?: string;
  products: Product[];
  href?: string;
  linkLabel?: string;
}) {
  if (products.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-14">
      <SectionHead id={id} title={title} subtitle={subtitle} href={href} linkLabel={linkLabel} />
      <ProductShelf products={products.slice(0, 10)} />
    </section>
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
    <div className="mb-4 flex items-end justify-between gap-4">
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
