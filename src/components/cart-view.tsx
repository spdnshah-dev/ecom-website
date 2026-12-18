"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { cart, useCartSummary, MAX_QTY, type CartSummary } from "@/lib/cart";
import { formatINR } from "@/lib/catalog";
import { COUPONS } from "@/lib/offers";
import { ProductImage } from "./product-image";
import { TrashIcon } from "./icons";

export function CartView() {
  const summary = useCartSummary();

  if (summary.items.length === 0) {
    return (
      <div className="rounded-lg bg-surface px-6 py-20 text-center">
        <p className="text-lg font-medium text-ink">Your cart is empty.</p>
        <p className="mt-1 text-muted">Products you add stay here on this device.</p>
        <Link
          href="/"
          className="mt-6 inline-flex h-11 items-center rounded-lg bg-accent px-6 font-medium text-white hover:bg-accent-strong"
        >
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <ul className="divide-y divide-line rounded-lg bg-surface">
        {summary.items.map(({ product, qty }) => (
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

      <aside className="h-fit rounded-lg bg-surface p-6 lg:sticky lg:top-48">
        <CouponBox summary={summary} />
        <h2 className="mt-6 text-lg font-semibold text-ink">Order summary</h2>
        <Summary summary={summary} />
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

function CouponBox({ summary }: { summary: CartSummary }) {
  const [code, setCode] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (code.trim()) cart.setCoupon(code);
    setCode("");
  }

  if (summary.coupon) {
    return (
      <div className="rounded-md border border-line px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm">
            <span className="font-medium text-ink">{summary.coupon}</span>{" "}
            {summary.couponError ? (
              <span className="text-danger">not applied</span>
            ) : (
              <span className="text-success">applied</span>
            )}
          </p>
          <button
            type="button"
            onClick={() => cart.setCoupon(null)}
            className="text-sm font-medium text-accent hover:text-accent-strong"
          >
            Remove
          </button>
        </div>
        {summary.couponError && <p className="mt-1 text-sm text-danger">{summary.couponError}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="coupon" className="text-sm font-medium text-ink">
        Coupon code
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="coupon"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="e.g. SHOPKART10"
          className="h-11 min-w-0 flex-1 rounded-md border border-line px-3 text-[15px] uppercase placeholder:normal-case focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
        <button
          type="submit"
          className="h-11 rounded-md border border-ink px-4 text-sm font-medium text-ink hover:bg-canvas"
        >
          Apply
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">
        Try {COUPONS.map((c) => c.code).join(" or ")}.
      </p>
    </form>
  );
}

export function Summary({ summary }: { summary: CartSummary }) {
  const priceDrop = summary.mrp - summary.subtotal;
  const saved = summary.mrp - summary.total;
  return (
    <>
      <dl className="mt-4 space-y-3 text-sm">
        <Row label={`MRP (${summary.count} item${summary.count === 1 ? "" : "s"})`}>
          {formatINR(summary.mrp)}
        </Row>
        {priceDrop > 0 && (
          <Row label="Price drop" tone="success">
            − {formatINR(priceDrop)}
          </Row>
        )}
        {summary.offers.map((o) => (
          <Row key={o.label} label={o.label} tone="success">
            − {formatINR(o.amount)}
          </Row>
        ))}
        <Row label="Delivery" tone="success">
          Free
        </Row>
        <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
          <dt className="text-ink">Total</dt>
          <dd className="tabular-nums text-ink">{formatINR(summary.total)}</dd>
        </div>
      </dl>
      {saved > 0 && (
        <p className="mt-3 rounded-md bg-success/10 px-3 py-2 text-sm font-medium text-success">
          You save {formatINR(saved)} on this order.
        </p>
      )}
    </>
  );
}

function Row({
  label,
  tone,
  children,
}: {
  label: string;
  tone?: "success";
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-soft">{label}</dt>
      <dd className={`tabular-nums ${tone === "success" ? "text-success" : "text-ink"}`}>{children}</dd>
    </div>
  );
}
