"use client";

import { useSyncExternalStore } from "react";

export type CartLine = { id: string; qty: number };

const KEY = "shopkart-cart-v1";
const EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();
let cache: CartLine[] | null = null;

function read(): CartLine[] {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(parsed)
      ? parsed.filter(
          (l): l is CartLine =>
            typeof l?.id === "string" && Number.isInteger(l?.qty) && l.qty > 0,
        )
      : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(lines: CartLine[]) {
  cache = lines;
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    // storage full or blocked: keep the in-memory cart for this visit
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

export const MAX_QTY = 5;

export const cart = {
  add(id: string, qty = 1) {
    const lines = read();
    const found = lines.find((l) => l.id === id);
    write(
      found
        ? lines.map((l) =>
            l.id === id ? { ...l, qty: Math.min(MAX_QTY, l.qty + qty) } : l,
          )
        : [...lines, { id, qty: Math.min(MAX_QTY, qty) }],
    );
  },
  setQty(id: string, qty: number) {
    if (qty <= 0) return cart.remove(id);
    write(read().map((l) => (l.id === id ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)));
  },
  remove(id: string) {
    write(read().filter((l) => l.id !== id));
  },
  clear() {
    write([]);
  },
};

export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function useCartCount(): number {
  return useCart().reduce((n, l) => n + l.qty, 0);
}
