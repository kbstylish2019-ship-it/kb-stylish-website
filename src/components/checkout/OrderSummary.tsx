"use client";
import React from "react";
import type { OrderCosts, PaymentMethod } from "@/lib/types";
import { formatNPR, cn } from "@/lib/utils";
import { ShieldCheck, Banknote, CreditCard, Smartphone, Check } from "lucide-react";
import { DELIVERY_POLICY } from "@/lib/constants/delivery";

interface OrderSummaryProps {
  costs: OrderCosts;
  discountCode: string;
  onDiscountCodeChange: (v: string) => void;
  selectedPayment?: PaymentMethod;
  onPaymentSelect: (m: PaymentMethod) => void;
  onPlaceOrder: () => void;
  placeOrderEnabled?: boolean;
  isProcessing?: boolean;
  error?: string | null;
  onClearError?: () => void;
  /** Plain-language reason the button is disabled, shown above it. */
  blockedReason?: string | null;
  /** Called when a blocked button is pressed, so the form can reveal all errors. */
  onBlockedAttempt?: () => void;
  /**
   * Service-only cart (appointments, nothing to ship): no "Shipping" row, and the cash option reads
   * "Pay at the salon" instead of "Cash on delivery" (DESIGN-SYSTEM.md copy rules: services never say delivery).
   * The underlying payment method id stays "cod" - the API contract is unchanged.
   */
  servicesOnly?: boolean;
  /**
   * QA W-04 (2 Dec 2026): delivery address is outside Kathmandu Valley. The summary used to read "Delivery: Free"
   * there while the copy below said "we call you with the charge" - it now says the charge is confirmed by phone.
   * undefined = no district chosen yet (keeps the neutral Valley wording).
   */
  outsideValley?: boolean;
}

