import { test } from "node:test";
import assert from "node:assert/strict";
import { allProducts, getProduct } from "@/lib/catalog";
import { fieldsFor, normalizeSpecs } from "../normalize";
import { productDetails } from "../details";

const N = (id: string) => {
  const p = getProduct(id);
  assert.ok(p, `missing product ${id}`);
  return normalizeSpecs(p);
};

/** All of a product's own text, commas removed, for tracing values back to the data. */
const ownText = (id: string) => {
  const p = getProduct(id)!;
  return [p.name, p.notes ?? "", ...p.specs.map((s) => s.value)].join(" | ").replace(/,/g, "");
};

test("there are 36 products and each normalizes with exactly its category's fields", () => {
  assert.equal(allProducts.length, 36);
  for (const p of allProducts) {
    const n = normalizeSpecs(p) as Record<string, unknown>;
    for (const f of fieldsFor(p.category)) assert.ok(f in n, `${p.id} lacks ${f}`);
  }
});

test("every non-null numeric value appears in the product's own data (nothing guessed)", () => {
  for (const p of allProducts) {
    const n = normalizeSpecs(p);
    const text = ownText(p.id);
    const nums: [string, number | null][] = [
      ["display_size_inches", n.display_size_inches],
      ["refresh_rate_hz", n.refresh_rate_hz],
      ["ram_gb", n.ram_gb],
      ["charging_watts", n.charging_watts],
      ["battery", n.battery?.value ?? null],
      ["main_camera_mp", n.main_camera_mp ?? null],
      ["front_camera_mp", n.front_camera_mp ?? null],
    ];
    for (const [field, v] of nums) {
      if (v !== null) assert.ok(text.includes(String(v)), `${p.id} ${field}=${v} not found in its data`);
    }
    if (n.storage_gb !== null) {
      const literal = n.storage_gb >= 1024 && n.storage_gb % 1024 === 0 ? `${n.storage_gb / 1024}TB` : `${n.storage_gb}GB`;
      assert.ok(text.replace(/\s+(GB|TB)/g, "$1").includes(literal), `${p.id} storage ${literal} not in its data`);
    }
    for (const field of ["processor", "os", "weight", "graphics", "connectivity"] as const) {
      const v = n[field];
      if (typeof v === "string" && !v.includes("integrated in the processor")) {
        assert.ok(ownText(p.id).includes(v.replace(/,/g, "")), `${p.id} ${field}="${v}" not in its data`);
      }
    }
  }
});

test("label variants map to the same field", () => {
  assert.equal(N("mobiles-apple-iphone-17-256gb").processor, "A19 chip with 6-core CPU (2 performance + 4 efficiency cores)"); // "Chip"
  assert.equal(N("mobiles-samsung-galaxy-s25-12gb-256gb").processor, "Snapdragon 8 Elite for Galaxy"); // "Processor"
  assert.equal(N("mobiles-apple-iphone-17-256gb").main_camera_mp, 48); // "Rear cameras"
  assert.equal(N("mobiles-redmi-note-14-pro-5g-8gb-128gb").main_camera_mp, 200); // "Main camera"
  assert.equal(N("mobiles-iqoo-neo-10-8gb-128gb").main_camera_mp, 50); // "Rear camera"
  assert.equal(N("mobiles-samsung-galaxy-s25-12gb-256gb").ram_gb, 12); // "RAM"
  assert.deepEqual([N("mobiles-oneplus-13-12gb-256gb").ram_gb, N("mobiles-oneplus-13-12gb-256gb").storage_gb], [12, 256]); // "RAM / Storage"
  assert.equal(N("laptops-apple-macbook-air-m4-13").ram_gb, 16); // "Memory"
  assert.deepEqual([N("laptops-lenovo-legion-5-2025-rtx5050").ram_gb, N("laptops-lenovo-legion-5-2025-rtx5050").storage_gb], [16, 1024]); // "Memory / Storage"
  assert.deepEqual([N("tablets-samsung-galaxy-tab-s11-12-128-wifi").ram_gb, N("tablets-samsung-galaxy-tab-s11-12-128-wifi").storage_gb], [12, 128]); // "12GB RAM + 128GB"
});

test("RAM and storage fall back to the product name", () => {
  assert.equal(N("mobiles-samsung-galaxy-s25-12gb-256gb").storage_gb, 256); // "(12GB RAM, 256GB)"
  assert.equal(N("mobiles-iqoo-neo-10-8gb-128gb").ram_gb, 8);
  assert.equal(N("mobiles-iqoo-neo-10-8gb-128gb").storage_gb, 128);
  assert.equal(N("laptops-asus-rog-strix-g16-g615-rtx5050").storage_gb, null); // name gives no storage
  assert.equal(N("laptops-msi-cyborg-15-rtx5050").ram_gb, 16);
  assert.equal(N("mobiles-apple-iphone-17-256gb").storage_gb, 256); // "(256GB)"
  assert.equal(N("mobiles-apple-iphone-17-256gb").ram_gb, null); // never guessed
});

