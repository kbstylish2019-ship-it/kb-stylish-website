import Link from "next/link";
import type { ReactNode } from "react";

// Company disclosure block, from "KB Stylish Policies Updated.docx" (30 Oct 2026).
// CONTACT_EMAIL stays on Gmail until info@kbstylish.com.np has a mailbox (no MX record yet).
export const COMPANY = {
  legalName: "K. B. Stylish Pvt. Ltd.",
  registrationNo: "208220/075/076",
  pan: "606644899",
  address: "Ward no. 32, Jadibuti, Narephant, Kathmandu Metropolitan City, Nepal",
  phone: "9801227448",
  phoneHref: "tel:+9779801227448",
  whatsappHref: "https://wa.me/9779801227448",
  email: "kbstylish2019@gmail.com",
  privacyOfficer: "Buddi Raj Bhattarai",
  coverage: "Kathmandu Valley",
  effectiveDate: "1 November 2026",
};

const linkClass = "font-medium text-brand-blue hover:underline";

export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-background px-3 py-6 md:px-4 md:py-12">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-2xl border border-border bg-white p-5 shadow-sm md:p-8">
          <h1 className="mb-2 text-2xl font-bold text-foreground md:text-3xl">{title}</h1>
          <p className="mb-8 text-sm text-muted-foreground">
            Effective {COMPANY.effectiveDate} · {COMPANY.legalName}
          </p>
          <div className="max-w-none space-y-6 leading-relaxed text-foreground/80">
            {intro && (
              <section>
                <p>{intro}</p>
              </section>
            )}
            {children}
            <ContactBlock />
            <p className="text-sm text-muted-foreground">
              See all policies on our <Link href="/legal" className={linkClass}>Legal page</Link>.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

export function S({ n, title, children }: { n?: string; title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold text-foreground mb-3">
        {n ? `${n} ` : ""}
        {title}
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function UL({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc pl-6 space-y-1">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function L({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={linkClass}>
      {children}
    </Link>
  );
}

export function Email() {
  return (
    <a href={`mailto:${COMPANY.email}`} className={linkClass}>
      {COMPANY.email}
    </a>
  );
}

export function Phone() {
  return (
    <a href={COMPANY.whatsappHref} className={linkClass}>
      {COMPANY.phone}
    </a>
  );
}

export function ContactBlock() {
  return (
    <section>
      <h2 className="text-xl font-semibold text-foreground mb-3">Contact</h2>
      <p>
        <strong>{COMPANY.legalName}</strong>
        <br />
        Company registration no. {COMPANY.registrationNo} · PAN/VAT {COMPANY.pan}
        <br />
        Registered office: {COMPANY.address}
        <br />
        Customer care (phone / WhatsApp): <Phone />
        <br />
        Email: <Email />
        <br />
        Service and delivery area: {COMPANY.coverage}
      </p>
    </section>
  );
}
