"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { cart, useCartSummary } from "@/lib/cart";
import { Summary } from "./cart-view";

type Errors = Partial<Record<"name" | "phone" | "address" | "city" | "pincode", string>>;

function validate(data: FormData): Errors {
  const e: Errors = {};
  const get = (k: string) => String(data.get(k) ?? "").trim();
  if (get("name").length < 2) e.name = "Enter the recipient's full name.";
  if (!/^[6-9]\d{9}$/.test(get("phone").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "")))
    e.phone = "Enter a 10-digit Indian mobile number.";
  if (get("address").length < 8) e.address = "Enter house number, street and area.";
  if (get("city").length < 2) e.city = "Enter a city.";
  if (!/^[1-9]\d{5}$/.test(get("pincode"))) e.pincode = "Enter a 6-digit PIN code.";
  return e;
}

export function CheckoutForm() {
  const router = useRouter();
  const summary = useCartSummary();
  const [errors, setErrors] = useState<Errors>({});
  const [placing, setPlacing] = useState(false);

  if (summary.items.length === 0 && !placing) {
    return (
      <div className="rounded-lg bg-surface px-6 py-20 text-center">
        <p className="text-lg font-medium text-ink">There&apos;s nothing to check out.</p>
        <Link href="/" className="mt-4 inline-block font-medium text-accent hover:text-accent-strong">
          Browse products
        </Link>
      </div>
    );
  }

  function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const data = new FormData(ev.currentTarget);
    const found = validate(data);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      ev.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setPlacing(true);
    const order = `SK${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
    sessionStorage.setItem(
      "shopkart-last-order",
      JSON.stringify({ order, total: summary.total, count: summary.count, name: data.get("name") }),
    );
    cart.clear();
    router.push("/checkout/success");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="rounded-lg bg-surface p-6">
        <h2 className="text-lg font-semibold text-ink">Delivery address</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field name="name" label="Full name" autoComplete="name" error={errors.name} />
          <Field
            name="phone"
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            error={errors.phone}
          />
          <Field
            name="address"
            label="House no., street, area"
            autoComplete="street-address"
            error={errors.address}
            wide
          />
          <Field name="city" label="City" autoComplete="address-level2" error={errors.city} />
          <Field
            name="pincode"
            label="PIN code"
            inputMode="numeric"
            maxLength={6}
            autoComplete="postal-code"
            error={errors.pincode}
          />
        </div>

        <h2 className="mt-10 text-lg font-semibold text-ink">Payment</h2>
        <p className="mt-2 rounded-md border border-line bg-canvas px-4 py-3 text-sm text-ink-soft">
          This is a demo store. Placing the order records nothing and charges nothing.
        </p>
      </div>

      <aside className="h-fit rounded-lg bg-surface p-6 lg:sticky lg:top-48">
        <h2 className="text-lg font-semibold text-ink">Order summary</h2>
        <Summary summary={summary} />
        <button
          type="submit"
          disabled={placing}
          className="mt-6 h-12 w-full rounded-lg bg-accent font-medium text-white hover:bg-accent-strong disabled:opacity-60"
        >
          {placing ? "Placing order…" : "Place demo order"}
        </button>
      </aside>
    </form>
  );
}

function Field({
  name,
  label,
  error,
  wide,
  ...rest
}: {
  name: string;
  label: string;
  error?: string;
  wide?: boolean;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `f-${name}`;
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-err` : undefined}
        className="mt-1.5 h-11 w-full rounded-md border border-line bg-surface px-3 text-[15px] text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 aria-[invalid=true]:border-danger"
        {...rest}
      />
      {error && (
        <p id={`${id}-err`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
