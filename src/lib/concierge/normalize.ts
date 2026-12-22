import type { Product } from "@/lib/catalog";

/**
 * Turns a product's free-text specs into structured fields.
 *
 * Every value comes from the product's own record: its specs, and (for RAM,
 * storage, display size and tablet connectivity) its name, plus its notes for
 * stylus support. When a value cannot be read from that data it is `null`.
 * Nothing is filled in from general knowledge of the device.
 */

type Spec = Product["specs"][number];

export type Battery = { value: number; unit: "mAh" | "Wh" };

export type CommonSpecs = {
  display_size_inches: number | null;
  display_type: string | null;
  display_resolution: string | null;
  refresh_rate_hz: number | null;
  processor: string | null;
  ram_gb: number | null;
  storage_gb: number | null;
  battery: Battery | null;
  charging_watts: number | null;
  os: string | null;
  /** Weight exactly as listed, for example "2.29kg" or "510 g". */
  weight: string | null;
};

export type MobileSpecs = {
  main_camera_mp: number | null;
  front_camera_mp: number | null;
  ip_rating: string | null;
};

export type LaptopSpecs = {
  graphics: string | null;
  has_dedicated_gpu: boolean | null;
  npu: string | null;
};

export type TabletSpecs = {
  connectivity: string | null;
  stylus_support: boolean | null;
  /** The wording that stylus support was read from. */
  stylus_note: string | null;
};

export type NormalizedSpecs = CommonSpecs &
  Partial<MobileSpecs> &
  Partial<LaptopSpecs> &
  Partial<TabletSpecs>;

/** Field names that apply to every product, in display order. */
export const COMMON_FIELDS = [
  "display_size_inches",
  "display_type",
  "display_resolution",
  "refresh_rate_hz",
  "processor",
  "ram_gb",
  "storage_gb",
  "battery",
  "charging_watts",
  "os",
  "weight",
] as const;

export const CATEGORY_FIELDS: Record<string, readonly string[]> = {
  mobiles: ["main_camera_mp", "front_camera_mp", "ip_rating"],
  laptops: ["graphics", "has_dedicated_gpu", "npu"],
  tablets: ["connectivity", "stylus_support"],
};

/** Every normalized field for a category, common fields first. */
export function fieldsFor(category: string): string[] {
  return [...COMMON_FIELDS, ...(CATEGORY_FIELDS[category] ?? [])];
}

// Label synonyms seen in catalog.json. Matching is case-insensitive.
const LABELS = {
  processor: ["chip", "processor"],
  display: ["display"],
  memory: ["ram", "memory"],
  memoryStorage: ["ram / storage", "memory / storage"],
  storage: ["storage"],
  battery: ["battery"],
  charging: ["charging"],
  os: ["os", "software"],
  weight: ["weight"],
  build: ["build"],
  rearCamera: ["rear cameras", "rear camera", "main camera"],
  frontCamera: ["front camera"],
  durability: ["durability", "build"],
  graphics: ["graphics"],
  npu: ["npu"],
  connectivity: ["connectivity"],
  stylus: ["stylus"],
};

function spec(specs: Spec[], labels: string[]): string | null {
  const found = specs.find((s) => labels.includes(s.label.trim().toLowerCase()));
  return found ? found.value : null;
}

const num = (s: string) => Number(s.replace(/,/g, ""));

/** "512GB" -> 512, "1TB" -> 1024. Returns null for anything else. */
function toGb(amount: string, unit: string): number {
  return unit.toUpperCase() === "TB" ? num(amount) * 1024 : num(amount);
}

/** True when a memory or storage value is a range or a choice, not one configuration. */
function isAmbiguousCapacity(value: string): boolean {
  return /\bup to\b|depending on|\bor\b/i.test(value) || /\d\s*(GB|TB)\s*\/\s*\d+\s*(GB|TB)/i.test(value);
}

/** First "<n>GB" or "<n>TB" in a string, ignoring "microSD up to 2TB" style expansion notes. */
function firstCapacity(value: string): number | null {
  const cleaned = value.replace(/microSD[^,)]*/gi, "");
  const m = cleaned.match(/(\d[\d,]*)\s*(GB|TB)\b/i);
  return m ? toGb(m[1], m[2]) : null;
}

type Capacity = { ram: number | null; storage: number | null };

