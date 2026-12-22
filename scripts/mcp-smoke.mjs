#!/usr/bin/env node
/**
 * End-to-end check of the Shopkart MCP server over Streamable HTTP.
 *
 *   npm run dev                       # in one terminal
 *   npm run mcp:smoke                 # in another; or pass a URL:
 *   node scripts/mcp-smoke.mjs https://<deployment>/api/mcp
 *
 * Pass 1 uses the official MCP TypeScript client. Pass 2 speaks the 2025-era
 * protocol by hand (initialize, initialized, tools/list, tools/call), which is
 * what the Python SDK in a Kaggle notebook uses. Exits non-zero on any failure.
 */
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const url = new URL(process.argv[2] ?? "http://localhost:3000/api/mcp");
const EXPECTED_TOOLS = [
  "get_catalog_overview",
  "search_products",
  "get_product_details",
  "compare_products",
  "get_offers",
  "calculate_best_price",
];

let failures = 0;
function check(ok, label, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  ${detail}` : ""}`);
  if (!ok) failures++;
}
const text = (r) => r.content?.find((c) => c.type === "text")?.text ?? "";
const preview = (s) => (s.length > 160 ? `${s.slice(0, 160)}...` : s);

async function sdkPass() {
  console.log(`\n== Pass 1: MCP TypeScript client -> ${url}`);
  const client = new Client({ name: "shopkart-smoke", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(url));
  check(true, "connect", `protocol ${client.getNegotiatedProtocolVersion()}, server ${JSON.stringify(client.getServerVersion())}`);
  check(/not invent|Never invent/i.test(client.getInstructions() ?? ""), "server instructions present");

  const { tools } = await client.listTools();
  const names = tools.map((t) => t.name).sort();
  check(JSON.stringify(names) === JSON.stringify([...EXPECTED_TOOLS].sort()), "tools/list", names.join(", "));
  check(tools.every((t) => t.annotations?.readOnlyHint === true), "every tool is annotated read-only");

  const call = async (name, args, expectError = false) => {
    const r = await client.callTool({ name, arguments: args });
    const ok = Boolean(r.isError) === expectError && text(r).length > 0 && (expectError || r.structuredContent);
    check(ok, `${name} ${JSON.stringify(args)}`, preview(text(r)));
    return r;
  };

  const overview = await call("get_catalog_overview", {});
  check(overview.structuredContent?.as_of === "2026-12-18", "overview carries as_of");

  const search = await call("search_products", { category: "laptops", use_case: "gaming", max_price: 100000 });
  const card = search.structuredContent?.results?.[0];
  check(Boolean(card?.url?.startsWith(url.origin)), "search card URL uses this deployment's origin", card?.url);
  check(typeof card?.image?.exact_model === "boolean", "search card has image.exact_model");

  const none = await call("search_products", { category: "tablets", use_case: "stylus", max_price: 15000 });
  check(none.structuredContent?.total_matches === 0 && none.structuredContent?.closest_matches?.length > 0, "no-match search returns closest matches");

  const details = await call("get_product_details", { product: "the legion" });
  check(details.structuredContent?.not_available?.warranty?.value === "not available", "details mark warranty not available");
  check(Boolean(details.structuredContent?.price?.source_url), "details include price source");

  const ambiguous = await call("get_product_details", { product: "macbook" }, true);
  check((ambiguous.structuredContent?.candidates ?? []).length === 2, "ambiguous name returns candidates", text(ambiguous));

  await call("get_product_details", { product: "toaster" }, true);

  const compare = await call("compare_products", { products: ["galaxy s25", "pixel 10"] });
  check(Array.isArray(compare.structuredContent?.differing_fields), "compare lists differing fields");

  await call("get_offers", {});

  const best = await call("calculate_best_price", { items: [{ product: "legion", qty: 1 }, { product: "ipad air", qty: 1 }] });
  check(best.structuredContent?.best_coupon === "SHOPKART10" && best.structuredContent?.total_inr === 194390, "best price for laptop plus tablet", `total ${best.structuredContent?.total_inr}`);

  const invalid = await call("calculate_best_price", { items: [{ product: "iphone seventeen" }], coupon: "BOGUS" });
  check(invalid.structuredContent?.coupon_error === "BOGUS isn't a valid code.", "invalid coupon error from applyOffers");

  await call("search_products", { category: "toasters" }, true);

  await client.close();
}

async function rawLegacyPass() {
  console.log(`\n== Pass 2: 2025-era Streamable HTTP by hand -> ${url}`);
  let id = 0;
  const post = async (body) => {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify(body),
    });
    const raw = await res.text();
    // The server may answer with JSON or with a one-event SSE stream.
    const json = raw.trim().startsWith("{")
      ? JSON.parse(raw)
      : raw
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => JSON.parse(l.slice(5)))
          .find((m) => m.id === body.id);
    return { status: res.status, json, cacheControl: res.headers.get("cache-control") };
  };

  const init = await post({
    jsonrpc: "2.0",
    id: ++id,
    method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "raw-smoke", version: "1.0.0" } },
  });
  check(init.status === 200 && init.json?.result?.serverInfo?.name === "shopkart-concierge", "initialize", `protocol ${init.json?.result?.protocolVersion}`);
  check(Boolean(init.json?.result?.instructions), "initialize returns instructions");

  const initialized = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" },
    body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
  });
  check(initialized.status === 202 || initialized.status === 200, "notifications/initialized accepted", `HTTP ${initialized.status}`);

  const list = await post({ jsonrpc: "2.0", id: ++id, method: "tools/list" });
  check((list.json?.result?.tools ?? []).length === EXPECTED_TOOLS.length, "tools/list", `${list.json?.result?.tools?.length} tools`);

  const search = await post({
    jsonrpc: "2.0",
    id: ++id,
    method: "tools/call",
    params: { name: "search_products", arguments: { query: "samsung", limit: 2 } },
  });
  const r = search.json?.result;
  check(!r?.isError && r?.structuredContent?.returned === 2, "tools/call search_products", preview(text(r ?? {})));
  check(!/public|s-maxage/.test(search.cacheControl ?? ""), "response is not publicly cacheable", `cache-control: ${search.cacheControl}`);
}

try {
  await sdkPass();
  await rawLegacyPass();
} catch (err) {
  console.error(err);
  failures++;
}
console.log(`\n${failures ? `${failures} check(s) failed` : "All checks passed"}`);
process.exit(failures ? 1 : 0);
