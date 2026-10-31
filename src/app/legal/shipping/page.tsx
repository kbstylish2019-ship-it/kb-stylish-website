import { Metadata } from "next";
import { COMPANY, Email, L, LegalPage, Phone, S } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Shipping, Delivery & Order Fulfilment Policy | KB Stylish",
  description: "Shipping, delivery and order fulfilment policy for KB Stylish",
};

export default function ShippingPolicyPage() {
  return (
    <LegalPage
      title="Shipping, Delivery & Order Fulfilment Policy"
      intro="This policy applies to physical products ordered through KB Stylish’s website, app, outlets or authorised online channels."
    >
      <S n="4.1" title="Delivery coverage">
        <p>
          KB Stylish currently delivers within the {COMPANY.coverage}, or to other areas only where displayed at checkout or
          confirmed by customer care. Coverage may vary by product, size, stock location, road access and delivery partner.
        </p>
      </S>

      <S n="4.2" title="Delivery charges">
        <p>
          Applicable delivery charges, remote-area fees, cash-on-delivery charges (if any) and other fees are displayed before
          you confirm the order. Any free-delivery offer states its minimum order value, eligible locations, dates and
          exclusions.
        </p>
      </S>

      <S n="4.3" title="Processing time">
        <p>
          Orders are normally processed promptly after payment confirmation or order verification. Orders placed on public
          holidays, outside operating hours or during high-volume campaigns may take longer. Any special processing time for
          pre-orders or imported items is shown on the product page.
        </p>
      </S>

      <S n="4.4" title="Estimated delivery times">
        <p>
          Estimated delivery dates or ranges are shown at checkout or communicated after order confirmation. Estimates are not
          guarantees unless expressly stated. We will notify you of material delays and provide the cancellation and refund
          remedies required by law.
        </p>
      </S>

      <S n="4.5" title="Address and contact accuracy">
        <p>
          Please provide a complete address, municipality/ward where relevant, landmark and an active phone number. If the
          address is incomplete or you cannot be contacted after reasonable attempts, delivery may be delayed or returned. We
          will contact you to correct details before cancelling where practicable.
        </p>
      </S>

      <S n="4.6" title="Delivery attempts and failed delivery">
        <p>
          Our delivery partners make reasonable delivery attempts. If delivery fails because you are unavailable, refuse the
          order without lawful reason or provided incorrect details, we may contact you to arrange redelivery. Any additional
          redelivery charge will be reasonable, disclosed and lawful. This does not apply to a valid statutory refusal or a
          product or service failure attributable to KB Stylish.
        </p>
      </S>

      <S n="4.7" title="Inspection at delivery">
        <p>
          Please check the parcel’s outer condition, package count and any visible damage at delivery. If the package is
          visibly damaged, note the issue with the delivery person and take photographs where possible. Signing for or
          accepting a parcel does not waive your statutory rights for concealed defects, wrong items or other issues discovered
          later.
        </p>
      </S>

      <S n="4.8" title="Risk and ownership">
        <p>
          KB Stylish remains responsible for fulfilment obligations until delivery is completed in accordance with the agreed
          delivery arrangement and applicable law. Payment and transfer of ownership are governed by the order terms and
          Nepalese law. We will not use a courier’s internal scan to defeat a valid non-delivery claim.
        </p>
      </S>

      <S n="4.9" title="Cash on delivery">
        <p>
          Where available, cash on delivery is paid only against the confirmed order and the amount shown in the order
          confirmation. Please obtain a receipt or electronic confirmation. Delivery staff must not demand undisclosed fees.
        </p>
      </S>

      <S n="4.10" title="Partial shipments and unavailable items">
        <p>
          If an order is split into multiple parcels, we will inform you. If an item becomes unavailable after order
          confirmation, we will offer an alternative only with your agreement, or cancel and refund the unavailable item as
          required by law.
        </p>
      </S>

      <S n="4.11" title="Delivery partner conduct">
        <p>
          Delivery personnel are expected to act professionally and protect customer information. Please report misconduct,
          demands for unauthorised payments, parcel tampering or disclosure of personal information to <Phone /> or <Email />.
        </p>
      </S>

      <S n="4.12" title="Delays and exceptional events">
        <p>
          Road closures, severe weather, natural disasters, public emergencies, strikes, government restrictions and major
          network disruptions may affect delivery. We will communicate material disruption and offer a reasonable solution.
          Force majeure does not permit KB Stylish to retain payment for goods or services it does not provide where a refund
          is legally due. Returns are covered by our <L href="/legal/refund">Refund &amp; Return Policy</L>.
        </p>
      </S>
    </LegalPage>
  );
}
