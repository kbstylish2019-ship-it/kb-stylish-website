import { Metadata } from "next";
import { COMPANY, L, LegalPage, S, UL } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Terms of Service | KB Stylish",
  description: "Terms of Service for KB Stylish - online store, B2B ordering, salon and home-service bookings",
};

export default function TermsOfServicePage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro="These Terms govern access to and use of KB Stylish’s website, mobile application, online store, B2B ordering facilities, customer accounts, salon bookings and home-service bookings."
    >
      <S n="2.1" title="Acceptance and scope">
        <p>
          By accessing the platform, creating an account, placing an order or making a booking, you agree to these Terms and to
          our <L href="/legal/privacy">Privacy Policy</L>, <L href="/legal/refund">Refund &amp; Return Policy</L>,{" "}
          <L href="/legal/shipping">Shipping &amp; Delivery Policy</L> and{" "}
          <L href="/legal/service-booking">Service Booking &amp; Cancellation Policy</L>. If you do not agree, do not use the
          relevant service. Mandatory statutory consumer rights remain unaffected.
        </p>
      </S>

      <S n="2.2" title="Company and platform disclosure">
        <UL
          items={[
            <>Legal entity: <strong>{COMPANY.legalName}</strong></>,
            <>Company registration number: {COMPANY.registrationNo}</>,
            <>PAN / VAT number: {COMPANY.pan}</>,
            <>Registered office: {COMPANY.address}</>,
            <>Service and delivery coverage: {COMPANY.coverage}</>,
          ]}
        />
      </S>

      <S n="2.3" title="Eligibility and account responsibility">
        <p>
          You must provide accurate, current information and keep your password and one-time passwords confidential. You are
          responsible for activity carried out through your account unless caused by our fault or unauthorised access for which
          we are legally responsible. Notify us promptly if you suspect your account is compromised. We may request
          verification for high-value, unusual or potentially fraudulent transactions.
        </p>
      </S>

      <S n="2.4" title="Products and catalogue information">
        <p>
          We take reasonable care to describe products, sizes, shades, ingredients, specifications, quantities, country of
          origin where available, usage instructions, expiry and batch information where applicable, warranty and MRP
          accurately. Product images are illustrative; actual packaging or shade may vary slightly due to manufacturer updates,
          lighting or screen settings. Material differences will be disclosed and are not excused by this clause.
        </p>
      </S>

      <S n="2.5" title="Authenticity and sourcing">
        <p>
          KB Stylish will not knowingly represent counterfeit or materially misdescribed goods as genuine. Where we make a
          written authenticity commitment, we are responsible for that commitment as required by law. Please retain invoices,
          packaging, batch numbers and warranty documents for verification and after-sales support.
        </p>
      </S>

      <S n="2.6" title="Prices, taxes and promotions">
        <p>
          Prices are shown in Nepalese Rupees unless expressly stated otherwise. Applicable taxes, delivery charges, service
          fees and other mandatory charges are disclosed before order confirmation. Promotions are subject to their stated
          dates, stock, eligibility and conditions (see our <L href="/legal/promotions">Promotions &amp; Loyalty Terms</L>); they
          will not mislead customers or override statutory rights. If a clear pricing error occurs, we will contact you before
          processing, or refund any payment if the order cannot lawfully or reasonably be fulfilled.
        </p>
      </S>

      <S n="2.7" title="Orders and contract formation">
        <p>
          An order acknowledgement confirms receipt, not necessarily acceptance. An order is accepted when KB Stylish confirms
          acceptance or dispatch/fulfilment begins, subject to applicable law. We may contact you to verify details,
          availability, delivery location or payment. If an item is unavailable, we will inform you and offer a lawful
          alternative, cancellation or refund as appropriate.
        </p>
      </S>

      <S n="2.8" title="Payment">
        <p>
          We may accept cash on delivery, digital wallets, bank transfer, cards or other payment methods displayed at checkout.
          Online payments are processed through authorised payment channels. Never share PINs, passwords or OTPs with anyone
          claiming to be KB Stylish staff. A payment is treated as received when confirmed by the relevant payment provider or
          our bank. Any cash-on-delivery limits or verification rules are disclosed before checkout.
        </p>
      </S>

      <S n="2.9" title="Delivery and service availability">
        <p>
          Delivery and home-service availability depend on the address, operating hours, staffing, stock and safety conditions.
          Estimated delivery or arrival times are estimates unless expressly guaranteed. We will communicate material delays and
          provide the remedies required by law and the relevant policy.
        </p>
      </S>

      <S n="2.10" title="Customer responsibilities">
        <p>
          You agree to provide accurate order and booking information, ensure a safe and accessible service location, treat
          staff and delivery personnel respectfully, follow product safety instructions, and not misuse the platform, payment
          system, promotions or reviews. You must not submit false complaints, fake reviews, unlawful content or another
          person’s personal information without authority.
        </p>
      </S>

      <S n="2.11" title="Reviews and user content">
        <p>
          Reviews should reflect genuine experiences and must not contain threats, discriminatory abuse, confidential
          information, false allegations or promotional spam. We may moderate or remove content that breaches these Terms or
          applicable law, but we do not fabricate reviews or ratings. A review may be displayed with your chosen display name or
          in anonymised form, subject to applicable law and your privacy choices.
        </p>
      </S>

      <S n="2.12" title="Intellectual property">
        <p>
          KB Stylish’s brand name, logo, original text, graphics, photographs, website design and other content are owned by or
          licensed to the Company. You may use the platform for personal or authorised business purchasing only. You must not
          copy, scrape, reproduce, modify or commercially exploit our content without written permission. Product trademarks
          and manufacturer materials remain the property of their respective owners.
        </p>
      </S>

      <S n="2.13" title="Third-party sellers, brands and service providers">
        <p>
          Where the platform lists third-party sellers or independent professionals, the listing identifies the responsible
          seller or service provider and who accepts payment, fulfils the order, provides warranty, handles returns and responds
          to complaints. KB Stylish remains responsible for its own representations, platform obligations and duties imposed by
          law, and cannot contract out of statutory liability. See our{" "}
          <L href="/legal/seller-standards">Marketplace Seller &amp; Service-Provider Standards</L>.
        </p>
      </S>

      <S n="2.14" title="B2B accounts and trade orders">
        <p>
          Approved business customers may receive negotiated prices, credit limits, minimum order quantities, trade discounts
          or delivery arrangements under a separate written quotation, purchase order or credit agreement. Credit is not
          automatic. Invoices, payment due dates, credit limits, late-payment treatment, returns of opened or used products and
          warranty handling are set out in the applicable B2B agreement and our{" "}
          <L href="/legal/b2b-terms">B2B / Professional Customer Terms</L>. No B2B clause restricts the rights of a buyer who
          qualifies as a consumer.
        </p>
      </S>

      <S n="2.15" title="Prohibited products and lawful trade">
        <p>
          KB Stylish does not list or sell products prohibited by Nepalese law. Regulated products are sold only where the
          Company and the relevant supplier hold the required approvals, licences, registrations, labelling and documentation.
        </p>
      </S>

      <S n="2.16" title="Suspension and termination">
        <p>
          We may suspend or restrict an account for suspected fraud, abuse, security threats, unlawful activity, repeated
          payment reversals or material breach, after considering the circumstances and applicable law. We will not use
          suspension to avoid a valid refund, warranty, complaint or other accrued legal obligation.
        </p>
      </S>

      <S n="2.17" title="Liability and consumer rights">
        <p>
          Nothing in these Terms excludes liability that cannot lawfully be excluded, including statutory consumer remedies,
          liability for fraud or wilful misconduct, or obligations arising from defective goods or services under applicable
          law. To the extent permitted by law, KB Stylish is not responsible for indirect losses caused solely by events outside
          its reasonable control, but this does not remove your statutory right to a refund, replacement, repair, compensation
          or other remedy.
        </p>
      </S>

      <S n="2.18" title="Force majeure">
        <p>
          Events beyond reasonable control may include natural disasters, severe weather, strikes, public emergencies, road
          closures, government restrictions, major network or payment-system outages and other events that make performance
          temporarily impossible. We will notify affected customers where reasonably possible and offer cancellation,
          rescheduling or refund as required by law.
        </p>
      </S>

      <S n="2.19" title="Governing law and disputes">
        <p>
          These Terms are governed by the laws of Nepal. You may first contact KB Stylish through our{" "}
          <L href="/legal/grievance">complaints and grievance process</L>. Nothing prevents a consumer from approaching the
          competent authority, the Department of Commerce, Supplies and Consumer Protection, a consumer court or another forum
          having jurisdiction under applicable law. Any court proceedings will be brought before a competent court in Nepal,
          subject to mandatory jurisdiction rules.
        </p>
      </S>

      <S n="2.20" title="Contact and complaints">
        <p>
          Contact customer care using the details below. Please include your order or booking ID, contact details, a
          description of the issue and relevant photos or documents. We acknowledge and handle complaints through our{" "}
          <L href="/legal/grievance">grievance process</L> within the legally required timelines.
        </p>
      </S>
    </LegalPage>
  );
}
