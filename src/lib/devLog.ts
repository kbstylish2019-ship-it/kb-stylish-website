/**
 * Development-only console.log.
 *
 * QA W-20 (2026-11-30): 30+ plain console.log calls in the cart/auth code printed guest cart
 * tokens and cart internals ("Using existing token: <token>") in every visitor's production
 * console and in server logs. NODE_ENV is inlined by Next at build time, so in production this
 * is a no-op and the arguments are never serialised. console.error / console.warn are
 * untouched - failures must stay visible.
 */
export function devLog(...args: unknown[]): void {
  if (process.env.NODE_ENV !== 'production') {
    console.log(...args);
  }
}
