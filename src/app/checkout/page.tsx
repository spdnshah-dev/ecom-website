import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout-form";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
      <h1 className="mb-6 text-3xl font-semibold tracking-[-0.02em] text-ink">Checkout</h1>
      <CheckoutForm />
    </div>
  );
}
