import { discountPercent, formatINR, type Product } from "@/lib/catalog";

type Props = {
  product: Pick<Product, "mrp_inr" | "price_inr">;
  size?: "sm" | "lg";
};

export function Price({ product, size = "sm" }: Props) {
  const off = discountPercent(product);
  const big = size === "lg";
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span
        className={`font-semibold tabular-nums text-ink ${big ? "text-[28px] tracking-tight" : "text-base"}`}
      >
        {formatINR(product.price_inr)}
      </span>
      {off > 0 && (
        <>
          <span className={`tabular-nums text-muted line-through ${big ? "text-base" : "text-sm"}`}>
            <span className="sr-only">MRP </span>
            {formatINR(product.mrp_inr)}
          </span>
          <span className={`font-medium text-success ${big ? "text-base" : "text-sm"}`}>
            {off}% off
          </span>
        </>
      )}
    </div>
  );
}
