import Link from "next/link";
import type { Product } from "@/lib/catalog";
import { Price } from "./price";
import { ProductImage } from "./product-image";

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const keySpec = product.specs.slice(0, 2).map((s) => s.value).join(" · ");
  return (
    <Link
      href={`/p/${product.id}`}
      className="group flex flex-col rounded-lg p-3 transition-colors hover:bg-surface focus-visible:bg-surface"
    >
      <div className="aspect-square overflow-hidden rounded-md bg-surface p-4">
        <ProductImage
          src={product.image.url}
          alt={product.name}
          priority={priority}
          className="h-full w-full transition-transform duration-200 group-hover:scale-[1.03]"
        />
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">{product.brand}</p>
        <h3 className="line-clamp-2 text-[15px] leading-snug text-ink group-hover:text-accent">
          {product.name}
        </h3>
        {keySpec && <p className="line-clamp-1 text-sm text-muted">{keySpec}</p>}
        <div className="mt-auto pt-1">
          <Price product={product} />
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, eager = 0 }: { products: Product[]; eager?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < eager} />
        </li>
      ))}
    </ul>
  );
}
