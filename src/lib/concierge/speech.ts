import type { Product } from "@/lib/catalog";

/**
 * Helpers that turn catalogue text into words a text-to-speech engine reads
 * cleanly: no currency or maths symbols, no unit abbreviations, no markdown.
 */

const grouped = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** 137490 -> "137,490". International grouping reads more reliably than lakh grouping. */
export function spokenNumber(n: number): string {
  return grouped.format(n);
}

export function spokenRupees(n: number): string {
  return `${spokenNumber(n)} rupees`;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-12-18" -> "18 December 2026". */
export function spokenDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

const UNIT_WORDS: [RegExp, string][] = [
  [/(\d)\s*TB\b/g, "$1 terabyte"],
  [/(\d)\s*GB\b/g, "$1 gigabytes"],
  [/(\d)\s*mAh\b/gi, "$1 milliamp hours"],
  [/(\d)\s*Wh\b/g, "$1 watt hours"],
  [/(\d)\s*W\b/g, "$1 watts"],
  [/(\d)\s*GHz\b/gi, "$1 gigahertz"],
  [/(\d)\s*Hz\b/gi, "$1 hertz"],
  [/(\d)\s*MP\b/g, "$1 megapixel"],
  [/(\d)\s*kg\b/gi, "$1 kilograms"],
  [/(\d)\s*g\b/g, "$1 grams"],
  [/(\d)\s*mm\b/g, "$1 millimetres"],
  [/(\d)\s*cm\b/g, "$1 centimetres"],
  [/(\d)\s*x\s*(\d)/g, "$1 by $2"],
];

/** Lakh-grouped rupee amounts ("1,37,490") regrouped internationally ("137,490"). */
function regroup(amount: string): string {
  return spokenNumber(Number(amount.replace(/,/g, "")));
}

/**
 * Rewrites free text for speech. Removes symbols and spells out units.
 * The result contains only letters, digits, spaces and the punctuation , . '
 */
export function speakable(text: string): string {
  let s = text
    .replace(/(?:₹|Rs\.?\s*)(\d[\d,]*)/g, (_, a: string) => `${regroup(a)} rupees`)
    .replace(/(\d+(?:\.\d+)?)\s*%/g, "$1 percent")
    .replace(/~\s*/g, "about ")
    .replace(/@\s*/g, "at ")
    .replace(/\s*\+\s*/g, " plus ")
    .replace(/&/g, " and ")
    .replace(/\bWi-?Fi\b/gi, "Wi Fi")
    .replace(/(\d+(?:\.\d+)?)-inch/gi, "$1 inch");
  for (const [re, words] of UNIT_WORDS) s = s.replace(re, words);
  return s
    .replace(/[()[\]{}"“”*_#`|]/g, " ")
    .replace(/(\w)\/(\w)/g, "$1 or $2")
    .replace(/[-–—/:;]/g, " ")
    .replace(/[^A-Za-z0-9 ,.']/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Tokens that look like retailer SKU or model codes: long, with both letters and digits. */
const isSkuCode = (t: string) =>
  t.length >= 6 && /[a-z]/i.test(t) && /\d/.test(t) && !/^\d+(GB|TB)$/i.test(t) && !/-inch$/i.test(t);

/** A paren group worth keeping in the spoken name: a short model tag like "3a", "A16", "M4". */
function keepParenGroup(inner: string): string | null {
  const first = inner.split(",")[0].trim();
  if (/^\d{4}$/.test(first)) return null; // a year
  if (/\d+\s*(GB|TB)/i.test(first)) return null; // a memory configuration
  const words = first.split(/\s+/);
  if (words.length > 2 || words.some(isSkuCode)) return null;
  return first;
}

/**
 * A short, speakable product name: the model without SKU codes, memory
 * configuration or the processor line. "Lenovo Legion 5 (2025) 15AHP10
 * 83M00073IN Ryzen 7 260, RTX 5050, 16GB RAM / 1TB SSD" -> "Lenovo Legion 5".
 */
export function spokenName(product: Pick<Product, "name">): string {
  let name = product.name;
  const paren = name.indexOf("(");
  if (paren >= 0) {
    const close = name.indexOf(")", paren);
    const tag = keepParenGroup(name.slice(paren + 1, close < 0 ? undefined : close));
    name = name.slice(0, paren) + (tag ? ` ${tag}` : "");
  }
  // Cut configuration tails: "Wi-Fi 12GB + 128GB", "8GB + 128GB", "16GB RAM / 512GB SSD".
  name = name.replace(/\s+(Wi-?Fi\b|\d+\s*GB\b|Intel\b|AMD\b|Ryzen\b|Core\b|Snapdragon\b).*$/i, "");
  name = name
    .split(/\s+/)
    .filter((t) => !isSkuCode(t))
    .join(" ");
  return speakable(name);
}

export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
