import { Metadata } from "next";
import { LegalPage, S } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "B2B / Professional Customer Terms | KB Stylish",
  description: "Terms for salons, beauty professionals, retailers and other business customers buying from KB Stylish",
};

export default function B2BTermsPage() {
  return (
    <LegalPage
      title="B2B / Professional Customer Terms"
      intro="These additional terms apply to salons, barbershops, spas, beauty professionals, retailers, institutions and other business customers purchasing products for business use."
    >
      <S n="6.1" title="Business account approval">
        <p>
          Trade pricing, credit facilities and bulk purchasing are available only after KB Stylish approves the business
          account. You may be asked for business registration, PAN/VAT certificate, business address, authorised purchaser
          details and trade references where appropriate.
        </p>
      </S>
      <S n="6.2" title="Quotations and purchase orders">
        <p>
          A quotation is valid only for the period stated. Orders are subject to stock availability and written acceptance. A
          purchase order should state product, quantity, agreed price, delivery address, delivery schedule and authorised
          purchaser.
        </p>
      </S>
      <S n="6.3" title="Trade prices and tax invoices">
        <p>
          Trade prices, discounts, schemes and taxes are specified in the quotation or invoice. Any scheme, free goods, target
          rebate or promotional allowance has written terms, eligibility and settlement method. KB Stylish issues applicable
          tax invoices in accordance with Nepalese tax law.
        </p>
      </S>
      <S n="6.4" title="Credit terms">
        <p>
          Credit is subject to separate written approval specifying credit limit, payment due date, security, authorised
          signatories and consequences of overdue payment. No employee may promise credit or alter terms without written
          authority. Disputed invoices should be raised promptly, but undisputed amounts remain payable by the due date.
        </p>
      </S>
      <S n="6.5" title="Inspection and claims">
        <p>
          Please inspect deliveries promptly and report shortage, wrong items or transit damage within 48 hours for efficient
          investigation. This operational request does not remove statutory rights or remedies for latent defects, product
          safety, warranty or other matters that cannot lawfully be waived.
        </p>
      </S>
      <S n="6.6" title="Storage, resale and product handling">
        <p>
          Business customers must store products according to manufacturer instructions, maintain batch/expiry traceability,
          avoid relabelling or making unsupported claims, and resell products in their original compliant packaging unless
          legally authorised otherwise. Products must not be sold after expiry or where safety or recall notices apply.
        </p>
      </S>
      <S n="6.7" title="Returns and opened professional products">
        <p>
          Returns of professional-use, bulk or opened products are subject to applicable statutory rights, product condition,
          the agreed B2B terms and any manufacturer requirements. No B2B term excludes a mandatory consumer remedy where the
          purchaser legally qualifies as a consumer.
        </p>
      </S>
      <S n="6.8" title="Suspension of supply">
        <p>
          KB Stylish may suspend further credit supply for overdue invoices, credit-limit breaches, suspected fraud or material
          breach after reasonable notice where practicable. Suspension does not cancel outstanding obligations or statutory
          rights.
        </p>
      </S>
    </LegalPage>
  );
}
