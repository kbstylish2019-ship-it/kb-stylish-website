'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, Check, Loader2, PackageSearch } from 'lucide-react';

/**
 * Track an order by its ORD-... number (guest-friendly, no login).
 *
 * QA W-17 (2026-11-30): this page used a different dark theme from the rest of the site, hardcoded "Copyright (c) 2025"
 * and rendered a SECOND footer under the real one. It now uses the site tokens, and has no footer of its own - the
 * root layout's Footer (with the current year) is the only one.
 */
function TrackOrderContent() {
  const searchParams = useSearchParams();
  const orderNumberParam = searchParams.get('order_number');
  const [orderNumber, setOrderNumber] = useState(orderNumberParam || '');
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!orderNumber.trim()) return;

    setLoading(true);
    setError(null);
    setStatus(null);

    try {
      const response = await fetch(`/api/orders/track?order_number=${encodeURIComponent(orderNumber.trim())}`);
      const data = await response.json();

      if (data.success) {
        setStatus(data.order);
      } else {
        setError(data.error || 'Order not found. Please check the order number.');
      }
    } catch (err) {
      setError('Failed to track order. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orderNumberParam) {
      handleTrack();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderNumberParam]);

  const steps = status
    ? [
        { label: 'Order placed', date: status.created_at, completed: true },
        { label: 'Confirmed', date: status.confirmed_at, completed: !!status.confirmed_at },
        { label: 'Shipped', date: status.shipped_at, completed: !!status.shipped_at },
        { label: 'Delivered', date: status.delivered_at, completed: !!status.delivered_at },
      ]
    : [];

  return (
    <div className="mx-auto max-w-2xl px-3 py-6 sm:px-6 md:py-10">
      <div className="mb-6 text-center">
        <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary">
          <PackageSearch className="h-7 w-7" />
        </span>
        <h1 className="mb-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Track your order</h1>
        <p className="text-muted-foreground">Enter your order number to check its current status.</p>
      </div>

      <div className="rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-6">
        <form onSubmit={handleTrack} className="mb-2 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="order-number" className="sr-only">
            Order number
          </label>
          <input
            id="order-number"
            type="text"
            placeholder="e.g. ORD-20251018-12345"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            autoComplete="off"
            className="min-h-12 w-full flex-1 rounded-[10px] border border-input bg-white px-4 text-base text-foreground placeholder:text-muted-foreground/70 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25"
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="flex min-h-12 min-w-[140px] items-center justify-center rounded-[10px] bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Searching" /> : 'Track order'}
          </button>
        </form>

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        {status && (
          <div className="mt-6 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/50 p-4">
              <div>
                <p className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">Current status</p>
                <p className="text-lg font-bold capitalize text-primary">{status.status}</p>
              </div>
              <div className="text-right">
                <p className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">Order date</p>
                <p className="font-medium text-foreground">{new Date(status.created_at).toLocaleDateString()}</p>
              </div>
            </div>

            <ol className="relative space-y-6 pl-1">
              <span aria-hidden="true" className="absolute bottom-4 left-[17px] top-4 w-0.5 bg-border" />
              {steps.map((step) => (
                <li key={step.label} className="relative flex items-start gap-4">
                  <span
                    className={`z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      step.completed ? 'bg-emerald-500 text-white shadow' : 'border border-border bg-white'
                    }`}
                  >
                    {step.completed ? <Check className="h-4 w-4" /> : <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />}
                  </span>
                  <div className="pt-1">
                    <p className={`font-semibold ${step.completed ? 'text-foreground' : 'text-muted-foreground'}`}>{step.label}</p>
                    <p className="text-xs text-muted-foreground">{step.date ? new Date(step.date).toLocaleString() : 'Pending'}</p>
                  </div>
                </li>
              ))}
            </ol>

            {status.tracking_number && (
              <div className="rounded-xl border border-brand-blue/30 bg-secondary p-4">
                <p className="mb-1 text-sm font-semibold text-primary">Tracking information</p>
                <p className="font-mono text-foreground">{status.tracking_number}</p>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Can&apos;t find your order number? Call us on{' '}
        <a href="tel:+9779801227448" className="font-medium text-brand-blue hover:underline">
          9801227448
        </a>
        .
      </p>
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
