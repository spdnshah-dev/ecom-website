import type { Metadata } from "next";
import { CartView } from "@/components/cart-view";

export const metadata: Metadata = { title: "Cart" };

export default function CartPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
      <h1 className="mb-6 text-3xl font-semibold tracking-[-0.02em] text-ink">Your cart</h1>
      <CartView />
    </div>
  );
}
