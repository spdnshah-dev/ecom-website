"use client";

import Link from "next/link";
import { cart, useCart, MAX_QTY } from "@/lib/cart";
import { formatINR, getProduct, type Product } from "@/lib/catalog";
import { ProductImage } from "./product-image";
import { TrashIcon } from "./icons";

export type CartItem = { product: Product; qty: number };

export function useCartItems(): CartItem[] {
  return useCart()
    .map((l) => ({ product: getProduct(l.id), qty: l.qty }))
    .filter((i): i is CartItem => Boolean(i.product));
}

export function totals(items: CartItem[]) {
  const mrp = items.reduce((s, i) => s + i.product.mrp_inr * i.qty, 0);
  const price = items.reduce((s, i) => s + i.product.price_inr * i.qty, 0);
  return { mrp, price, savings: mrp - price, count: items.reduce((n, i) => n + i.qty, 0) };
}

export function CartView() {
  const items = useCartItems();

  if (items.length === 0) {
    return (
      <div className="rounded-lg bg-surface px-6 py-20 text-center">
        <p className="text-lg font-medium text-ink">Your cart is empty.</p>
        <p className="mt-1 text-muted">Products you add will stay here on this device.</p>
        <Link
          href="/"
          className="mt-6 inline-flex h-11 items-center rounded-lg bg-accent px-6 font-medium text-white hover:bg-accent-strong"
        >
          Browse products
        </Link>
      </div>
    );
  }

  const t = totals(items);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <ul className="divide-y divide-line rounded-lg bg-surface">
        {items.map(({ product, qty }) => (
          <li key={product.id} className="flex gap-4 p-4 sm:gap-6 sm:p-6">
            <Link href={`/p/${product.id}`} className="size-24 shrink-0 sm:size-28">
              <ProductImage src={product.image.url} alt={product.name} className="h-full w-full" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <Link href={`/p/${product.id}`} className="line-clamp-2 text-ink hover:text-accent">
                {product.name}
              </Link>
              <p className="mt-1 text-sm text-muted">{product.brand}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                <div className="flex items-center gap-3">
                  <label className="sr-only" htmlFor={`qty-${product.id}`}>
                    Quantity for {product.name}
                  </label>
                  <select
                    id={`qty-${product.id}`}
                    value={qty}
                    onChange={(e) => cart.setQty(product.id, Number(e.target.value))}
                    className="h-10 rounded-md border border-line bg-surface px-3 text-sm"
                  >
                    {Array.from({ length: MAX_QTY }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        Qty {n}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => cart.remove(product.id)}
                    className="flex h-10 items-center gap-1.5 rounded-md px-2 text-sm text-muted hover:text-danger"
                  >
                    <TrashIcon size={16} />
                    Remove
                  </button>
                </div>
                <p className="font-semibold tabular-nums text-ink">
                  {formatINR(product.price_inr * qty)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-lg bg-surface p-6 lg:sticky lg:top-36">
        <h2 className="text-lg font-semibold text-ink">Order summary</h2>
        <Summary {...t} />
        <Link
          href="/checkout"
          className="mt-6 flex h-12 items-center justify-center rounded-lg bg-accent font-medium text-white hover:bg-accent-strong"
        >
          Go to checkout
        </Link>
      </aside>
    </div>
  );
}

export function Summary({
  mrp,
  price,
  savings,
  count,
}: {
  mrp: number;
  price: number;
  savings: number;
  count: number;
}) {
  return (
    <dl className="mt-4 space-y-3 text-sm">
      <div className="flex justify-between">
        <dt className="text-ink-soft">
          MRP ({count} item{count === 1 ? "" : "s"})
        </dt>
        <dd className="tabular-nums text-ink">{formatINR(mrp)}</dd>
      </div>
      {savings > 0 && (
        <div className="flex justify-between">
          <dt className="text-ink-soft">Discount</dt>
          <dd className="tabular-nums text-success">− {formatINR(savings)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-ink-soft">Delivery</dt>
        <dd className="text-success">Free</dd>
      </div>
      <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
        <dt className="text-ink">Total</dt>
        <dd className="tabular-nums text-ink">{formatINR(price)}</dd>
      </div>
    </dl>
  );
}
