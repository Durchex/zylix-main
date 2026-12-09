import type { Metadata } from "next";
import { RequestProductForm } from "./RequestProductForm";

export const metadata: Metadata = {
  title: "Request a Product",
  description: "Can't find a product on ZylixStore? Tell us what you're looking for and we'll source it for you.",
  alternates: { canonical: "/request-product" },
};

export default function RequestProductPage() {
  return <RequestProductForm />;
}
