"use client";

import { useSyncExternalStore } from "react";
import { getProduct, type Product } from "./catalog";
import { applyOffers, type OfferLine } from "./offers";

type CartLine = { id: string; qty: number };
type CartState = { lines: CartLine[]; coupon: string | null };

export const MAX_QTY = 5;

const KEY = "shopkart-cart-v2";
const EMPTY: CartState = { lines: [], coupon: null };
const listeners = new Set<() => void>();
let cache: CartState | null = null;

function read(): CartState {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const lines = Array.isArray(parsed?.lines)
      ? parsed.lines.filter(
          (l: CartLine) => typeof l?.id === "string" && Number.isInteger(l?.qty) && l.qty > 0,
        )
      : [];
    cache = { lines, coupon: typeof parsed?.coupon === "string" ? parsed.coupon : null };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: CartState) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked or full: keep the in-memory cart for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const clamp = (qty: number) => Math.min(MAX_QTY, qty);

export const cart = {
  add(id: string) {
    const { lines, coupon } = read();
    const found = lines.some((l) => l.id === id);
    write({
      coupon,
      lines: found
        ? lines.map((l) => (l.id === id ? { ...l, qty: clamp(l.qty + 1) } : l))
        : [...lines, { id, qty: 1 }],
    });
  },
  setQty(id: string, qty: number) {
    const state = read();
    write({ ...state, lines: state.lines.map((l) => (l.id === id ? { ...l, qty: clamp(qty) } : l)) });
  },
  remove(id: string) {
    const state = read();
    write({ ...state, lines: state.lines.filter((l) => l.id !== id) });
  },
  setCoupon(code: string | null) {
    write({ ...read(), coupon: code ? code.trim().toUpperCase() : null });
  },
  clear() {
    write(EMPTY);
  },
};

function useCartState(): CartState {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function useCartCount(): number {
  return useCartState().lines.reduce((n, l) => n + l.qty, 0);
}

export function useCartQty(id: string): number {
  return useCartState().lines.find((l) => l.id === id)?.qty ?? 0;
}

type CartItem = { product: Product; qty: number };

export type CartSummary = {
  items: CartItem[];
  coupon: string | null;
  couponError?: string;
  count: number;
  mrp: number;
  subtotal: number;
  offers: OfferLine[];
  total: number;
};

function summarize(state: CartState): CartSummary {
  const items = state.lines.flatMap((l) => {
    const product = getProduct(l.id);
    return product ? [{ product, qty: l.qty }] : [];
  });
  const mrp = items.reduce((s, i) => s + i.product.mrp_inr * i.qty, 0);
  const subtotal = items.reduce((s, i) => s + i.product.price_inr * i.qty, 0);
  const { lines: offers, couponError } = applyOffers(items, state.coupon);
  const total = Math.max(0, subtotal - offers.reduce((s, o) => s + o.amount, 0));
  return {
    items,
    coupon: state.coupon,
    couponError,
    count: items.reduce((n, i) => n + i.qty, 0),
    mrp,
    subtotal,
    offers,
    total,
  };
}

export function useCartSummary(): CartSummary {
  return summarize(useCartState());
}
