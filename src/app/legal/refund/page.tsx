import { Metadata } from "next";
import { Email, L, LegalPage, Phone, S, UL } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Refund, Return, Replacement & Warranty Policy | KB Stylish",
  description: "Refund, return, replacement and warranty policy for products bought from KB Stylish",
};

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund, Return, Replacement & Warranty Policy"
      intro="This policy applies to products purchased through KB Stylish’s website, app, outlets or authorised digital channels. It is read consistently with the Consumer Protection Act, 2075 and the Electronic Commerce (E-Commerce) Act, 2081."
    >
      <S n="3.1" title="Our commitment">
        <p>
          We aim to supply products that match their description, are genuine to the extent represented, are safe and are
          delivered in the agreed condition. If a product is defective, incorrect, materially different from its listing,
          damaged in transit or delivered later than the agreed time, contact us promptly. Statutory rights are not limited by
          the timeframes below.
        </p>
      </S>

      <S n="3.2" title="Statutory return rights">
        <p>
          Subject to the conditions and exceptions in the Consumer Protection Act, 2075, a buyer may return a purchased product
          within the statutory period (including the general seven-day right where applicable) and seek a refund or exchange as
          provided by law. The Act also provides a separate 15-day return/exchange provision for certain sealed products where
          the seal remains intact. We apply the statutory rule to the actual product and circumstances and do not impose a
          restocking deduction or additional return fee where prohibited.
        </p>
      </S>

      <S n="3.3" title="Statutory exceptions and hygiene-sensitive goods">
        <p>
          The Act contains exceptions, including certain perishable goods, products already used, products whose quality or
          quantity has been altered by the buyer, products whose usable period has expired and sealed products whose seal has
          been broken. Because cosmetics, skincare, haircare, nail products and personal-care items may be hygiene-sensitive,
          opened or used products may be ineligible for a change-of-mind return where the statutory exception applies. This
          does not exclude a remedy for a defective, unsafe, counterfeit, wrong or materially misdescribed product where the law
          requires a remedy.
        </p>
      </S>

      <S n="3.4" title="Additional KB Stylish change-of-mind window">
        <p>
          Where a product is not covered by a statutory exception, KB Stylish offers a voluntary return window of 7 days from
          delivery, provided the item is unused, complete, in original packaging and accompanied by proof of purchase. This is
          an additional commercial benefit and never reduces a longer or stronger statutory right.
        </p>
      </S>

      <S n="3.5" title="Products eligible for review">
        <p>
          Examples include: wrong item or shade supplied; missing components; transit damage; leakage or breakage on arrival; a
          manufacturing defect; a product materially different from its description; an expired product supplied; or an order
          not delivered within the agreed time. Please keep the item, packaging, batch/lot number and invoice until the case is
          resolved.
        </p>
      </S>

      <S n="3.6" title="Products generally not eligible for voluntary change-of-mind return">
        <p>
          Subject always to statutory rights: products opened, used or tested in a manner that makes them unhygienic or
          unsuitable for resale; broken seals; personalised or specially procured items; gift cards or digital vouchers once
          redeemed; free gifts where the qualifying purchase is retained; and items damaged through misuse, improper storage or
          failure to follow instructions. These exclusions do not apply where mandatory law provides a remedy.
        </p>
      </S>

      <S n="3.7" title="How to request a return or refund">
        <UL
          items={[
            <>Contact us on WhatsApp <Phone /> or email <Email /> with your order ID, invoice, product name, reason and clear photographs or video where relevant.</>,
            "Do not send the product back until our support team provides return instructions, except where the law or an authorised collection arrangement requires otherwise.",
            "Pack the product safely with all included accessories, manuals and packaging. Do not write on or attach labels directly to retail packaging.",
            "We may inspect the item to verify the reported issue. Inspection is never used to delay or deny a remedy where the defect or mismatch is already clear.",
            "We will communicate the decision, remedy and expected processing time in writing.",
          ]}
        />
      </S>

      <S n="3.8" title="Available remedies">
        <p>
          Depending on the facts and applicable law, remedies may include refund, replacement, exchange, repair, correction of
          the order or another lawful remedy. If a product is unavailable or a replacement is not reasonably possible, a refund
          will be offered where required. You are not required to accept store credit instead of a statutory monetary refund.
        </p>
      </S>

      <S n="3.9" title="Refund method and timing">
        <p>
          Approved refunds are ordinarily made to the original payment method. If that method is unavailable, we may arrange a
          bank transfer to an account verified as belonging to the purchaser or another lawful method agreed with you. Our
          target is to initiate an approved refund within 5–7 business days after approval and, where inspection is reasonably
          necessary, receipt and verification of the returned product. Bank, wallet or card-provider processing may take
          additional time. Any mandatory statutory deadline prevails.
        </p>
      </S>

      <S n="3.10" title="Return shipping costs">
        <p>
          If the return is due to our error, defective goods, transit damage, material misdescription or another reason for
          which KB Stylish is responsible, we arrange or reimburse reasonable return/collection costs as required by law. For a
          voluntary change-of-mind return not required by law, you may bear the disclosed return delivery cost.
        </p>
      </S>

      <S n="3.11" title="Delivery marked complete but not received">
        <p>
          Contact us promptly. We will investigate delivery records, proof of delivery and the delivery partner’s information.
          We do not treat a delivery scan alone as conclusive where credible evidence indicates you did not receive the order.
        </p>
      </S>

      <S n="3.12" title="Warranty and manufacturer support">
        <p>
          Any manufacturer or seller warranty is displayed or supplied with the product, including coverage, duration,
          exclusions, claim process and service contact. Warranty terms do not replace statutory rights. Please retain the
          invoice and warranty card. Damage caused by misuse, unauthorised repair or failure to follow instructions may be
          excluded from a voluntary warranty, subject to law.
        </p>
      </S>

      <S n="3.13" title="Refunds for cancelled or unavailable orders">
        <p>
          If KB Stylish cancels an accepted order because stock is unavailable, a payment cannot be verified or fulfilment is
          not possible, we will notify you and refund amounts paid as required by law. If you request cancellation before
          dispatch, we will attempt to stop fulfilment and refund any amount due. Cancellation after dispatch may be handled
          under the return process, without removing statutory rights.
        </p>
      </S>

      <S n="3.14" title="Suspected fraud or abuse">
        <p>
          We may verify repeated, inconsistent or potentially fraudulent claims and preserve relevant records. We will not
          automatically reject a genuine complaint because you have previously requested a return. Any refusal will include a
          clear explanation and information on how to escalate the complaint.
        </p>
      </S>

      <S n="3.15" title="Service refunds">
        <p>
          Refunds for salon and home services are governed by our separate{" "}
          <L href="/legal/service-booking">Service Booking, Cancellation &amp; Service Guarantee Policy</L>. This product policy
          does not convert a completed service into a product return.
        </p>
      </S>
    </LegalPage>
  );
}
