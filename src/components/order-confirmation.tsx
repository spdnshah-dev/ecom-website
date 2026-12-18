"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { formatINR } from "@/lib/catalog";
import { CheckIcon } from "./icons";

type Order = { order: string; total: number; count: number; name: string };

const noop = () => () => {};
let cachedRaw: string | null = null;
let cachedOrder: Order | null = null;

function readOrder(): Order | null {
  const raw = sessionStorage.getItem("shopkart-last-order");
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedOrder = raw ? (JSON.parse(raw) as Order) : null;
    } catch {
      cachedOrder = null;
    }
  }
  return cachedOrder;
}

export function OrderConfirmation() {
  const order = useSyncExternalStore(noop, readOrder, () => null);

  return (
    <div className="mx-auto max-w-lg rounded-lg bg-surface px-6 py-14 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/10 text-success">
        <CheckIcon size={26} />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">Demo order placed</h1>
      {order ? (
        <p className="mt-2 text-ink-soft">
          Thanks, {order.name}. Order {order.order} for {order.count} item
          {order.count === 1 ? "" : "s"} totalling {formatINR(order.total)} was recorded on this
          device only. Nothing was charged and nothing will ship.
        </p>
      ) : (
        <p className="mt-2 text-ink-soft">Nothing was charged and nothing will ship.</p>
      )}
      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center rounded-lg bg-accent px-6 font-medium text-white hover:bg-accent-strong"
      >
        Keep browsing
      </Link>
    </div>
  );
}