/** RAM and storage from the specs list. */
function capacityFromSpecs(specs: Spec[]): Capacity {
  let ram: number | null = null;
  let storage: number | null = null;

  const combined = spec(specs, LABELS.memoryStorage);
  if (combined) {
    // "12GB LPDDR5X / 256GB UFS 4.0", "16GB RAM / 512GB SSD", "Up to 32GB DDR5 / up to 1TB M.2 SSD"
    const [ramPart, storagePart] = combined.split("/");
    if (ramPart && !/\bup to\b/i.test(ramPart)) ram = firstCapacity(ramPart);
    if (storagePart && !/\bup to\b/i.test(storagePart)) storage = firstCapacity(storagePart);
  }

  const memory = spec(specs, LABELS.memory);
  if (memory) {
    // "12GB", "16GB unified memory", "12GB RAM + 128GB", "4GB RAM + 64GB, microSD up to 2TB"
    const plus = memory.match(/(\d+)\s*GB(?:\s*RAM)?\s*\+\s*(\d[\d,]*)\s*(GB|TB)/i);
    if (plus) {
      ram ??= num(plus[1]);
      storage ??= toGb(plus[2], plus[3]);
    } else if (!/\bup to\b/i.test(memory)) {
      ram ??= firstCapacity(memory);
    }
  }

  const storageSpec = spec(specs, LABELS.storage);
  if (storageSpec && !isAmbiguousCapacity(storageSpec)) storage ??= firstCapacity(storageSpec);

  return { ram, storage };
}

/**
 * RAM and storage from the product name, used only when the specs lack them.
 * Handles "(12GB RAM, 256GB)", "16GB RAM / 512GB SSD", "Wi-Fi 12GB + 128GB",
 * "(256GB)" and "Wi-Fi 128GB".
 */
export function capacityFromName(name: string): Capacity {
  const plus = name.match(/(\d+)\s*GB\s*(?:RAM)?\s*\+\s*(\d+)\s*(GB|TB)/i);
  if (plus) return { ram: num(plus[1]), storage: toGb(plus[2], plus[3]) };

  let ram: number | null = null;
  let storage: number | null = null;
  for (const m of name.matchAll(/(\d+)\s*(GB|TB)\b(\s*RAM)?/gi)) {
    if (m[3]) ram ??= num(m[1]);
    else storage ??= toGb(m[1], m[2]);
  }
  return { ram, storage };
}

// Panel technologies, most specific first. "LTPO" and "ROG Nebula" are not
// treated as panel types: LTPO is a backplane and ROG Nebula is a brand name.
const DISPLAY_TYPES: [RegExp, string][] = [
  [/ultra retina xdr/i, "Ultra Retina XDR"],
  [/liquid retina xdr/i, "Liquid Retina XDR"],
  [/liquid retina/i, "Liquid Retina"],
  [/super amoled/i, "Super AMOLED"],
  [/amoled/i, "AMOLED"],
  [/poled/i, "pOLED"],
  [/oled/i, "OLED"],
  [/ips-level/i, "IPS-level"],
  [/\bips\b/i, "IPS"],
  [/lcd/i, "LCD"],
];

function displayType(display: string): string | null {
  for (const [re, label] of DISPLAY_TYPES) if (re.test(display)) return label;
  return null;
}

function displayResolution(display: string): string | null {
  const px = display.match(/(\d{3,4})\s*x\s*(\d{3,4})/i);
  if (px) return `${px[1]} x ${px[2]}`;
  const named = display.match(/\b(QHD\+|FHD\+|FHD|Full HD|WUXGA|\d(?:\.\d)?K|\d{3,4}p)(?=[\s,)]|$)/i);
  return named ? named[1] : null;
}

function displaySize(display: string | null, name: string): number | null {
  const fromSpec = display?.match(/(\d+(?:\.\d+)?)-inch/i);
  if (fromSpec) return Number(fromSpec[1]);
  const fromName = name.match(/(\d+(?:\.\d+)?)-inch/i);
  return fromName ? Number(fromName[1]) : null;
}

function refreshRate(display: string): number | null {
  // "120Hz", "30-120Hz adaptive": the top of a range is the panel's maximum.
  const m = display.match(/(?:(\d+)-)?(\d+)\s*Hz/i);
  return m ? Number(m[2]) : null;
}

function battery(value: string | null): Battery | null {
  if (!value) return null;
  const mah = value.match(/(\d[\d,]*)\s*mAh/i);
  if (mah) return { value: num(mah[1]), unit: "mAh" };
  const wh = value.match(/(\d+(?:\.\d+)?)\s*Wh\b/i);
  if (wh) return { value: Number(wh[1]), unit: "Wh" };
  return null; // "Up to ~17 hours video streaming" is a runtime claim, not a capacity
}

function chargingWatts(charging: string | null, batteryValue: string | null): number | null {
  // The first figure is the wired rating ("100W SUPERVOOC wired, 50W AIRVOOC wireless").
  const fromCharging = charging?.match(/(\d+)\s*W\b/);
  if (fromCharging) return Number(fromCharging[1]);
  const fromBattery = batteryValue?.match(/(\d+)\s*W\s*charging/i);
  return fromBattery ? Number(fromBattery[1]) : null;
}

