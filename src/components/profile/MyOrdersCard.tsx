import React from 'react';
import Link from 'next/link';
import { formatNpr, formatKtmDate } from '@/lib/crm/mapping';
import { ORDER_STATUS_LABEL, type ProfileOrder } from '@/lib/crm/profile';

/** "My orders" (QA S-06). Each row opens the existing order tracking view for that order number. */
export default function MyOrdersCard({ orders, failed }: { orders: ProfileOrder[]; failed: boolean }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="orders-h" data-testid="my-orders">
      <div className="flex items-center justify-between gap-2">
        <h2 id="orders-h" className="text-lg font-semibold text-[#111827]">
          My orders
        </h2>
        <Link href="/bookings" className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--kb-brand-blue)] hover:underline">
          My bookings →
        </Link>
      </div>

      {failed ? (
        <p className="mt-2 text-sm text-[#E53935]" role="alert">
          We couldn&apos;t load your orders right now. Please refresh the page. (This is not an empty list.)
        </p>
      ) : orders.length === 0 ? (
        <p className="mt-2 text-sm text-[#6B7280]">
          You haven&apos;t ordered anything yet.{' '}
          <Link href="/shop" className="font-semibold text-[var(--kb-brand-blue)] hover:underline">
            Start shopping
          </Link>
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-100">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                href={`/track-order?order_number=${encodeURIComponent(o.orderNumber)}`}
                className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 hover:bg-gray-50"
              >
                <span>
                  <span className="block text-sm font-semibold text-[var(--kb-brand)]">Order #{o.orderNumber}</span>
                  <span className="block text-xs text-[#6B7280]">{formatKtmDate(o.createdAt)}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-sm font-semibold tabular-nums text-[#111827]">{formatNpr(o.totalCents)}</span>
                  <span className="rounded-full bg-[#F5F6F8] px-2.5 py-0.5 text-xs font-medium text-[#111827] ring-1 ring-gray-200">
                    {ORDER_STATUS_LABEL[o.status] ?? o.status}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
