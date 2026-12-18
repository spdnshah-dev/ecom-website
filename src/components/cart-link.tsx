"use client";

import Link from "next/link";
import { useCartCount } from "@/lib/cart";
import { CartIcon } from "./icons";

export function CartLink() {
  const count = useCartCount();
  return (
    <Link
      href="/cart"
      className="flex h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink hover:bg-canvas"
      aria-label={count ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart, empty"}
    >
      <span className="relative">
        <CartIcon size={22} />
        {count > 0 && (
          <span className="absolute -right-2.5 -top-2 min-w-5 rounded-full bg-accent px-1.5 text-center text-[11px] font-semibold leading-5 text-white">
            {count}
          </span>
        )}
      </span>
      <span className="hidden sm:inline">Cart</span>
    </Link>
  );
}