const OS_WORDS = /android|ipados|\bios\b|macos|windows|hyperos|oxygenos|one ui|chromeos/i;

function operatingSystem(specs: Spec[]): string | null {
  const value = spec(specs, LABELS.os);
  // "Software => 7 years of OS updates" describes support, not which OS it runs.
  return value && OS_WORDS.test(value) ? value : null;
}

function weight(specs: Spec[]): string | null {
  const listed = spec(specs, LABELS.weight);
  if (listed) return listed;
  const build = spec(specs, LABELS.build);
  const m = build?.match(/((?:about\s+)?\d+(?:\.\d+)?\s*(?:kg|g)\b)/i);
  return m ? m[1] : null;
}

/** Weight in kilograms, or null when no weight is listed. */
export function weightKg(weightText: string | null): number | null {
  if (!weightText) return null;
  const m = weightText.match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
  if (!m) return null;
  return m[2].toLowerCase() === "kg" ? Number(m[1]) : Number(m[1]) / 1000;
}

function megapixels(value: string | null): number | null {
  const m = value?.match(/(\d+)\s*MP/i);
  return m ? Number(m[1]) : null;
}

function ipRating(specs: Spec[]): string | null {
  const ratings = new Set<string>();
  for (const s of specs) for (const m of s.value.matchAll(/\bIP\d{2}\b/g)) ratings.add(m[0]);
  if (!ratings.size) return null;
  const list = [...ratings];
  return list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}

const DEDICATED_GPU = /nvidia|geforce|\brtx\b|\bgtx\b|radeon rx|arc a\d/i;

function laptopSpecs(specs: Spec[], processor: string | null): LaptopSpecs {
  const listed = spec(specs, LABELS.graphics);
  let graphics: string | null = listed;
  let dedicated: boolean | null = listed ? DEDICATED_GPU.test(listed) : null;

  if (!listed && processor) {
    // GPU described as part of the chip: "Apple M4, 10-core CPU, 8-core GPU",
    // "(Zen 5, RDNA 3.5 graphics)". That is integrated graphics by definition.
    const integrated = processor.match(/(\d+-core GPU|RDNA [\d.]+ graphics)/i);
    if (integrated) {
      graphics = `${integrated[1]} (integrated in the processor)`;
      dedicated = false;
    }
  }

  const npuSpec = spec(specs, LABELS.npu);
  const npu = npuSpec ?? (processor && /\bwith NPU\b/i.test(processor) ? "NPU listed, rating not given" : null);

  return { graphics, has_dedicated_gpu: dedicated, npu };
}

function tabletSpecs(product: Product): TabletSpecs {
  const listed = spec(product.specs, LABELS.connectivity);
  const connectivity = listed ?? (/wi-?fi/i.test(product.name) ? "Wi-Fi" : null);

  const stylus = spec(product.specs, LABELS.stylus);
  if (stylus) return { connectivity, stylus_support: true, stylus_note: stylus };
  const noteMention = product.notes?.match(/[^.]*\bstylus\b[^.]*\./i);
  if (noteMention) return { connectivity, stylus_support: true, stylus_note: noteMention[0].trim() };
  return { connectivity, stylus_support: null, stylus_note: null };
}

export function normalizeSpecs(product: Product): NormalizedSpecs {
  const { specs, name } = product;
  const display = spec(specs, LABELS.display);
  const processor = spec(specs, LABELS.processor);
  const fromSpecs = capacityFromSpecs(specs);
  const fromName = capacityFromName(name);
  const batteryValue = spec(specs, LABELS.battery);

  const common: CommonSpecs = {
    display_size_inches: displaySize(display, name),
    display_type: display ? displayType(display) : null,
    display_resolution: display ? displayResolution(display) : null,
    refresh_rate_hz: display ? refreshRate(display) : null,
    processor,
    ram_gb: fromSpecs.ram ?? fromName.ram,
    storage_gb: fromSpecs.storage ?? fromName.storage,
    battery: battery(batteryValue),
    charging_watts: chargingWatts(spec(specs, LABELS.charging), batteryValue),
    os: operatingSystem(specs),
    weight: weight(specs),
  };

  switch (product.category) {
    case "mobiles":
      return {
        ...common,
        main_camera_mp: megapixels(spec(specs, LABELS.rearCamera)),
        front_camera_mp: megapixels(spec(specs, LABELS.frontCamera)),
        ip_rating: ipRating(specs),
      };
    case "laptops":
      return { ...common, ...laptopSpecs(specs, processor) };
    case "tablets":
      return { ...common, ...tabletSpecs(product) };
    default:
      return common;
  }
}
