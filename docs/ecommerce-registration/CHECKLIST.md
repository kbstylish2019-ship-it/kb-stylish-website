# KB Stylish — E-commerce registration packet

Prepared 2026-10-31 by Divine Tech Innovation (developers) for K. B. Stylish Pvt. Ltd.
Draft for KB dai's review. Nothing here has been submitted anywhere.

Company facts below come from KB dai's own policies doc (30 Oct 2026). Anything we could not
verify is marked **[TBC]**.

| Field | Value |
|---|---|
| Legal entity | K. B. Stylish Pvt. Ltd. |
| Company registration no. | 208220/075/076 |
| PAN / VAT | 606644899 |
| Registered office | Ward no. 32, Jadibuti, Narephant, Kathmandu Metropolitan City |
| Customer care | 9801227448 (phone / WhatsApp) |
| Email | kbstylish2019@gmail.com (info@kbstylish.com.np once the mailbox exists) |
| E-commerce listing no. | [TBC — this is what the registration produces] |

## Who supplies what

| # | Document | Who | Status |
|---|---|---|---|
| 1 | Company registration certificate (OCR) | **KB dai provides** | |
| 2 | Latest renewal / annual filing (OCR) | **KB dai provides** | |
| 3 | MOA / AOA | **KB dai provides** | |
| 4 | PAN / VAT certificate | **KB dai provides** | |
| 5 | Tax clearance certificate (latest FY) | **KB dai provides** | |
| 6 | Directors' details + board resolution authorising the registration and the signatory | **KB dai provides** | |
| 7 | Registered office / branch details (address, lease or ownership proof if asked) | **KB dai provides** | |
| 8 | Domain ownership evidence | **We draft (§A)** + KB dai provides the register.com.np registration record | Draft below |
| 9 | Hosting agreement / details | **We supply (§B)** | Draft below |
| 10 | Privacy policy and customer policies | **We supply** — live on the website | Done 2026-10-31 |
| 11 | Cybersecurity / system audit report | **We draft a system & security overview (§C)**; a formal third-party audit, if the registry insists on one, is a separate paid engagement | Draft below |
| 12 | Payment gateway agreement / details | **We supply details (§D)**; KB dai provides the signed merchant agreements with Khalti and Nepal Payment (NPX) | Draft below |
| 13 | Website and app details | **We supply (§E)** | Draft below |

---

## A. Domain ownership — kbstylish.com.np

- Domain: `kbstylish.com.np` (website served at `https://www.kbstylish.com.np`).
- `.com.np` domains are issued free to Nepal-registered companies by Mercantile
  (register.com.np) against the company's documents, so the registrant should be
  K. B. Stylish Pvt. Ltd. **KB dai provides:** the domain approval email / registration record
  from register.com.np showing the registrant. Registrant name and date: [TBC].
- DNS is delegated to Vercel: nameservers `ns1.vercel-dns.com`, `ns2.vercel-dns.com`
  (checked 2026-10-31). The domain resolves to Vercel's edge network.
- Evidence we can attach: a screenshot of the DNS settings in the Vercel project and an
  `nslookup` printout showing the nameservers.

## B. Hosting details

| Layer | Provider | Detail |
|---|---|---|
| Website (frontend + server rendering) | **Vercel Inc.** (USA) | Next.js app deployed from the company's GitHub repository (`main` branch). Served over Vercel's global edge network. Plan: [TBC — confirm in Vercel billing]. |
| Database, authentication, file storage, server functions | **Supabase Inc.** | Project "kbstylish website", region **ap-southeast-1 (Singapore)**, PostgreSQL. Active since 2025-09-11. Currently on the **Free plan** — see note. |
| Mobile app build & distribution | **Expo / EAS** (650 Industries) | Builds the Android/iOS binaries; push notifications delivered through Expo's push service. Distributed via Google Play. |
| Transactional email | Resend | Order/booking emails sent from Supabase functions. |
| Source code | GitHub | Private repository `kbstylish2019-ship-it/kb-stylish-website`. |

Data is processed outside Nepal (Singapore and US providers). The privacy policy discloses
this (§1.8).

