import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { BarChart3, Package, ShoppingBag, Wallet } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatCard from '@/components/vendor/StatCard';
import VendorSidebar from '@/components/vendor/VendorSidebar';
import { fetchVendorDashboardStats } from '@/lib/apiClient';
import { aggregateVendorSales, type OrderItemRow } from '@/lib/crm/vendorAnalytics';
import { formatNpr } from '@/lib/crm/mapping';

export const metadata = { title: 'Analytics | KB Stylish Vendor' };
export const revalidate = 0;

const DAYS = 30;
const ITEM_LIMIT = 5000;

/**
 * /vendor/analytics — added 2 Dec 2026 (QA S-03: the sidebar link was a 404 on every vendor page).
 * Everything here comes from data the dashboard already uses: the vendor-dashboard function (today / last 30 days)
 * plus the vendor's own order_items for the per-product and per-day breakdown.
 */
export default async function VendorAnalyticsPage() {
  const cookieStore = await cookies();
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component limitation
        }
      },
    },
  });

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) redirect('/auth/login?redirect=/vendor/analytics');

  const { data: isVendor, error: roleError } = await supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'vendor' });
  if (roleError || !isVendor) redirect('/?error=unauthorized');

  const { data: { session } } = await supabase.auth.getSession();
  const since = new Date(Date.now() - DAYS * 86400000).toISOString();
  const [stats, itemsRes] = await Promise.all([
    session ? fetchVendorDashboardStats(session.access_token) : Promise.resolve(null),
    supabase
      .from('order_items')
      .select('order_id, product_id, product_name, quantity, total_price_cents, fulfillment_status, created_at')
      .eq('vendor_id', user.id)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(ITEM_LIMIT),
  ]);

  if (itemsRes.error || !stats) {
    // Say so — a failed lookup must not look like "you have no sales".
    return (
      <DashboardLayout title="Analytics" sidebar={<VendorSidebar userId={user.id} />}>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
          <h2 className="text-lg font-semibold text-red-700">We couldn&apos;t load your analytics</h2>
          <p className="mt-1 text-sm text-red-600">This is a problem on our side, not an empty report. Please refresh the page or try again in a minute.</p>
        </div>
      </DashboardLayout>
    );
  }

  const sales = aggregateVendorSales((itemsRes.data ?? []) as OrderItemRow[], DAYS);
  const maxDay = Math.max(1, ...sales.daily.map((d) => d.revenueCents));
  const truncated = (itemsRes.data?.length ?? 0) >= ITEM_LIMIT;

  return (
    <DashboardLayout title="Analytics" sidebar={<VendorSidebar userId={user.id} />}>
      <p className="mb-4 text-sm text-gray-600">How your shop did in the last {DAYS} days. Cancelled and returned items are not counted as sales.</p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="Today's orders" value={stats.today.orders} subtitle={formatNpr(stats.today.gmv_cents)} icon={<ShoppingBag className="h-5 w-5 text-[var(--kb-brand)]" />} />
        <StatCard title={`Sales, ${DAYS} days`} value={formatNpr(stats.last_30_days.gmv_cents)} subtitle={`${stats.last_30_days.orders} orders`} icon={<Wallet className="h-5 w-5 text-[var(--kb-brand)]" />} />
        <StatCard title="Average order" value={formatNpr(sales.averageOrderCents)} subtitle={`${sales.unitsSold} items sold`} icon={<BarChart3 className="h-5 w-5 text-[var(--kb-brand)]" />} />
        <StatCard title="Refunds & cancellations" value={formatNpr(stats.last_30_days.refunds_cents)} subtitle={`${sales.lostItems} items`} icon={<Package className="h-5 w-5 text-[var(--kb-brand)]" />} />
      </div>

      <section className="mt-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm" aria-labelledby="daily-h">
        <h2 id="daily-h" className="text-base font-semibold text-gray-900">Sales per day</h2>
        {sales.ordersCount === 0 ? (
          <p className="mt-2 text-sm text-gray-600">
            No sales in the last {DAYS} days yet. When an order comes in, it will appear here.{' '}
            <Link href="/vendor/products" className="font-medium text-[var(--kb-brand-blue)] hover:underline">
              Check your products are active →
            </Link>
          </p>
        ) : (
          <div className="mt-3 flex h-36 items-end gap-0.5 sm:gap-1" role="img" aria-label={`Daily sales for the last ${DAYS} days`}>
            {sales.daily.map((d) => (
              <div key={d.day} className="group relative flex h-full flex-1 items-end" title={`${d.day}: ${formatNpr(d.revenueCents)} (${d.orders} orders)`}>
                <div className="w-full rounded-t bg-[var(--kb-brand-blue)]" style={{ height: `${d.revenueCents === 0 ? 2 : Math.max(4, (d.revenueCents / maxDay) * 100)}%`, opacity: d.revenueCents === 0 ? 0.25 : 1 }} />
              </div>
            ))}
          </div>
        )}
        {sales.ordersCount > 0 && (
          <div className="mt-1 flex justify-between text-[11px] text-gray-500">
            <span>{sales.daily[0]?.day}</span>
            <span>{sales.daily[sales.daily.length - 1]?.day}</span>
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm" aria-labelledby="top-h">
          <h2 id="top-h" className="text-base font-semibold text-gray-900">Best sellers</h2>
          {sales.topProducts.length === 0 ? (
            <p className="mt-2 text-sm text-gray-600">Nothing sold yet in this period.</p>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100">
              {sales.topProducts.map((p) => (
                <li key={p.productId} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">{p.name}</p>
                    <p className="text-xs text-gray-500">{p.units} sold · {p.sharePct}% of sales</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{formatNpr(p.revenueCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm" aria-labelledby="st-h">
          <h2 id="st-h" className="text-base font-semibold text-gray-900">Where your orders are</h2>
          {sales.byStatus.length === 0 ? (
            <p className="mt-2 text-sm text-gray-600">No orders in this period.</p>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100">
              {sales.byStatus.map((s) => (
                <li key={s.status} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-gray-700">{STATUS_LABEL[s.status] ?? s.status}</span>
                  <span className="font-semibold tabular-nums">{s.count}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/vendor/orders" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--kb-brand-blue)] hover:underline">
            Go to orders →
          </Link>
        </section>
      </div>

      {truncated && <p className="mt-4 text-xs text-gray-500">Showing the most recent {ITEM_LIMIT} items; older ones in this period are left out of the breakdown above.</p>}
    </DashboardLayout>
  );
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Waiting for you',
  processing: 'Being prepared',
  shipped: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
  refunded: 'Refunded',
};
