import Link from "next/link";
import { Phone, Mail, MapPin, Facebook, Youtube, Truck, ShieldCheck, Clock, Headset } from "lucide-react";
import Logo from "@/components/brand/Logo";
import { DELIVERY_POLICY, DELIVERY_TILE_DESC, DELIVERY_TILE_TITLE } from "@/lib/constants/delivery";

// Trust points, moved here from the home page (8 Dec 2026, client request). Delivery line from the ONE constant.
const TRUST_POINTS = [
  { icon: Truck, title: DELIVERY_TILE_TITLE, desc: DELIVERY_TILE_DESC },
  { icon: ShieldCheck, title: "Genuine products", desc: "100% authentic brands" },
  { icon: Clock, title: "Cash on delivery", desc: "Pay when it arrives" },
  { icon: Headset, title: "We're here to help", desc: "Call or WhatsApp 9801227448" },
];

const POLICY_LINKS: [string, string][] = [
  ["/legal/privacy", "Privacy Policy"],
  ["/legal/terms", "Terms of Service"],
  ["/legal/refund", "Refund & Return"],
  ["/legal/shipping", "Shipping & Delivery"],
  ["/legal/service-booking", "Service Booking & Cancellation"],
  ["/legal/b2b-terms", "B2B Terms"],
  ["/legal/cookies", "Cookies"],
  ["/legal/grievance", "Complaints & Grievance"],
  ["/legal/product-safety", "Product Safety & Authenticity"],
  ["/legal/promotions", "Promotions & Loyalty"],
  ["/legal/seller-standards", "Seller Standards"],
  ["/legal/account-deletion", "Account Deletion"],
];

const SHOP_LINKS: [string, string][] = [
  ["/shop", "Shop all products"],
  ["/shop?category=facial-kits", "Facial kits"],
  ["/shop?category=hair-care", "Hair care"],
  ["/shop?category=combos", "Combo deals"],
  ["/book-a-stylist", "Book a stylist"],
  ["/track-order", "Track order"],
];

const HELP_LINKS: [string, string][] = [
  ["/about", "About us"],
  ["/support", "Help & support"],
  ["/vendor/apply", "Become a seller"],
  ["/legal/privacy", "Privacy policy"],
  ["/legal/terms", "Terms of service"],
  ["/legal/refund", "Refund policy"],
  ["/legal/shipping", "Shipping policy"],
];

const linkClass =
  "inline-flex min-h-11 items-center text-sm text-white/70 transition-colors hover:text-white md:min-h-0 md:py-1";

/**
 * Site footer. Navy surface, so it uses the white-KB logo (kb-logo-on-dark) - the one place that file is correct.
 * The ONLY footer on the site: /track-order used to render a second one (QA W-17) and now relies on this one.
 */
export default function Footer() {
  return (
    <footer className="mt-10 bg-primary text-white">
      <div className="mx-auto max-w-7xl px-4 py-10 md:py-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-5">
          <div className="col-span-2 lg:col-span-1">
            <Logo tone="dark" height={32} />
            <p className="mt-4 text-sm leading-relaxed text-white/70">
              KB Stylish is Nepal’s first integrated hair and beauty platform, offering salon services, at-home beauty
              services, and a B2B/B2C e-commerce marketplace — all with a commitment to quality, hygiene, and
              affordability.
            </p>
            <div className="mt-4 flex gap-2">
              <a
                href="https://www.facebook.com/kbstylish"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="KB Stylish on Facebook"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-brand-blue"
              >
                <Facebook className="h-5 w-5" />
              </a>
              <a
                href="https://www.tiktok.com/@kbstylishofficial?_r=1&_t=ZS-93KqXPZyLUCh"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="KB Stylish on TikTok"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-black"
              >
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                </svg>
              </a>
              <a
                href="https://youtube.com/@kbstylish?si=fRUyDYqYor6LpDqe"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="KB Stylish on YouTube"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-[#FF0000]"
              >
                <Youtube className="h-5 w-5" />
              </a>
            </div>
          </div>

          <nav aria-label="Shop links">
            <h2 className="mb-3 text-base font-semibold text-gold">Quick links</h2>
            <ul>
              {SHOP_LINKS.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className={linkClass}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <section aria-label="Why KB Stylish">
            <h2 className="mb-3 text-base font-semibold text-gold">Why KB Stylish</h2>
            <ul className="space-y-3">
              {TRUST_POINTS.map((p) => (
                <li key={p.title} className="flex items-start gap-2.5">
                  <p.icon className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight text-white">{p.title}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-white/60">{p.desc}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <nav aria-label="Customer service links" className="col-span-2 sm:col-span-1">
            <h2 className="mb-3 text-base font-semibold text-gold">Customer service</h2>
            <ul>
              {HELP_LINKS.map(([href, label]) => (
                <li key={href + label}>
                  <Link href={href} className={linkClass}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="col-span-2 sm:col-span-1">
            <h2 className="mb-3 text-base font-semibold text-gold">Contact us</h2>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                <span className="text-white/70">Narephat, Kathmandu</span>
              </li>
              <li>
                <a href="tel:+9779801227448" className="flex min-h-11 items-center gap-3 text-white/70 hover:text-white md:min-h-0">
                  <Phone className="h-5 w-5 shrink-0 text-gold" />
                  +977 9801227448
                </a>
              </li>
              <li>
                <a
                  href="mailto:kbstylish2019@gmail.com"
                  className="flex min-h-11 items-center gap-3 break-all text-white/70 hover:text-white md:min-h-0"
                >
                  <Mail className="h-5 w-5 shrink-0 text-gold" />
                  kbstylish2019@gmail.com
                </a>
              </li>
            </ul>

            <div className="mt-5">
              <p className="mb-2 text-xs uppercase tracking-wide text-white/50">We accept</p>
              {/* Payment methods live at checkout. Debit/credit cards are NOT accepted - do not list them. */}
              <div className="flex flex-wrap gap-2 text-xs font-medium">
                {["Cash on delivery", "Khalti", "NPX"].map((m) => (
                  <span key={m} className="rounded-md bg-white/10 px-2.5 py-1.5">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-8 rounded-xl bg-black/20 px-4 py-3 text-xs text-white/70">{DELIVERY_POLICY}</p>
      </div>

      {/* Policies + company disclosure (KB Stylish Policies, effective 1 Nov 2026) */}
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl space-y-3 px-4 py-6 text-xs text-white/50">
          <nav aria-label="Policies" className="flex flex-wrap gap-x-4 gap-y-1">
            {POLICY_LINKS.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="inline-flex min-h-11 items-center text-white/70 transition-colors hover:text-white md:min-h-0 md:py-1"
              >
                {label}
              </Link>
            ))}
          </nav>
          <p>
            K. B. Stylish Pvt. Ltd. · Company Reg. No. 208220/075/076 · PAN/VAT 606644899 · Jadibuti, Narephant,
            Kathmandu-32, Nepal
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-white/50 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} KB Stylish. All rights reserved.</p>
          <p>
            Crafted with ❤️ by <span className="text-white/70">Divine Tech Innovation</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
