# KB Stylish — E-commerce Registration Details

Prepared by Divine Tech Innovation for K. B. Stylish Pvt. Ltd. — Draft, November 2026.

| Field | Value |
|---|---|
| Legal entity | K. B. Stylish Pvt. Ltd. |
| Company registration no. | 208220/075/076 |
| PAN / VAT | 606644899 |
| Registered office | Ward no. 32, Jadibuti, Narephant, Kathmandu Metropolitan City |
| Customer care | 9801227448 (phone / WhatsApp) |
| Email | kbstylish2019@gmail.com |

## Document checklist

| # | Document | Status |
|---|---|---|
| 1 | Company registration certificate | Company document — to be attached |
| 2 | Latest renewal / annual filing | Company document — to be attached |
| 3 | MOA / AOA | Company document — to be attached |
| 4 | PAN / VAT certificate | Company document — to be attached |
| 5 | Tax clearance certificate | Company document — to be attached |
| 6 | Directors' details and board authorisation | Company document — to be attached |
| 7 | Registered office / branch details | Company document — to be attached |
| 8 | Domain ownership evidence | Section A (+ domain registration record) |
| 9 | Hosting details | Section B |
| 10 | Privacy policy and customer policies | Live — https://www.kbstylish.com.np/legal |
| 11 | System and security overview | Section C |
| 12 | Payment gateway details | Section D (+ merchant agreements) |
| 13 | Website and app details | Section E |

## A. Domain

| Item | Value |
|---|---|
| Domain | kbstylish.com.np |
| Website | https://www.kbstylish.com.np |
| Registrar | Mercantile (register.com.np) |
| Registrant | K. B. Stylish Pvt. Ltd. |
| Nameservers | ns1.vercel-dns.com, ns2.vercel-dns.com |

## B. Hosting

| Layer | Provider | Detail |
|---|---|---|
| Website | Vercel Inc. | Next.js application, served over HTTPS via Vercel's global edge network |
| Database, authentication, file storage, server functions | Supabase Inc. | PostgreSQL, region ap-southeast-1 (Singapore) |
| Mobile app build and distribution | Expo / EAS (650 Industries) | Android app distributed via Google Play |
| Transactional email | Resend | Order and booking notifications |
| Source code | GitHub | Private repository |

## C. System and security overview

**Architecture.** The website (Next.js on Vercel) and the Android app connect to a single Supabase backend: PostgreSQL database, Supabase Auth, Supabase Storage and server-side functions for checkout, payments, orders, email and push notifications.

**Encryption in transit.** All traffic is served over HTTPS. HTTP requests are redirected to HTTPS, and HSTS is enforced (max-age two years). Database and API connections are TLS-encrypted.

**Authentication.** Email and password via Supabase Auth. Passwords are stored hashed. Sessions use signed, expiring JSON Web Tokens, verified by every server function.

**Access control.** Row Level Security is enabled on all database tables. Customers can access only their own orders, addresses and bookings; vendors only their own products and payouts; stylists only their own bookings. Administrative functions require a server-verified admin role.

**Secrets management.** Payment gateway keys and database service keys are stored only in server-side environment variables and are never exposed to the browser or the app.

**Payments.** Card and wallet details are entered on the payment gateway's hosted page. KB Stylish does not see or store card numbers, PINs or wallet credentials.

**Data rights.** Customers can delete their account from the app. Personal data is anonymised; order records are retained for 7 years as required by law. Public page: https://www.kbstylish.com.np/legal/account-deletion

## D. Payment gateways

| Method | Provider | Flow |
|---|---|---|
| Khalti wallet | Khalti (Sparrow Pay Pvt. Ltd.) | Hosted Khalti payment page; payment verified server-to-server with Khalti before the order is confirmed |
| Cards and mobile banking | Nepal Payment (NPX) | Hosted NPX gateway; transaction verified server-to-server with NPX |
| Cash on delivery | — | Paid on delivery; order confirmed by phone before dispatch |

Merchant agreements with Khalti and NPX: to be attached.

## E. Website and app

| Item | Value |
|---|---|
| Website | https://www.kbstylish.com.np |
| Business | Multi-vendor online store for beauty, hair and salon products, and booking of salon and home beauty services |
| Customer policies | https://www.kbstylish.com.np/legal |
| Android app | KB Stylish (com.kbstylish.mobile), Google Play |
| Service area | Kathmandu Valley |
| Developer | Divine Tech Innovation |
