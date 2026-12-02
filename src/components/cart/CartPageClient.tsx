"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2, ShoppingBag, CalendarCheck, Truck, RotateCcw, Phone, Banknote, MapPin } from "lucide-react";
import useDecoupledCartStore from "@/lib/store/decoupledCartStore";
import UseFreeBooking from "@/components/cart/UseFreeBooking";
import { formatNPR } from "@/lib/utils";
import { DELIVERY_ETA, DELIVERY_POLICY } from "@/lib/constants/delivery";

/**
 * The cart review step.
 *
 * There was no /cart route at all: the header cart button linked straight to
 * /checkout, so tapping it dropped the customer into line items, an address form
 * and payment buttons in one long mobile scroll. Every Nepali marketplace these
 * customers have used (Daraz, SastoDeal) has a review-then-checkout step, so
 * landing on a form reads as the site trying to take money immediately.
 *
 * 2 Dec 2026 (QA S-02): on a 390px phone the Remove button was overlapped by the line-total column (only its left
 * ~20% took taps) and the price was printed twice per row. Each row is now a two-line layout - name + variant on top,
 * [stepper + Remove] on the left and the line total on the right, wrapping on very narrow screens - so nothing can
 * sit on top of the Remove button, and the price appears once (the unit price is shown only as "x each" when qty > 1).
 */
