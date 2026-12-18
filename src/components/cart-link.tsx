"use client";

import Link from "next/link";
import { useCartCount } from "@/lib/cart";
import { CartIcon } from "./icons";

export function CartLink() {
  const count = useCartCount();
  return (
    <Link
      href="/cart"
      className="relative flex h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium text-ink hover:bg-canvas"
      aria-label={count ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart, empty"}
    >
      <CartIcon size={22} />
      <span className="hidden sm:inline">Cart</span>
      {count > 0 && (
        <span className="absolute left-6 top-1.5 min-w-5 rounded-full bg-accent px-1.5 text-center text-[11px] font-semibold leading-5 text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
