"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cart, useCart, MAX_QTY } from "@/lib/cart";
import { CheckIcon } from "./icons";

export function AddToCart({ id }: { id: string }) {
  const router = useRouter();
  const line = useCart().find((l) => l.id === id);
  const atMax = (line?.qty ?? 0) >= MAX_QTY;

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <button
        type="button"
        disabled={atMax}
        onClick={() => {
          cart.add(id);
          router.push("/cart");
        }}
        className="h-12 flex-1 rounded-lg bg-accent px-6 text-base font-medium text-white transition-colors hover:bg-accent-strong active:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50"
      >
        Buy now
      </button>
      {line ? (
        <Link
          href="/cart"
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-accent px-6 text-base font-medium text-accent hover:bg-accent/5"
        >
          <CheckIcon size={18} />
          In cart ({line.qty}) — view cart
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => cart.add(id)}
          className="h-12 flex-1 rounded-lg border border-line bg-surface px-6 text-base font-medium text-ink transition-colors hover:border-ink-soft active:bg-canvas"
        >
          Add to cart
        </button>
      )}
    </div>
  );
}
