import Link from "next/link";
import { discountPercent, formatINR, type Product } from "@/lib/catalog";
import { couponSaving } from "@/lib/offers";
import { Price } from "./price";
import { ProductImage } from "./product-image";

function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const off = discountPercent(product);
  const extra = couponSaving(product.price_inr);
  const keySpec = product.specs.slice(0, 2).map((s) => s.value).join(" · ");

  return (
    <Link
      href={`/p/${product.id}`}
      className="group flex h-full flex-col rounded-lg bg-surface p-3 ring-1 ring-transparent transition-shadow hover:shadow-[0_6px_24px_-12px_rgb(0_0_0/0.25)] hover:ring-line focus-visible:ring-accent"
    >
      <div className="relative aspect-square overflow-hidden rounded-md p-4">
        {off > 0 && (
          <span className="absolute left-0 top-0 z-10 rounded-br-md rounded-tl-md bg-deal px-2 py-1 text-xs font-semibold text-white">
            {off}% off
          </span>
        )}
        <ProductImage
          src={product.image.url}
          alt={product.name}
          priority={priority}
          className="h-full w-full transition-transform duration-200 group-hover:scale-[1.03]"
        />
      </div>
      <div className="mt-2 flex flex-1 flex-col gap-1 px-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">{product.brand}</p>
        <h3 className="line-clamp-2 text-[15px] leading-snug text-ink group-hover:text-accent">
          {product.name}
        </h3>
        {keySpec && <p className="line-clamp-1 text-sm text-muted">{keySpec}</p>}
        <div className="mt-auto space-y-1 pt-2">
          <Price product={product} />
          {extra > 0 && (
            <p className="text-xs font-medium text-accent">
              Extra {formatINR(extra)} off with SHOPKART10
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, eager = 0 }: { products: Product[]; eager?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < eager} />
        </li>
      ))}
    </ul>
  );
}

/** One row that scrolls sideways on small screens and becomes a grid on wide ones. */
export function ProductShelf({ products }: { products: Product[] }) {
  return (
    <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-5 lg:overflow-visible">
      {products.map((p) => (
        <li key={p.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-auto">
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}
