import { Metadata } from "next";
import { COMPANY, Email, L, LegalPage, Phone, S, UL } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Privacy Policy | KB Stylish",
  description: "Privacy Policy for KB Stylish - how we collect, use, store and protect your personal information",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="This policy applies to www.kbstylish.com.np, the KB Stylish mobile applications, our customer-care channels, outlets and related digital services."
    >
      <S n="1.1" title="Who we are">
        <p>
          K. B. Stylish Pvt. Ltd. (“KB Stylish”, “we”, “us” or “our”) operates a beauty and salon-products commerce platform
          and provides or arranges salon, grooming and home beauty services in Nepal. This policy explains how we collect, use,
          store, disclose and protect personal information.
        </p>
      </S>

      <S n="1.2" title="Information we may collect">
        <UL
          items={[
            <><strong>Identity and contact information:</strong> name, phone number, email address and, where needed, age confirmation.</>,
            <><strong>Delivery and service information:</strong> delivery address, landmark, preferred appointment location, service address and instructions.</>,
            <><strong>Account and transaction information:</strong> login details, order history, invoices, payment status, refunds, loyalty or promotional activity and customer-care communications.</>,
            <><strong>Service-related information:</strong> hair or skin preferences, selected service, allergy or sensitivity information you choose to provide, product-use history and relevant consultation notes. We request only information reasonably needed to provide the service safely.</>,
            <><strong>Technical information:</strong> device type, operating system, IP address, browser, app activity, cookies and diagnostic logs.</>,
            <><strong>Business customer information:</strong> business name, PAN/VAT details where required, billing address, authorised contact, purchase orders and credit-account records.</>,
          ]}
        />
        <p>
          <strong>We do not collect GPS or precise location data.</strong> The KB Stylish mobile app does not request location
          permission. The only location information we hold is the address you type in yourself and the coarse, city-level
          region implied by your IP address in standard server logs.
        </p>
      </S>

      <S n="1.3" title="How we collect information">
        <p>
          We collect information directly from you when you register, browse, place an order, book a service, contact us,
          subscribe to updates, submit a review or take part in a promotion. We may also receive limited information from
          payment service providers, delivery partners, marketplace sellers or other service providers involved in fulfilling
          your request, subject to applicable law.
        </p>
      </S>

      <S n="1.4" title="Purposes of processing">
        <UL
          items={[
            "To create and administer customer accounts and verify orders or bookings.",
            "To process payments, issue invoices, deliver products, arrange services and administer returns, refunds and complaints.",
            "To communicate order updates, appointment reminders, safety instructions and service changes.",
            "To provide customer support, improve product and service quality, prevent fraud and maintain security.",
            "To personalise product recommendations and offers where permitted and, for marketing communications, where consent or another lawful basis is required.",
            "To meet tax, accounting, regulatory, law-enforcement and other legal obligations.",
          ]}
        />
      </S>

      <S n="1.5" title="Consent and choice">
        <p>
          We seek consent where required by the Privacy Act, 2075 and other applicable laws. You may choose not to provide
          optional information; however, we may be unable to complete a delivery, appointment or particular service if
          essential information is not provided. Marketing consent is separate from essential transactional communications,
          and you may opt out of marketing at any time.
        </p>
      </S>

      <S n="1.6" title="Sensitive and service-related information">
        <p>
          Information about allergies, skin sensitivity, scalp conditions or other health-related concerns is limited to what
          is relevant to a requested service. It is not used for unrelated advertising or disclosed publicly, and our staff do
          not record unnecessary medical details. Where a service may create a material risk, KB Stylish may decline, postpone
          or recommend professional medical advice rather than diagnose or treat a medical condition.
        </p>
      </S>

      <S n="1.7" title="Sharing and disclosure">
        <p>
          We may share the minimum necessary information with authorised employees, outlet teams, home-service professionals,
          delivery companies, payment gateways, hosting providers, IT and security vendors, customer-support providers,
          professional advisers and competent government authorities where legally required. A delivery partner may receive
          your name, phone number and delivery address; a home-service professional may receive the appointment details and
          service address. We do not authorise these parties to use customer information for their own unrelated marketing.
        </p>
        <p>
          <strong>We do not sell your personal information, and we do not share it with advertisers or data brokers.</strong>{" "}
          Our payment gateways (Khalti, NPX) receive only what is needed to process your payment.
        </p>
      </S>

      <S n="1.8" title="Cross-border processing">
        <p>
          Some of our cloud, hosting, email and notification providers process information outside Nepal. We assess their
          security, contractual safeguards and access controls before using them, and we do not claim that data is stored only
          in Nepal.
        </p>
      </S>

      <S n="1.9" title="Cookies and analytics">
        <p>
          Our website and app use essential cookies and similar technologies for login, cart, checkout, security and
          preferences. With appropriate notice and consent where required, analytics or advertising technologies may be used
          to understand traffic and campaign performance. You may manage cookies in your browser settings; disabling essential
          cookies may affect site functions. See our <L href="/legal/cookies">Cookies &amp; Tracking Notice</L>.
        </p>
      </S>

      <S n="1.10" title="Data security">
        <p>
          We use reasonable administrative, technical and physical safeguards, including role-based access, strong
          authentication, secure payment integrations, encryption in transit, backups, staff confidentiality obligations and
          vendor controls. No internet transmission or storage system can be guaranteed completely secure. Suspected loss,
          unauthorised access or disclosure is handled under our incident-response procedure, and we will notify you where the
          law requires.
        </p>
      </S>

      <S n="1.11" title="Retention">
        <p>
          We retain personal information only as long as reasonably necessary for the stated purposes, customer service,
          dispute resolution, security and legal or tax record-keeping. Records of completed orders and payments are kept for
          7 years under Nepali accounting and tax law, even after an account is closed, with your name and contact details
          removed so they can no longer be linked to you.
        </p>
      </S>

      <S n="1.12" title="Your requests">
        <p>
          Subject to applicable law and reasonable identity verification, you may request access to, correction or updating of
          your personal information, ask how it is used, withdraw consent where processing is based on consent, opt out of
          marketing, or close your account. Some information may need to be retained where the law requires it or where
          necessary to resolve a dispute or protect legal rights. Send requests to <Email />.
        </p>
      </S>

      <S n="1.12A" title="Deleting your account">
        <p>
          You can delete your KB Stylish account at any time in the mobile app: open the <strong>Profile</strong> tab, scroll to
          the bottom and tap <strong>Delete my account</strong>. Deletion takes effect immediately. We permanently remove your
          name, profile photo, bio, saved addresses, phone number, date of birth, shopping cart and notification device
          registrations, and your login is disabled. Reviews you posted remain visible but are re-attributed to “Deleted User”.
        </p>
        <p>
          Vendor and stylist accounts are closed by our team instead, so that outstanding payouts and confirmed bookings can be
          settled first. Full details, including how to delete your account without the app, are on our{" "}
          <L href="/legal/account-deletion">Account Deletion page</L>.
        </p>
      </S>

      <S n="1.12B" title="Mobile app permissions">
        <p>The KB Stylish app requests only these permissions. It does not access your contacts, read your SMS or track your location.</p>
        <UL
          items={[
            <><strong>Camera:</strong> only so sellers can photograph products they are listing. Never used in the background.</>,
            <><strong>Photo library:</strong> only to pick an image for a product listing or your profile. We read only the images you choose.</>,
            <><strong>Face ID / fingerprint:</strong> used solely to unlock the app on your device. Biometric data never leaves your phone.</>,
            <><strong>Notifications:</strong> order updates and booking reminders. We store an anonymous device token, deleted when you disable notifications or delete your account.</>,
          ]}
        />
      </S>

      <S n="1.13" title="Children’s information">
        <p>
          Our platform is not designed to collect personal information from children without parent or guardian involvement.
          A parent or guardian should make bookings and purchases for a minor where legally required. We may cancel or seek
          verification for a booking where age or consent requirements are not met.
        </p>
      </S>

      <S n="1.14" title="Third-party links and platforms">
        <p>
          Our website may link to social media, payment providers or other third-party websites. Their privacy practices are
          governed by their own policies; please review those before sharing information with them.
        </p>
      </S>

      <S n="1.15" title="Changes and contact">
        <p>
          We may update this policy to reflect operational or legal changes. The revised version and effective date will be
          posted here. For privacy questions or requests, contact our privacy officer, {COMPANY.privacyOfficer}, at <Email />{" "}
          or <Phone />, or write to {COMPANY.address}.
        </p>
      </S>
    </LegalPage>
  );
}