export default function CartPageClient() {
  const router = useRouter();
  const productItems = useDecoupledCartStore((s) => s.productItems);
  const bookingItems = useDecoupledCartStore((s) => s.bookingItems);
  const updateProductQuantity = useDecoupledCartStore((s) => s.updateProductQuantity);
  const removeProductItem = useDecoupledCartStore((s) => s.removeProductItem);
  const removeBookingItem = useDecoupledCartStore((s) => s.removeBookingItem);
  const isUpdatingItem = useDecoupledCartStore((s) => s.isUpdatingItem);

  const productTotal = productItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const bookingTotal = bookingItems.reduce((s, b) => s + b.price, 0);
  const total = productTotal + bookingTotal;
  const count = productItems.length + bookingItems.length;
  const servicesOnly = productItems.length === 0 && bookingItems.length > 0;
  // Item 7: set when a free booking was just used, so the customer sees a confirmation even if the cart is now empty.
  const [freeBookingUsed, setFreeBookingUsed] = React.useState<string | null>(null);
  const freeBookingNotice = freeBookingUsed ? (
    <div
      role="status"
      className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left text-sm text-emerald-900"
      data-testid="free-booking-confirmed"
    >
      <p className="font-semibold">Your free booking is confirmed: {freeBookingUsed}.</p>
      <p className="mt-1">Nothing to pay for it. See your appointment under My bookings.</p>
      <Link href="/bookings" className="mt-2 inline-flex min-h-11 items-center font-semibold text-emerald-900 underline">
        View my bookings
      </Link>
    </div>
  ) : null;

  if (count === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        {freeBookingNotice}
        <span className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
          <ShoppingBag className="h-10 w-10 text-brand-blue" />
        </span>
        <h1 className="mb-2 text-2xl font-bold text-foreground">Your cart is empty</h1>
        <p className="mb-6 text-muted-foreground">Browse products or book an appointment with a stylist.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/shop"
            className="inline-flex min-h-12 items-center rounded-[10px] bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Shop products
          </Link>
          <Link
            href="/book-a-stylist"
            className="inline-flex min-h-12 items-center rounded-[10px] border-2 border-primary bg-white px-6 text-sm font-semibold text-primary hover:bg-secondary"
          >
            Book a stylist
          </Link>
        </div>
      </div>
    );
  }

  return (
    // pb-40 on phones: room for the sticky checkout bar + the bottom nav under it.
    <div className="mx-auto max-w-6xl px-3 py-4 pb-40 sm:px-4 md:py-6 md:pb-8">
      {freeBookingNotice}
      <h1 className="mb-1 text-2xl font-bold text-foreground">Your cart</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        {count} item{count === 1 ? "" : "s"}
      </p>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {productItems.length > 0 && (
            <section className="rounded-xl border border-border bg-white p-3 shadow-sm md:p-4" aria-labelledby="cart-products">
              <h2 id="cart-products" className="mb-1 text-lg font-semibold text-foreground">
                Products
              </h2>
              <ul className="divide-y divide-border">
                {productItems.map((item) => (
                  <li key={item.id} className="flex gap-3 py-3">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/40">
                      {item.image_url && (
                        <Image
                          src={item.image_url}
                          alt={item.product_name || "Product"}
                          fill
                          sizes="80px"
                          className="object-contain p-1"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">{item.product_name}</p>
                      {item.variant_name && <p className="mt-0.5 text-xs text-muted-foreground">{item.variant_name}</p>}
                      {item.quantity > 1 && (
                        <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{formatNPR(item.price)} each</p>
                      )}

                      {/* Controls row: nothing absolutely positioned or floated here, so nothing can cover Remove (S-02). */}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <div className="flex items-center gap-1">
                          <div className="flex items-center rounded-[10px] border border-input">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${item.product_name}`}
                              disabled={!!isUpdatingItem?.[item.id] || item.quantity <= 1}
                              onClick={() => updateProductQuantity(item.id, item.quantity - 1)}
                              className="flex h-11 w-11 items-center justify-center text-foreground hover:bg-muted disabled:opacity-40"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="w-8 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${item.product_name}`}
                              disabled={!!isUpdatingItem?.[item.id]}
                              onClick={() => updateProductQuantity(item.id, item.quantity + 1)}
                              className="flex h-11 w-11 items-center justify-center text-foreground hover:bg-muted disabled:opacity-40"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeProductItem(item.id)}
                            className="flex h-11 items-center gap-1 rounded-[10px] px-2 text-sm text-muted-foreground hover:bg-red-50 hover:text-sale"
                            aria-label={`Remove ${item.product_name}`}
                          >
                            <Trash2 className="h-4 w-4" /> Remove
                          </button>
                        </div>
                        <p className="price text-base text-primary">{formatNPR(item.price * item.quantity)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {bookingItems.length > 0 && (
            <section className="rounded-xl border border-border bg-white p-3 shadow-sm md:p-4" aria-labelledby="cart-appointments">
              <h2 id="cart-appointments" className="mb-1 flex items-center gap-2 text-lg font-semibold text-foreground">
                <CalendarCheck className="h-5 w-5 text-brand-blue" /> Appointments
              </h2>
              <ul className="divide-y divide-border">
                {bookingItems.map((b) => (
                  <li key={b.reservation_id} className="flex items-start gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{b.service_name}</p>
                      <p className="text-xs text-muted-foreground">with {b.stylist_name}</p>
                      <p className="mt-0.5 text-xs font-medium text-brand-blue">
                        {new Date(b.start_time).toLocaleString("en-GB", {
                          timeZone: "Asia/Kathmandu",
                          weekday: "short",
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                      <p className="price mt-1 text-base text-primary">{formatNPR(b.price)}</p>
                      <UseFreeBooking
                        reservationId={b.reservation_id}
                        price={b.price}
                        serviceName={b.service_name}
                        onRedeemed={setFreeBookingUsed}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBookingItem(b.reservation_id)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-red-50 hover:text-sale"
                      aria-label={`Remove ${b.service_name}`}
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-1 flex items-start gap-2 rounded-lg bg-secondary/60 p-3 text-xs text-foreground/80">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
                Appointments take place at the KB Stylish salon branch you picked. There is no delivery for services.
              </p>
            </section>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="space-y-3 lg:sticky lg:top-28">
            <section className="rounded-xl border border-border bg-white p-4 shadow-sm" aria-labelledby="cart-summary">
              <h2 id="cart-summary" className="mb-3 text-lg font-semibold text-foreground">
                Order summary
              </h2>
              <dl className="space-y-2 text-sm">
                {productItems.length > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Products</dt>
                    <dd className="tabular-nums text-foreground">{formatNPR(productTotal)}</dd>
                  </div>
                )}
                {bookingItems.length > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Appointments</dt>
                    <dd className="tabular-nums text-foreground">{formatNPR(bookingTotal)}</dd>
                  </div>
                )}
                {!servicesOnly && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Delivery</dt>
                    <dd className="text-right font-medium text-emerald-700">Free in Kathmandu Valley</dd>
                  </div>
                )}
                <div className="mt-2 flex justify-between border-t border-border pt-3 text-base">
                  <dt className="font-semibold text-foreground">Total</dt>
                  <dd className="price text-lg text-primary">{formatNPR(total)}</dd>
                </div>
              </dl>

              {/* QA W-05 (2 Dec 2026): a service-only cart said "Cash on delivery available" and listed returns.
                  Appointments are not delivered or returned - they are paid at the salon (same wording as checkout). */}
              <p className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-2.5 text-xs font-medium text-emerald-800" data-testid="cart-pay-note">
                <Banknote className="h-4 w-4 shrink-0" />{" "}
                {servicesOnly ? "Pay at the salon after your service" : "Cash on delivery available"}
              </p>

              <button
                type="button"
                onClick={() => router.push("/checkout")}
                className="mt-4 hidden min-h-12 w-full rounded-[10px] bg-primary px-5 text-base font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 md:block"
              >
                Proceed to checkout
              </button>
              <Link
                href="/shop"
                className="mt-1 flex min-h-11 items-center justify-center text-sm font-medium text-brand-blue hover:underline"
              >
                Continue shopping
              </Link>
            </section>

            {/* The reassurance a first-time COD buyer needs, at the decision point. */}
            <section className="rounded-xl border border-border bg-white p-4 text-xs text-foreground/80 shadow-sm">
              {!servicesOnly && (
                <p className="mb-2 flex items-start gap-2">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
                  <span>
                    {DELIVERY_POLICY} {DELIVERY_ETA}.
                  </span>
                </p>
              )}
              {!servicesOnly && (
                <p className="mb-2 flex items-start gap-2">
                  <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" /> 7-day returns on unused products.
                </p>
              )}
              <p className="flex items-start gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" /> Questions?{" "}
                <a href="tel:+9779801227448" className="font-medium text-brand-blue hover:underline">
                  9801227448
                </a>
              </p>
            </section>
          </div>
        </div>
      </div>

      {/* Phone: sticky total + checkout bar, sitting above the 64px bottom nav */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-white px-3 py-2 shadow-[0_-4px_14px_rgba(0,0,0,0.08)] md:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="price text-lg leading-tight text-primary">{formatNPR(total)}</p>
          </div>
          <button
            type="button"
            onClick={() => router.push("/checkout")}
            className="min-h-12 flex-1 rounded-[10px] bg-primary px-4 text-base font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Checkout
          </button>
        </div>
      </div>
    </div>
  );
}
