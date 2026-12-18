import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  CATALOG_AS_OF,
  allProducts,
  formatAsOf,
  getCategory,
  getProduct,
} from "@/lib/catalog";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Price } from "@/components/price";
import { ProductImage } from "@/components/product-image";
import { AddToCart } from "@/components/add-to-cart";
import { ProductGrid } from "@/components/product-card";
import { ExternalIcon } from "@/components/icons";

export function generateStaticParams() {
  return allProducts.map((p) => ({ id: p.id }));
}

export async function generateMetadata(props: PageProps<"/p/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const product = getProduct(id);
  if (!product) return {};
  return { title: product.name, description: product.description };
}

export default async function ProductPage(props: PageProps<"/p/[id]">) {
  const { id } = await props.params;
  const product = getProduct(id);
  if (!product) notFound();
  const category = getCategory(product.category)!;
  const related = category.products.filter((p) => p.id !== product.id).slice(0, 5);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: category.name, href: `/c/${category.slug}` },
          { label: product.name },
        ]}
      />

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <figure className="lg:sticky lg:top-36 lg:self-start">
          <div className="aspect-square overflow-hidden rounded-lg bg-surface p-8">
            <ProductImage
              src={product.image.url}
              alt={product.image.caption || product.name}
              priority
              className="h-full w-full"
            />
          </div>
          {product.image.url ? (
          <figcaption className="mt-3 text-xs leading-relaxed text-muted">
            {!product.image.exact_model && (
              <span className="font-medium text-ink-soft">Representative photo: </span>
            )}
            {product.image.caption}. Photo by {product.image.author},{" "}
            <a
              href={product.image.page_url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-line underline-offset-2 hover:text-accent"
            >
              {product.image.license}
            </a>
            .
          </figcaption>
          ) : (
            <figcaption className="mt-3 text-xs text-muted">
              No freely licensed photo of this product was found.
            </figcaption>
          )}
        </figure>

        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted">{product.brand}</p>
          <h1 className="mt-1 text-3xl font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
            {product.name}
          </h1>

          <div className="mt-6">
            <Price product={product} size="lg" />
            <p className="mt-2 text-sm text-muted">
              Price from{" "}
              <a
                href={product.price_source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-ink-soft underline decoration-line underline-offset-2 hover:text-accent"
              >
                {product.price_source_name}
                <ExternalIcon size={13} />
              </a>
              , {formatAsOf(CATALOG_AS_OF)}. Inclusive of all taxes.
            </p>
            {product.verification === "search" && (
              <p className="mt-1 text-sm text-muted">
                Taken from a search result for this source and confirmed by a second, independent
                search. Not checked on the page itself, so confirm before relying on it.
              </p>
            )}
            {product.verification === "search-unchecked" && (
              <p className="mt-1 text-sm text-muted">
                Taken from a search result for this source. Not yet confirmed by a second search or
                on the page itself, so confirm before relying on it.
              </p>
            )}
            {product.notes && <p className="mt-1 text-sm text-muted">{product.notes}</p>}
          </div>

          <div className="mt-8">
            <AddToCart id={product.id} />
          </div>

          <section className="mt-10" aria-labelledby="about-heading">
            <h2 id="about-heading" className="text-lg font-semibold text-ink">
              About this product
            </h2>
            <p className="mt-2 max-w-prose leading-relaxed text-ink-soft">{product.description}</p>
          </section>

          <section className="mt-10" aria-labelledby="specs-heading">
            <h2 id="specs-heading" className="text-lg font-semibold text-ink">
              Specifications
            </h2>
            <dl className="mt-3 divide-y divide-line border-y border-line">
              {product.specs.map((s) => (
                <div key={s.label} className="grid grid-cols-[minmax(110px,1fr)_2fr] gap-4 py-3 text-sm">
                  <dt className="text-muted">{s.label}</dt>
                  <dd className="text-ink">{s.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-24">
          <h2
            id="related-heading"
            className="mb-4 border-b border-line pb-3 text-2xl font-semibold tracking-tight text-ink"
          >
            More in {category.name}
          </h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
