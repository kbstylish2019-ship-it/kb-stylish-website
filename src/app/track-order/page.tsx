'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, Check, ChevronRight, Loader2, MessageCircle, PackageSearch, Phone, XCircle } from 'lucide-react';
import { formatKtmDate, formatKtmDateTime, formatNpr } from '@/lib/crm/mapping';
import { ORDER_STATUS_LABEL } from '@/lib/crm/profile';
import {
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_TEL,
  SUPPORT_WHATSAPP,
  buildTimeline,
  isCanceled,
  nextStepText,
  normalizeOrderNumber,
  orderIsLate,
} from '@/lib/orders/trackOrder';

/**
 * Track an order (item 6, 2 Dec 2026): ONE input. It accepts the number with or without "ORD-", in any case, with
 * spaces or dashes (normalizeOrderNumber). A signed-in customer also sees their recent orders as tap targets and does
 * not need to type anything. Orders belong to accounts (checkout needs one), so a signed-out visitor is asked to sign
 * in instead of being shown a search that can never find anything (see api/orders/track/route.ts for the full why).
 */

interface TrackedOrder {
  order_number: string;
  status: string;
  created_at: string | null;
  confirmed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  canceled_at: string | null;
  tracking_number: string | null;
  total_cents: number;
  payment_method: string | null;
  shipping_name: string | null;
  shipping_address_line1: string | null;
  shipping_city: string | null;
  items: Array<{ product_name: string; quantity: number; total_price_cents: number; fulfillment_status: string }>;
  items_failed?: boolean;
}
interface RecentOrder {
  order_number: string;
  status: string;
  created_at: string | null;
  total_cents: number;
}