export default function OrderSummary({
  costs,
  discountCode,
  onDiscountCodeChange,
  selectedPayment,
  onPaymentSelect,
  onPlaceOrder,
  placeOrderEnabled = true,
  isProcessing = false,
  error = null,
  onClearError,
  blockedReason = null,
  onBlockedAttempt,
  servicesOnly = false,
  outsideValley = false,
}: OrderSummaryProps) {
  // COD first and visually prominent: it is what first-time Nepali buyers pick (nothing to pay online).
  const paymentBtns: { id: PaymentMethod; label: string; sub: string; icon: React.ElementType; recommended?: boolean }[] = [
    {
      id: "cod",
      label: servicesOnly ? "Pay at the salon" : "Cash on delivery",
      sub: servicesOnly ? "Pay after your service" : "Pay in cash when your parcel arrives",
      icon: Banknote,
      recommended: true,
    },
    { id: "khalti", label: "Khalti", sub: "Pay now with your Khalti wallet", icon: Smartphone },
    { id: "npx", label: "Bank & wallets (NPX)", sub: "Nepal Payment gateway", icon: CreditCard },
  ];

  return (
    <aside className="rounded-xl border border-border bg-white p-4 shadow-sm md:p-5" aria-labelledby="order-summary-title">
      <h2 id="order-summary-title" className="mb-3 text-lg font-semibold tracking-tight text-foreground">
        Order summary
      </h2>

      <div className="space-y-2 text-sm">
        {costs.productSubtotal > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Products</span>
            <span className="font-medium tabular-nums text-foreground">{formatNPR(costs.productSubtotal)}</span>
          </div>
        )}
        {costs.serviceFees > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Appointments</span>
            <span className="font-medium tabular-nums text-foreground">{formatNPR(costs.serviceFees)}</span>
          </div>
        )}
        {!servicesOnly && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Delivery</span>
            <span className="text-right font-medium tabular-nums text-foreground" data-testid="delivery-charge">
              {costs.shipping > 0
                ? formatNPR(costs.shipping)
                : outsideValley
                  ? "We'll call you with the charge"
                  : "Free"}
            </span>
          </div>
        )}
        {!servicesOnly && outsideValley && costs.shipping === 0 && (
          <p className="text-xs text-amber-800">Total below is for your items only. The delivery charge is added when we call you.</p>
        )}
        {costs.discount > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Discount</span>
            <span className="font-medium tabular-nums text-emerald-700">- {formatNPR(costs.discount)}</span>
          </div>
        )}
        <div className="my-2 h-px bg-border" />
        <div className="flex items-center justify-between">
          <span className="text-base font-semibold text-foreground">Total</span>
          <span className="price text-2xl text-primary">{formatNPR(costs.total)}</span>
        </div>
        {!servicesOnly && (
          <p className="text-xs text-muted-foreground">{DELIVERY_POLICY}</p>
        )}
      </div>

      <fieldset className="mt-5 scroll-mt-28" id="payment-methods">
        <legend className="mb-2 text-sm font-semibold text-foreground">Payment method</legend>
        <div className="grid grid-cols-1 gap-2">
          {paymentBtns.map((p) => {
            const selected = selectedPayment === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onPaymentSelect(p.id)}
                aria-pressed={selected}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition",
                  selected
                    ? "border-primary bg-secondary"
                    : p.recommended
                      ? "border-emerald-300 bg-emerald-50/60 hover:border-emerald-500"
                      : "border-border hover:border-primary/40 hover:bg-muted/50"
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                    selected ? "bg-primary text-white" : "bg-muted text-foreground/70"
                  )}
                >
                  <p.icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    {p.label}
                    {p.recommended && (
                      <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        Easiest
                      </span>
                    )}
                  </span>
                  <span className="block text-xs text-muted-foreground">{p.sub}</span>
                </span>
                {selected && <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </fieldset>

      {selectedPayment === "cod" && (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          {servicesOnly ? (
            <>
              <strong>Nothing to pay now.</strong> Pay {formatNPR(costs.total)} at the salon after your service. We may
              call you to confirm your appointment.
            </>
          ) : (
            <>
              <strong>Cash on delivery — nothing to pay now.</strong> Pay {formatNPR(costs.total)} in cash to the rider
              when your parcel arrives. No extra COD charge. We will call you to confirm before dispatch.
            </>
          )}
        </p>
      )}

      {/* QA W-01 (2 Dec 2026): the reason sat in a `title` tooltip that touch users never see. It is now visible
          text directly above the button on every size, wired to it with aria-describedby, and tapping the greyed
          button calls onBlockedAttempt, which scrolls to and focuses the first missing field. */}
      {blockedReason && !isProcessing && (
        <p
          id="place-order-blocked-reason"
          role="status"
          aria-live="polite"
          className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900"
          data-testid="place-order-blocked-reason"
        >
          {blockedReason}
        </p>
      )}

      <button
        type="button"
        onClick={() => {
          if (isProcessing) return;
          if (!placeOrderEnabled || !selectedPayment) {
            onBlockedAttempt?.();
            return;
          }
          onPlaceOrder();
        }}
        disabled={isProcessing}
        aria-busy={isProcessing}
        aria-describedby={blockedReason && !isProcessing ? "place-order-blocked-reason" : undefined}
        data-testid="place-order"
        className={cn(
          blockedReason && !isProcessing ? "mt-2" : "mt-5",
          "min-h-12 w-full rounded-[10px] px-5 text-base font-semibold shadow-sm transition-all duration-200",
          !selectedPayment || !placeOrderEnabled || isProcessing
            ? "cursor-not-allowed bg-muted text-muted-foreground"
            : "bg-primary text-primary-foreground hover:bg-primary/90 hover:shadow-lg"
        )}
        aria-disabled={!placeOrderEnabled || !selectedPayment || isProcessing}
      >
        {isProcessing ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            {servicesOnly ? "Booking your appointment…" : "Placing your order…"}
          </span>
        ) : (
          <span className="flex items-center justify-center gap-2">
            {servicesOnly ? "Confirm booking" : "Place order"} • {formatNPR(costs.total)}
          </span>
        )}
      </button>

      {error && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3" role="alert">
          <div className="flex items-start gap-2">
            <svg className="mt-0.5 h-5 w-5 shrink-0 text-sale" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="flex-1">
              <p className="text-sm text-red-700">{error}</p>
              {onClearError && (
                <button
                  type="button"
                  onClick={onClearError}
                  className="mt-1 min-h-9 text-xs text-red-600 underline transition-colors hover:text-red-800"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {isProcessing && (
        <p className="mt-2 text-center text-xs text-muted-foreground" role="status" aria-live="polite">
          This can take a few seconds. Please don&apos;t close or refresh the page.
        </p>
      )}

      {!isProcessing && (
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>Secure payment and encrypted checkout</span>
        </div>
      )}
    </aside>
  );
}
