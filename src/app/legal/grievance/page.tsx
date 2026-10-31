import { Metadata } from "next";
import { Email, L, LegalPage, Phone, S } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Customer Complaints & Grievance Redressal Policy | KB Stylish",
  description: "How to raise a complaint with KB Stylish and how we handle it",
};

export default function GrievancePolicyPage() {
  return (
    <LegalPage
      title="Customer Complaints & Grievance Redressal Policy"
      intro="KB Stylish maintains an accessible complaint channel and a documented process for receiving, investigating, deciding and closing customer complaints."
    >
      <S n="8.1" title="How to complain">
        <p>
          Contact us by email at <Email />, by phone or WhatsApp on <Phone />, through our{" "}
          <L href="/support">Help &amp; Support page</L> or at a KB Stylish outlet. Please include your name, contact details,
          order or booking ID, the type of complaint, a description, the resolution you want and any supporting evidence.
        </p>
      </S>
      <S n="8.2" title="Acknowledgement and case number">
        <p>
          Every complaint is logged in a central register and assigned a case number. We send a prompt acknowledgement with the
          case number and when to expect the next update.
        </p>
      </S>
      <S n="8.3" title="Investigation and decision">
        <p>
          The assigned grievance officer reviews order and payment records, the product listing, dispatch proof, staff notes,
          service records, photographs and relevant communications. We provide a reasoned written decision within the period
          required by the E-Commerce Act and applicable rules, and in any case within 15 days where the law requires it. We aim
          to resolve ordinary complaints well before that deadline.
        </p>
      </S>
      <S n="8.4" title="Escalation">
        <p>
          If you are dissatisfied, the complaint may be escalated to the Customer Care Manager and then to a designated senior
          management officer. You retain the right to approach the competent government authority or legal forum.
        </p>
      </S>
      <S n="8.5" title="Complaint records and trend review">
        <p>
          We keep a secure register of each complaint: date received, issue, category, responsible team, evidence, action
          taken, any refund or replacement, response date, closure date and root cause. Management reviews recurring issues
          monthly and implements corrective actions.
        </p>
      </S>
      <S n="8.6" title="Non-retaliation">
        <p>
          You will not be penalised for raising a genuine complaint or exercising statutory rights. Our staff will not
          threaten, intimidate or publish a complainant’s personal details.
        </p>
      </S>
    </LegalPage>
  );
}
