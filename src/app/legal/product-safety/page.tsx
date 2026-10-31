import { Metadata } from "next";
import { Email, LegalPage, Phone, S } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Product Safety, Authenticity & Recall Notice | KB Stylish",
  description: "KB Stylish product safety, authenticity and recall commitments",
};

export default function ProductSafetyPage() {
  return (
    <LegalPage
      title="Product Safety, Authenticity & Recall Notice"
      intro="Our customer-facing commitment, supported by internal product-control procedures."
    >
      <S n="9.1" title="Product listing and labelling">
        <p>
          KB Stylish takes reasonable steps to list products with accurate names, descriptions, sizes, ingredients or
          specifications where available, usage directions, warnings, MRP/price, importer or manufacturer details and batch or
          expiry information where applicable and required.
        </p>
      </S>
      <S n="9.2" title="Safe use">
        <p>
          Please read and follow the product label and manufacturer instructions, perform any recommended patch test, avoid use
          on irritated or damaged skin or scalp unless the directions expressly allow it, and keep products away from children.
          Stop use and seek appropriate medical advice if a serious reaction occurs.
        </p>
      </S>
      <S n="9.3" title="Authenticity concerns">
        <p>
          If you suspect a product is counterfeit, tampered with, expired or materially different from its description, stop
          using it and contact us on <Phone /> or <Email /> with photographs, invoice and batch details. We will investigate
          with the supplier or importer and take appropriate action.
        </p>
      </S>
      <S n="9.4" title="Recall or safety notice">
        <p>
          If we become aware of a product safety issue or recall, we will take appropriate steps, which may include suspending
          sales, notifying affected customers, coordinating return or collection, refund or replacement, and cooperating with
          competent authorities.
        </p>
      </S>
      <S n="9.5" title="No medical claims">
        <p>
          Our product descriptions and staff do not claim that cosmetics or salon products diagnose, prevent, cure or treat
          diseases unless the product is lawfully authorised for that purpose and the claim is permitted. Professional advice
          is not a substitute for medical advice.
        </p>
      </S>
    </LegalPage>
  );
}