**Note for KB dai:** the database ran out of the Free plan's 500 MB allowance on 2026-10-31 and the
site went down until we cleaned it up. For a registered, customer-facing business, the Supabase
Pro plan (USD 25/month) is the right footing — it also adds daily backups. Decision for KB dai.

No separate hosting "agreement" is signed with these providers; they work on standard online
terms of service accepted at sign-up. We can print each provider's current terms and data
processing addendum if the registry asks for an agreement.

## C. System and security overview

Plain-language description of how the platform is built and protected, from the actual code.

**Architecture.** Customers use the website (Next.js on Vercel) or the Android app. Both talk
to one Supabase backend: a PostgreSQL database, Supabase Auth for logins, Supabase Storage for
images, and server-side edge functions for checkout, payments, orders, emails and push
notifications.

**Encryption in transit.** All traffic is HTTPS. `http://` requests are permanently redirected
to `https://`, and the site sends an HSTS header (`max-age=63072000`, two years) so browsers
refuse plain HTTP. Database connections and API calls are TLS-encrypted.

**Authentication.** Supabase Auth: email + password, and Google sign-in. Passwords are stored
hashed by Supabase, never by us. Sessions use signed, expiring JSON Web Tokens. Every server
function checks the caller's token before acting.

**Access control (Row Level Security).** Row Level Security is enabled on **all 75 tables** in
the database (verified 2026-10-31). The database itself enforces that a customer can read only
their own orders, addresses and bookings, a vendor only their own products and payouts, and a
stylist only their own bookings — even if the app code had a bug. Admin functions require an
admin role checked server-side.

**Secrets.** Payment gateway secret keys and the database service key live only in server-side
environment variables (Vercel / Supabase). They are never sent to the browser or the app.

**Payments.** Card and wallet details are entered on the gateway's own page (Khalti or NPX), not
on KB Stylish. We never see or store card numbers, PINs or wallet passwords. See §D.

**Account deletion and data rights.** Customers can delete their account in the app; this
anonymises personal data and keeps only the order records tax law requires (7 years). Public
page: `https://www.kbstylish.com.np/legal/account-deletion`. Tested end to end on production
2026-09-17.

**Operations.** Scheduled background jobs send reminders and clean up logs; a nightly job
purges old job history so the database stays within its limits.

**Not in place yet (honest list):** no formal third-party penetration test or ISO-style
audit has been done; database backups depend on the Supabase plan (daily backups come with
Pro). If the registry requires an audit report from a licensed auditor, that has to be
commissioned separately.

## D. Payment gateway details

Payment methods offered at checkout (from `src/components/checkout/OrderSummary.tsx`):

| Method | Provider | How it works |
|---|---|---|
| Khalti wallet | Khalti (Sparrow Pay Pvt. Ltd.) — Khalti ePayment API | Customer is redirected to Khalti's hosted page, pays, and returns. Our server then confirms the payment directly with Khalti's lookup API before marking the order paid; Khalti also notifies our webhook. |
| Cards & bank (NPX) | Nepal Payment (NPX) — `gateway.nepalpayment.com` | Customer is redirected to NPX's hosted gateway for card / mobile banking. Our server verifies the transaction with NPX and also receives NPX's server-to-server notification. |
| Cash on delivery | — | Paid to the rider on delivery; we phone to confirm before dispatch. |

Merchant account details (merchant IDs, settlement bank account, agreement dates): [TBC —
**KB dai provides** the signed Khalti and NPX merchant agreements]. An eSewa integration exists
in the code but is not offered at checkout.

## E. Website and app details

| Item | Value |
|---|---|
| Website | https://www.kbstylish.com.np |
| What it does | Online store for beauty, hair and salon products (multi-vendor marketplace) + salon / home beauty service booking with stylists |
| Customer policies | https://www.kbstylish.com.np/legal (privacy, terms, refund, shipping, service booking, B2B, cookies, grievance, product safety, promotions, seller standards, account deletion) |
| Android app | "KB Stylish", package `com.kbstylish.mobile`, version 1.0.1 — on Google Play closed testing, public release pending Google approval |
| iOS app | Not yet published (bundle id `com.kbstylish.mobile` reserved in the build config) |
| Service / delivery area | Kathmandu Valley |
| Developer | Divine Tech Innovation |
