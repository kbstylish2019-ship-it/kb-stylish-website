# Policies doc → website: what we filled in or changed (2026-10-31)

KB dai's "KB Stylish Policies Updated.docx" left blanks. These are the values now live. **KB dai
should confirm or correct each one.** Every policy is one file in `src/app/legal/<slug>/page.tsx`, and
shared company details are in `src/components/legal/LegalDoc.tsx` (`COMPANY`).

| Where | Doc said | Live value | Why |
|---|---|---|---|
| All pages, contact email | info@kbstylish.com.np | kbstylish2019@gmail.com | info@ has no mailbox (no MX record), so mail to it would bounce. Switch `COMPANY.email` once the mailbox exists. |
| Refund 3.4, change-of-mind window | [insert number] days | 7 days | Same as the previous live refund policy |
| Refund 3.9, refund timing | [5–7] business days | 5–7 business days | Doc's suggested value |
| Shipping 4.3, processing time | [business-day range] | "processed promptly", no number | No agreed figure. We didn't invent one. |
| Shipping 4.6, delivery attempts | up to [number] | "reasonable delivery attempts" | Same reason |
| Service 5.9, cancellation notice | [12/24] hours | 24 hours | Doc's suggested value |
| Service 5.10, no-show wait | [15] minutes | 15 minutes | Doc's suggested value |
| Service 5.14 and B2B 6.5, reporting window | [48] hours | 48 hours | Doc's suggested value |
| Privacy 1.2, technical info | "approximate location where permission is enabled" | Removed. The page states that the app requests no location permission. | The app has no location permission, and that is what we declared to Google Play (Data Safety). The doc's wording would contradict that declaration. |
| Privacy 1.15, contact | [placeholders] | Buddi Raj Bhattarai, the email, 9801227448, registered office | From the doc's company block |
| Privacy, extra sections | — | Kept: account deletion, app permissions, "we don't sell data", Khalti/NPX named, 7-year order-record retention | Google Play and the mobile app depend on these |
| Grievance 8.1 | [dedicated email], [telephone/WhatsApp], complaint form | Email, 9801227448, /support page | There is no dedicated complaint form yet. /support is the closest thing. |
| Internal drafting notes, e.g. "Do not advertise nationwide delivery unless…" | instructions to staff | Rewritten as customer-facing commitments, or dropped | They are notes to staff, not customer text |
| Section 11 title | "(IF APPLICABLE)" | Dropped | The site does have third-party vendors, so the section applies |
| Effective date | 1 November 2026 | 1 November 2026 | — |

The doc's own note says a Nepal-licensed lawyer should review it before publication. KB dai asked
for it to go live, and it is live. That lawyer review is still his to arrange.
