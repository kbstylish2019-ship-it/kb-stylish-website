/**
 * The ONE delivery rule, used by the header strip, home value props, product page, cart and checkout.
 *
 * QA W-23 / S-05 (2026-11-30): the same cart was promised "Free Delivery Above Rs. 2000" on the product page,
 * "Free delivery inside Kathmandu" in the header and "Free delivery inside Kathmandu Valley, 2-4 days" in the
 * cart, while checkout charged NPR 0.00. Decided 2026-12-02 (DESIGN-SYSTEM.md copy rules): free inside the Valley,
 * outside the Valley we phone the customer with the charge before dispatch. There is NO "above Rs. 2000" rule -
 * do not reintroduce one; change the wording here and every surface follows.
 */
export const DELIVERY_POLICY =
  "Free delivery inside Kathmandu Valley. Outside the Valley we call you with the delivery charge before dispatch.";

/** Short form for tight spaces (top strip, value-prop tiles, PDP line). */
export const DELIVERY_SHORT = "Free delivery inside Kathmandu Valley";

/** Second line for places that show a two-line trust tile. */
export const DELIVERY_OUTSIDE = "Outside the Valley we call you with the charge before dispatch";

/** Estimated time shown next to the rule (cart/PDP). Kept here so it can change in one place too. */
/** Short pair for small trust tiles (phone width). Same rule as DELIVERY_POLICY. */
export const DELIVERY_TILE_TITLE = "Free Valley delivery";
export const DELIVERY_TILE_DESC = "Outside the Valley we call first";

export const DELIVERY_ETA = "2–4 days in Kathmandu Valley";