test("ranges, choices and non-values become null", () => {
  const ideapad = N("laptops-lenovo-ideapad-slim-5-gen10-16"); // "Up to 32GB DDR5 / up to 1TB M.2 SSD"
  assert.equal(ideapad.ram_gb, null);
  assert.equal(ideapad.storage_gb, null);
  assert.equal(N("laptops-hp-omnibook-5-14-snapdragon").storage_gb, null); // "512GB / 1TB ... depending on configuration"
  assert.equal(N("laptops-dell-xps-13-2026-ultra7").battery, null); // "Up to ~17 hours" is not a capacity
  assert.equal(N("laptops-hp-omnibook-5-14-snapdragon").battery, null);
  assert.equal(N("mobiles-google-pixel-10-12gb-256gb").os, null); // "7 years of OS updates"
  assert.equal(N("mobiles-oneplus-13-12gb-256gb").display_type, null); // LTPO is not a panel type
  assert.equal(N("tablets-samsung-galaxy-tab-a11-4-64-wifi").storage_gb, 64); // ignores "microSD up to 2TB"
});

test("display, battery, charging and weight parsing", () => {
  const iphone = N("mobiles-apple-iphone-17-256gb");
  assert.equal(iphone.display_size_inches, 6.3);
  assert.equal(iphone.display_type, "OLED");
  assert.equal(iphone.display_resolution, "2622 x 1206");
  assert.equal(iphone.refresh_rate_hz, 120);
  assert.equal(N("tablets-apple-ipad-a16-128gb-wifi").display_size_inches, 11); // "27.59 cm (11-inch)"
  assert.equal(N("laptops-dell-xps-13-2026-ultra7").refresh_rate_hz, 120); // "30-120Hz adaptive"
  assert.deepEqual(N("laptops-hp-victus-15-ryzen9-rtx4060").battery, { value: 70, unit: "Wh" });
  assert.deepEqual(N("tablets-oneplus-pad-3-12-256").battery, { value: 12140, unit: "mAh" });
  assert.equal(N("mobiles-oneplus-13-12gb-256gb").charging_watts, 100); // wired figure, not 50W wireless
  assert.equal(N("mobiles-samsung-galaxy-a56-5g-8gb-128gb").charging_watts, 45); // from "with 45W charging"
  assert.equal(N("laptops-dell-xps-13-2026-ultra7").weight, "about 1kg"); // from the Build line
  assert.equal(N("tablets-redmi-pad-2-4-128-wifi").weight, "510 g (Wi-Fi model)");
});

test("category-specific fields", () => {
  assert.equal(N("mobiles-motorola-edge-60-fusion-8gb-256gb").ip_rating, "IP68 and IP69");
  assert.equal(N("mobiles-oppo-reno-14-5g-8gb-256gb").ip_rating, "IP66, IP68 and IP69");
  assert.equal(N("laptops-hp-victus-15-ryzen9-rtx4060").has_dedicated_gpu, true);
  assert.equal(N("laptops-apple-macbook-air-m4-13").has_dedicated_gpu, false); // GPU is part of the M4
  assert.equal(N("laptops-dell-14-plus-ultra7-256v").has_dedicated_gpu, null); // nothing listed
  assert.equal(N("laptops-dell-14-plus-ultra7-256v").npu, "47 TOPS");
  assert.equal(N("tablets-apple-ipad-mini-a17-pro-128gb-wifi").stylus_support, true);
  assert.equal(N("tablets-lenovo-idea-tab-pro-8-128").stylus_support, true); // from notes
  assert.equal(N("tablets-apple-ipad-a16-128gb-wifi").stylus_support, null);
  assert.equal(N("tablets-oneplus-pad-3-12-256").connectivity, null);
  assert.equal(N("tablets-samsung-galaxy-tab-s11-12-128-wifi").connectivity, "Wi-Fi"); // from the name
});

test("product details return the original specs unchanged", () => {
  for (const p of allProducts) {
    const before = structuredClone(p.specs);
    const out = productDetails(p.id, "https://example.test");
    assert.ok(out.ok);
    assert.deepEqual(out.data.original_specs, before);
    assert.deepEqual(p.specs, before);
  }
});

test("null-field table", () => {
  const rows = allProducts.map((p) => {
    const n = normalizeSpecs(p) as Record<string, unknown>;
    const nulls = fieldsFor(p.category).filter((f) => n[f] === null);
    return { id: p.id, nulls };
  });
  const lines = ["| Product | Null fields |", "| --- | --- |", ...rows.map((r) => `| ${r.id} | ${r.nulls.join(", ") || "none"} |`)];
  console.log(`\n${lines.join("\n")}\n`);
  const counts: Record<string, number> = {};
  for (const r of rows) for (const f of r.nulls) counts[f] = (counts[f] ?? 0) + 1;
  console.log("Null count per field:", JSON.stringify(counts));
});
