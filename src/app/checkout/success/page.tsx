import type { Metadata } from "next";
import { OrderConfirmation } from "@/components/order-confirmation";

export const metadata: Metadata = { title: "Order placed" };

export default function SuccessPage() {
  return (
    <div className="px-4 pt-16 sm:px-6">
      <OrderConfirmation />
    </div>
  );
}
