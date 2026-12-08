import Link from 'next/link';
import { CalendarDays, UserPlus, ShoppingBag, Wallet, Repeat, BellRing } from 'lucide-react';
import AdminStatCard from '@/components/admin/AdminStatCard';
import { CrmNotice, StatusBadge, crm } from '@/components/admin/crm/ui';
import { crmRpc } from '@/lib/crm/server';
import { formatKtmTime, formatNpr, mapOverview, todayKathmandu, formatYmdLong } from '@/lib/crm/mapping';

export const metadata = { title: 'CRM Overview | KB Stylish Admin' };
export const dynamic = 'force-dynamic';

const iconCls = 'h-5 w-5 text-[var(--kb-brand)]';

export default async function CrmOverviewPage() {
  const res = await crmRpc('crm_overview_v1');
  if (res.status !== 'ok') return <CrmNotice outcome={res} what="The overview" />;
  const o = mapOverview(res.data);
  if (!o) return <CrmNotice outcome={{ status: 'bad_shape' }} what="The overview" />;

  const today = todayKathmandu();
  const open = o.today.total - o.today.cancelled;

  return (
    <>
      <div>
        <h2 className="text-lg font-semibold text-[#111827]">Today — {formatYmdLong(today)}</h2>
        <p className={crm.muted}>The numbers that matter day to day. All dates are Nepal time.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3" data-testid="crm-overview-stats">
        <AdminStatCard
          title="Today's bookings"
          value={open}
          subtitle={`${o.today.pending} new · ${o.today.confirmed} confirmed · ${o.today.completed} done`}
          icon={<CalendarDays className={iconCls} />}
        />
        <AdminStatCard title="New customers" value={o.newCustomers7d} subtitle="in the last 7 days" icon={<UserPlus className={iconCls} />} />
        <AdminStatCard
          title="Orders waiting"
          value={o.ordersPending}
          subtitle={o.ordersInProgress > 0 ? `${o.ordersInProgress} more being prepared` : 'not yet confirmed'}
          icon={<ShoppingBag className={iconCls} />}
        />
        <AdminStatCard
          title="Revenue this month"
          value={formatNpr(o.revenueMonthCents)}
          subtitle={`Salon ${formatNpr(o.revenueMonthBookingsCents)} · Shop ${formatNpr(o.revenueMonthOrdersCents)}`}
          icon={<Wallet className={iconCls} />}
        />
        <AdminStatCard
          title="Repeat customers"
          value={o.repeatRatePct === null ? '—' : `${o.repeatRatePct}%`}
          subtitle={o.activeCustomers === 0 ? 'no bookings or orders yet' : `${o.repeatCustomers} of ${o.activeCustomers} came back`}
          icon={<Repeat className={iconCls} />}
        />
        <AdminStatCard
          title="Follow-ups due"
          value={o.followupsDue}
          subtitle={o.followupsDue > 0 ? 'customers to call back' : 'nobody to call back'}
          icon={<BellRing className={iconCls} />}
        />
      </div>

      <section className={crm.card} aria-labelledby="today-list">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="today-list" className={crm.h2}>
            Today&apos;s appointments
          </h2>
          <Link href="/admin/crm/bookings" className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--kb-brand-blue)] hover:underline">
            Open bookings →
          </Link>
        </div>
        {o.todayBookings.length === 0 ? (
          <p className={`${crm.muted} mt-2`}>
            No appointments today.{o.upcoming7d > 0 ? ` ${o.upcoming7d} more in the next 7 days.` : ''}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100">
            {o.todayBookings.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <span className="w-14 shrink-0 text-sm font-semibold tabular-nums text-[var(--kb-brand)]">{formatKtmTime(b.startTime)}</span>
                <div className="min-w-0 flex-1">
                  {b.customerUserId ? (
                    <Link href={`/admin/crm/customers/${b.customerUserId}`} className="text-sm font-medium text-[#111827] hover:underline">
                      {b.customerName}
                    </Link>
                  ) : (
                    <span className="text-sm font-medium text-[#111827]">{b.customerName}</span>
                  )}
                  <p className="truncate text-xs text-[#6B7280]">
                    {[b.serviceName, b.stylistName && `with ${b.stylistName}`].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <StatusBadge status={b.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-[#6B7280]">
        Revenue counts completed salon bookings plus confirmed, shipped or delivered shop orders. Cancelled, refunded
        and not-yet-confirmed orders are left out.
      </p>
    </>
  );
}
