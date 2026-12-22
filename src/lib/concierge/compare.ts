import type { Product } from "@/lib/catalog";
import { resolveOrExplain } from "./details";
import { fieldsFor, normalizeSpecs, type Battery } from "./normalize";
import { failure, success, type ToolOutcome } from "./result";
import { spokenName, spokenRupees } from "./speech";
import { tagsFor } from "./tags";
import { AS_OF, AS_OF_SPOKEN, PRICE_CAVEAT, priceBlock, productUrl } from "./views";

type Cell = string | number | boolean | Battery | null;

const NOT_LISTED = "not listed";
const NOT_APPLICABLE = "not applicable";

function cellKey(v: Cell): string {
  return v && typeof v === "object" ? `${v.value} ${v.unit}` : String(v);
}

export function compareProducts(inputs: string[], origin: string): ToolOutcome {
  if (!Array.isArray(inputs) || inputs.length < 2 || inputs.length > 3) {
    return failure("Give 2 or 3 products to compare, each as a product id or a name.");
  }

  const products: Product[] = [];
  for (const [i, input] of inputs.entries()) {
    const r = resolveOrExplain(input, `Product ${i + 1}`);
    if ("outcome" in r) {
      return r.outcome.ok ? r.outcome : failure(`Product ${i + 1}: ${r.outcome.error}`, r.outcome.data);
    }
    if (products.some((p) => p.id === r.product.id)) {
      return failure(`"${input}" is the same product as an earlier one (${spokenName(r.product)}). Give different products.`);
    }
    products.push(r.product);
  }

  const specs = products.map((p) => normalizeSpecs(p) as Record<string, Cell>);
  const fields = [...new Set(products.flatMap((p) => fieldsFor(p.category)))];

  const rows = fields.map((field) => {
    const values = Object.fromEntries(
      products.map((p, i) => {
        const applies = fieldsFor(p.category).includes(field);
        const v = specs[i][field];
        return [p.id, !applies ? NOT_APPLICABLE : v === null || v === undefined ? NOT_LISTED : v];
      }),
    );
    const distinct = new Set(Object.values(values).map((v) => cellKey(v as Cell)));
    return { field, values, differs: distinct.size > 1 };
  });

  const prices = products.map((p) => ({ id: p.id, ...priceBlock(p) }));
  const sorted = [...products].sort((a, b) => a.price_inr - b.price_inr);
  const cheapest = sorted[0];
  const gaps = sorted.slice(1).map((p) => ({
    id: p.id,
    more_than_cheapest_inr: p.price_inr - cheapest.price_inr,
  }));

  const differing = rows.filter((r) => r.differs).map((r) => r.field);
  const gapText = gaps.length
    ? gaps.map((g) => {
        const p = products.find((x) => x.id === g.id)!;
        return g.more_than_cheapest_inr === 0
          ? `${spokenName(p)} costs the same as ${spokenName(cheapest)}.`
          : `${spokenName(p)} costs ${spokenRupees(g.more_than_cheapest_inr)} more than ${spokenName(cheapest)}.`;
      })
    : [];
  const text = [
    `Comparing ${products.map(spokenName).join(" and ")}.`,
    ...products.map((p) => `${spokenName(p)} costs ${spokenRupees(p.price_inr)}.`),
    ...gapText,
    differing.length
      ? `They differ on ${differing.length} listed fields: ${differing.map((f) => f.replace(/_/g, " ")).join(", ")}.`
      : "Their listed specs are the same.",
    `Fields marked not listed are missing from the catalogue; don't fill them in. Prices as of ${AS_OF_SPOKEN}.`,
  ].join(" ");

  return success(text, {
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      spoken_name: spokenName(p),
      category: p.category,
      url: productUrl(origin, p.id),
      tags: tagsFor(p),
    })),
    prices,
    price_gap: { cheapest_id: cheapest.id, others: gaps },
    fields: rows,
    differing_fields: differing,
    note: "No verdict is given. Help the visitor decide based on what matters to them.",
    as_of: AS_OF,
    price_caveat: PRICE_CAVEAT,
  });
}
