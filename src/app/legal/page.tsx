import { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  Briefcase,
  CalendarCheck,
  Cookie,
  FileText,
  Gift,
  MessageSquareWarning,
  RotateCcw,
  Shield,
  Store,
  Truck,
  UserX,
} from "lucide-react";
import { ContactBlock } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Legal | KB Stylish",
  description: "Customer policies and terms of service for KB Stylish",
};

export default function LegalIndexPage() {
  const legalPages = [
    { title: "Privacy Policy", description: "How we collect, use and protect your data", href: "/legal/privacy", icon: Shield },
    { title: "Terms of Service", description: "Terms for using KB Stylish", href: "/legal/terms", icon: FileText },
    { title: "Refund, Return & Warranty", description: "Returns, refunds, replacements and warranty", href: "/legal/refund", icon: RotateCcw },
    { title: "Shipping & Delivery", description: "Delivery coverage, charges and fulfilment", href: "/legal/shipping", icon: Truck },
    { title: "Service Booking & Cancellation", description: "Salon and home-service bookings and guarantee", href: "/legal/service-booking", icon: CalendarCheck },
    { title: "B2B / Professional Terms", description: "Terms for salons and business customers", href: "/legal/b2b-terms", icon: Briefcase },
    { title: "Cookies & Tracking", description: "Cookies and similar technologies", href: "/legal/cookies", icon: Cookie },
    { title: "Complaints & Grievance", description: "How to complain and how we respond", href: "/legal/grievance", icon: MessageSquareWarning },
    { title: "Product Safety & Authenticity", description: "Safety, authenticity and recalls", href: "/legal/product-safety", icon: BadgeCheck },
    { title: "Promotions & Loyalty", description: "Discounts, gift cards and loyalty points", href: "/legal/promotions", icon: Gift },
    { title: "Seller & Service-Provider Standards", description: "Standards for marketplace sellers", href: "/legal/seller-standards", icon: Store },
    { title: "Vendor Terms & Conditions", description: "Terms for vendors selling on KB Stylish", href: "/legal/vendor-terms", icon: Store },
    { title: "Account Deletion", description: "How to delete your account and data", href: "/legal/account-deletion", icon: UserX },
  ];

  return (
    <main className="min-h-screen bg-[var(--kb-bg-dark)] py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">Legal</h1>
        <p className="text-foreground/60 mb-8">Customer policies and terms of service, effective 1 November 2026</p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {legalPages.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              className="rounded-2xl border border-white/10 bg-white/5 p-6 ring-1 ring-white/10 hover:bg-white/10 transition-colors"
            >
              <page.icon className="h-8 w-8 text-[var(--kb-primary-brand)] mb-3" />
              <h2 className="text-lg font-semibold mb-1">{page.title}</h2>
              <p className="text-sm text-foreground/60">{page.description}</p>
            </Link>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-8 ring-1 ring-white/10 text-foreground/80">
          <ContactBlock />
        </div>
      </div>
    </main>
  );
}