function HelpBlock({ order }: { order?: string }) {
  const waText = order ? `?text=${encodeURIComponent(`Hi, I need help with my order ${order}.`)}` : '';
  return (
    <div className="mt-6 rounded-xl border border-border bg-muted/50 p-4" data-testid="track-help">
      <p className="text-sm font-semibold text-foreground">Need help with an order?</p>
      <p className="mt-0.5 text-sm text-muted-foreground">Call or WhatsApp us, every day. Have your order number ready.</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <a
          href={`tel:${SUPPORT_PHONE_TEL}`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-border bg-white px-4 text-sm font-semibold text-foreground hover:bg-muted"
        >
          <Phone className="h-4 w-4" /> Call {SUPPORT_PHONE_DISPLAY}
        </a>
        <a
          href={`${SUPPORT_WHATSAPP}${waText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-[#25D366] px-4 text-sm font-semibold text-white hover:bg-[#128C7E]"
        >
          <MessageCircle className="h-4 w-4" /> WhatsApp us
        </a>
        <Link href="/support" className="inline-flex min-h-11 items-center justify-center rounded-[10px] px-4 text-sm font-semibold text-brand-blue hover:underline">
          Send a message
        </Link>
      </div>
    </div>
  );
}

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const orderNumberParam = searchParams.get('order_number');
  const [input, setInput] = useState(orderNumberParam || '');
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [recent, setRecent] = useState<RecentOrder[]>([]);
  // 'unknown' until the first request says whether they are signed in.
  const [auth, setAuth] = useState<'unknown' | 'in' | 'out'>('unknown');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const lookup = useCallback(async (raw: string) => {
    const normalized = normalizeOrderNumber(raw);
    if (!normalized) {
      setOrder(null);
      setError('That does not look like an order number. It has 13 digits, like ORD-20261203-01234, and is in your order confirmation.');
      return;
    }
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const res = await fetch(`/api/orders/track?order_number=${encodeURIComponent(normalized)}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setAuth('out');
        return;
      }
      setAuth('in');
      if (data.success && data.order) {
        setOrder(data.order as TrackedOrder);
        setInput(normalized);
        requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      } else {
        setError(data.error || 'We could not find that order. Please check the number.');
      }
    } catch {
      setError('We could not reach KB Stylish. Check your internet and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  // First load: who is this, and what are their recent orders? (401 = signed out.)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/orders/track', { cache: 'no-store' });
        if (cancelled) return;
        if (res.status === 401) return setAuth('out');
        const data = await res.json().catch(() => ({}));
        setAuth('in');
        if (data.success && Array.isArray(data.recent)) setRecent(data.recent as RecentOrder[]);
      } catch {
        // Offline: leave 'unknown'; the form still works once they are back online.
        if (!cancelled) setAuth('in');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (orderNumberParam) void lookup(orderNumberParam);
  }, [orderNumberParam, lookup]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    void lookup(input);
  };

  const timeline = order ? buildTimeline(order) : [];
  const canceled = order ? isCanceled(order.status) : false;
  const loginHref = `/auth/login?redirect=${encodeURIComponent(
    orderNumberParam ? `/track-order?order_number=${orderNumberParam}` : '/track-order'
  )}`;

  return (
    <div className="mx-auto max-w-2xl px-3 py-6 sm:px-6 md:py-10">
      <div className="mb-6 text-center">
        <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
          <PackageSearch className="h-7 w-7" />
        </span>
        <h1 className="mb-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Track your order</h1>
        <p className="text-muted-foreground">See where your order is and what happens next.</p>
      </div>

      <div className="rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-6">
        {auth === 'out' ? (
          <div className="text-center" data-testid="track-signin">
            <p className="text-base font-semibold text-foreground">Sign in to see your orders</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Your orders are saved to the account you ordered with. Sign in and they appear here, no order number needed.
            </p>
            <Link
              href={loginHref}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-[10px] bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90 sm:w-auto"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <>
            <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row" noValidate>
              <div className="flex-1">
                <label htmlFor="order-number" className="mb-1 block text-sm font-medium text-foreground">
                  Order number
                </label>
                <input
                  id="order-number"
                  type="text"
                  inputMode="text"
                  placeholder="ORD-20261203-01234"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="min-h-12 w-full rounded-[10px] border border-input bg-white px-4 text-base text-foreground placeholder:text-muted-foreground/70 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex min-h-12 items-center justify-center rounded-[10px] bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 sm:mt-6 sm:min-w-[140px]"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Searching" /> : 'Track order'}
              </button>
            </form>
            <p className="mt-2 text-xs text-muted-foreground">Type it any way you like, with or without “ORD-”. It is in your order confirmation.</p>

            {recent.length > 0 && (
              <div className="mt-5" data-testid="track-recent">
                <p className="mb-2 text-sm font-semibold text-foreground">Your recent orders</p>
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {recent.map((r) => (
                    <li key={r.order_number}>
                      <button
                        type="button"
                        onClick={() => {
                          setInput(r.order_number);
                          void lookup(r.order_number);
                        }}
                        className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted/60"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-primary">{r.order_number}</span>
                          <span className="block text-xs text-muted-foreground">
                            {formatKtmDate(r.created_at)} · {formatNpr(r.total_cents)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-foreground">
                          {ORDER_STATUS_LABEL[r.status] ?? r.status}
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {order && (
          <div ref={resultRef} className="mt-6 scroll-mt-24 space-y-5" data-testid="track-result">
            <div className="rounded-xl border border-border bg-muted/50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Order</p>
                  <p className="font-semibold text-foreground">{order.order_number}</p>
                  <p className="text-xs text-muted-foreground">Placed {formatKtmDateTime(order.created_at)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Status</p>
                  <p className={`text-lg font-bold ${canceled ? 'text-red-700' : 'text-primary'}`}>{ORDER_STATUS_LABEL[order.status] ?? order.status}</p>
                </div>
              </div>
            </div>

            {canceled ? (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <span>
                  {nextStepText(order)}
                  {order.canceled_at ? ` (${formatKtmDate(order.canceled_at)})` : ''}
                </span>
              </div>
            ) : (
              <>
                <ol className="relative space-y-5 pl-1" aria-label="Order progress">
                  <span aria-hidden="true" className="absolute bottom-4 left-[17px] top-4 w-0.5 bg-border" />
                  {timeline.map((step) => (
                    <li key={step.key} className="relative flex items-start gap-4" aria-current={step.state === 'current' ? 'step' : undefined}>
                      <span
                        className={`z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          step.state === 'done'
                            ? 'bg-emerald-600 text-white shadow'
                            : step.state === 'current'
                              ? 'border-2 border-primary bg-white'
                              : 'border border-border bg-white'
                        }`}
                      >
                        {step.state === 'done' ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <span className={`h-2 w-2 rounded-full ${step.state === 'current' ? 'bg-primary' : 'bg-muted-foreground/40'}`} />
                        )}
                      </span>
                      <div className="pt-1">
                        <p className={`font-semibold ${step.state === 'upcoming' ? 'text-muted-foreground' : 'text-foreground'}`}>{step.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {step.state === 'done' && step.date ? formatKtmDateTime(step.date) : step.state === 'current' ? 'In progress · ' + step.hint : step.hint}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="rounded-xl border border-brand-blue/30 bg-secondary p-4" data-testid="track-next">
                  <p className="text-sm font-semibold text-primary">What happens next</p>
                  <p className="mt-1 text-sm text-foreground">{nextStepText(order)}</p>
                  {orderIsLate(order) && (
                    <p className="mt-2 text-sm font-medium text-amber-800">This is taking longer than usual. Please call or WhatsApp us and we will chase it.</p>
                  )}
                </div>
              </>
            )}

            {order.tracking_number && (
              <div className="rounded-xl border border-border p-4">
                <p className="text-sm font-semibold text-foreground">Courier tracking number</p>
                <p className="font-mono text-foreground">{order.tracking_number}</p>
              </div>
            )}

            <div className="rounded-xl border border-border p-4">
              <p className="text-sm font-semibold text-foreground">What you ordered</p>
              {order.items_failed ? (
                <p className="mt-1 text-sm text-muted-foreground">We could not load the item list just now. Your order status above is correct.</p>
              ) : order.items.length === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  No products on this order. Booked a stylist?{' '}
                  <Link href="/bookings" className="font-semibold text-brand-blue hover:underline">
                    See my bookings
                  </Link>
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-border text-sm">
                  {order.items.map((it, i) => (
                    <li key={i} className="flex items-start justify-between gap-3 py-2">
                      <span className="min-w-0 text-foreground">
                        {it.product_name} <span className="text-muted-foreground">× {it.quantity}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-foreground">{formatNpr(it.total_price_cents)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
                <span>Total{(order.payment_method || '').toLowerCase() === 'cod' ? ' (pay on delivery)' : ''}</span>
                <span className="tabular-nums">{formatNpr(order.total_cents)}</span>
              </div>
              {order.shipping_address_line1 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Delivering to {order.shipping_name ? `${order.shipping_name}, ` : ''}
                  {order.shipping_address_line1}
                  {order.shipping_city ? `, ${order.shipping_city}` : ''}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <HelpBlock order={order?.order_number} />
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <main className="min-h-[60vh] bg-background">
      <Suspense
        fallback={
          <div className="flex min-h-[40vh] items-center justify-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary" aria-label="Loading" />
          </div>
        }
      >
        <TrackOrderContent />
      </Suspense>
    </main>
  );
}
