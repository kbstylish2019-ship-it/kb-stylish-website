import React from 'react';
import Link from 'next/link';

/**
 * What /vendor/dashboard shows a signed-in person who is not (yet) a vendor (W-A1, 2 Dec 2026).
 *
 * Before: a silent redirect('/') — a pending applicant tapping "Seller dashboard" landed on the home page and it
 * looked like a broken link. Now the page says where their application stands, using the same
 * vendor_profiles.application_state values /vendor/apply already reads.
 *
 * `lookupFailed` is kept separate from "no application": if the role check or the profile read errored we must not
 * tell a real vendor "you have not applied".
 */
export type VendorAccessState = string | null | undefined;

export default function VendorAccessNotice({
  applicationState,
  verificationStatus,
  businessName,
  lookupFailed = false,
}: {
  applicationState: VendorAccessState;
  verificationStatus?: string | null;
  businessName?: string | null;
  lookupFailed?: boolean;
}) {
  const state = applicationState ?? null;
  const underReview =
    state === 'submitted' ||
    state === 'under_review' ||
    (state === null && verificationStatus === 'pending');

  let title: string;
  let body: React.ReactNode;
  let cta: { href: string; label: string } | null = null;

  if (lookupFailed) {
    title = "We couldn't open your seller dashboard";
    body = 'Something went wrong while checking your seller account. Please refresh the page in a moment. If it keeps happening, contact support.';
    cta = { href: '/support', label: 'Contact support' };
  } else if (underReview) {
    title = 'Your application is under review';
    body = (
      <>
        Thanks for applying{businessName ? <> with <span className="font-medium text-[#111827]">{businessName}</span></> : null}. Our
        team is checking your details and will get back to you within 1–2 business days. Your seller dashboard opens
        here as soon as you are approved.
      </>
    );
    cta = { href: '/', label: 'Back to shopping' };
  } else if (state === 'info_requested') {
    title = 'We need a little more information';
    body = 'Our team has asked for more details about your application. Please check your email for what is needed.';
    cta = { href: '/profile', label: 'Go to my profile' };
  } else if (state === 'rejected' || verificationStatus === 'rejected') {
    title = 'Your application was not approved';
    body = 'You can send a new application with updated information.';
    cta = { href: '/vendor/apply', label: 'Apply again' };
  } else if (state === 'draft') {
    title = 'Finish your seller application';
    body = 'You started an application but have not sent it yet.';
    cta = { href: '/vendor/apply', label: 'Continue application' };
  } else {
    title = 'This page is for KB Stylish sellers';
    body = 'You need an approved seller account to open the seller dashboard. Want to sell on KB Stylish?';
    cta = { href: '/vendor/apply', label: 'Apply to sell' };
  }

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center px-4 py-16">
      <div className="w-full rounded-xl border border-gray-200 bg-white p-6 text-center shadow-sm" data-testid="vendor-access-notice">
        <h1 className="text-xl font-semibold text-[#111827]">{title}</h1>
        <p className="mt-2 text-sm text-[#6B7280]">{body}</p>
        {cta && (
          <div className="mt-5 flex justify-center">
            <Link
              href={cta.href}
              className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[var(--kb-brand)] px-4 text-sm font-semibold text-white hover:bg-[var(--kb-brand-deep)]"
            >
              {cta.label}
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
