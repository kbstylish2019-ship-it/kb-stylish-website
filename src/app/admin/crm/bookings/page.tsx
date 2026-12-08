import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import BookingActions from '@/components/admin/crm/BookingActions';
import { CrmNotice, StatusBadge, crm } from '@/components/admin/crm/ui';
import { crmRpc } from '@/lib/crm/server';
import {
  BOOKING_STATUSES,
  BOOKING_STATUS_LABEL,
  addDaysYmd,
  formatKtmTime,
  formatNpr,
  formatYmdLong,
  groupBookingsByDay,
  isBookingStatus,
  isYmd,
  ktmRange,
  mapBookingFilters,
  mapBookingList,
  todayKathmandu,
  weekStartYmd,
  type BookingRow,
} from '@/lib/crm/mapping';

export const metadata = { title: 'Bookings | CRM | KB Stylish Admin' };
export const dynamic = 'force-dynamic';

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VIEWS = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'list', label: 'Next 30 days' },
] as const;
type View = (typeof VIEWS)[number]['id'];

export default async function BookingsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayKathmandu();
  const view: View = (VIEWS.find((v) => v.id === one(sp.view))?.id ?? 'day') as View;
  const date = isYmd(one(sp.date)) ? one(sp.date) : today;
  const status = isBookingStatus(one(sp.status)) ? one(sp.status) : '';
  const branch = UUID.test(one(sp.branch)) ? one(sp.branch) : '';
  const stylist = UUID.test(one(sp.stylist)) ? one(sp.stylist) : '';
  const q = one(sp.q).trim().slice(0, 80);

  const start = view === 'week' ? weekStartYmd(date) : date;
  const days = view === 'day' ? 1 : view === 'week' ? 7 : 30;
  const { from, to } = ktmRange(start, days);

  const [res, filtersRes] = await Promise.all([
    crmRpc('crm_list_bookings_v1', { p_from: from, p_to: to, p_status: status || null, p_branch: branch || null, p_stylist: stylist || null, p_search: q || null, p_limit: 500 }),
    crmRpc('crm_booking_filters_v1'),
  ]);
  if (res.status !== 'ok') return <CrmNotice outcome={res} what="Bookings" />;
  const list = mapBookingList(res.data);
  if (!list) return <CrmNotice outcome={{ status: 'bad_shape' }} what="Bookings" />;
  const filters = filtersRes.status === 'ok' ? mapBookingFilters(filtersRes.data) : null;

  const base = { view, date, status, branch, stylist, q };
  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...over })) if (v) p.set(k, v);
    return `/admin/crm/bookings?${p.toString()}`;
  };
  const step = view === 'day' ? 1 : view === 'week' ? 7 : 30;
  const grouped = groupBookingsByDay(list.rows);
  const heading = view === 'day' ? formatYmdLong(date) : `${formatYmdLong(start)} – ${formatYmdLong(addDaysYmd(start, days - 1))}`;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#111827]">Bookings</h2>
          <p className={crm.muted}>
            {heading} · {list.total} {list.total === 1 ? 'booking' : 'bookings'}
          </p>
        </div>
        <div className="flex gap-1 rounded-[10px] bg-white p-1 ring-1 ring-gray-200" role="tablist" aria-label="View">
          {VIEWS.map((v) => (
            <Link
              key={v.id}
              href={link({ view: v.id })}
              role="tab"
              aria-selected={view === v.id}
              className={`inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium ${view === v.id ? 'bg-[var(--kb-brand)] text-white' : 'text-[#111827] hover:bg-gray-50'}`}
            >
              {v.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link href={link({ date: addDaysYmd(start, -step) })} className={crm.btnGhost} aria-label="Previous">
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Link>
        <Link href={link({ date: today })} className={crm.btnGhost}>
          Today
        </Link>
        <Link href={link({ date: addDaysYmd(start, step) })} className={crm.btnGhost} aria-label="Next">
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      <form method="get" action="/admin/crm/bookings" className={`${crm.card} grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5`} role="search">
        <input type="hidden" name="view" value={view} />
        <input type="hidden" name="date" value={date} />
        <label className="sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Search by customer name or phone</span>
          <input name="q" defaultValue={q} placeholder="Customer name or phone" className={crm.input} />
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select name="status" defaultValue={status} className={crm.input}>
            <option value="">All statuses</option>
            {BOOKING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {BOOKING_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Branch</span>
          <select name="branch" defaultValue={branch} className={crm.input}>
            <option value="">All branches</option>
            {filters?.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name.replace('KB Stylish_', '')}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Stylist</span>
          <select name="stylist" defaultValue={stylist} className={crm.input}>
            <option value="">All stylists</option>
            {filters?.stylists.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="submit" className={`${crm.btnPrimary} flex-1`}>
            Filter
          </button>
          {(status || branch || stylist || q) && (
            <Link href={link({ status: '', branch: '', stylist: '', q: '' })} className={crm.btnGhost}>
              Clear
            </Link>
          )}
        </div>
      </form>

      {list.rows.length === 0 ? (
        <div className={crm.card} data-testid="bookings-empty">
          <p className="text-sm text-[#111827]">No bookings {view === 'day' ? 'on this day' : 'in this period'}{status || branch || stylist || q ? ' for these filters' : ''}.</p>
          <p className={`${crm.muted} mt-1`}>Use the arrows to look at another {view === 'day' ? 'day' : view === 'week' ? 'week' : 'period'}.</p>
        </div>
      ) : view === 'week' ? (
        <WeekGrid start={start} grouped={grouped} today={today} />
      ) : (
        <div className="space-y-4">
          {grouped.map((g) => (
            <section key={g.day} aria-label={formatYmdLong(g.day)}>
              {(view !== 'day' || grouped.length > 1) && (
                <h3 className="mb-1.5 text-sm font-semibold text-[var(--kb-brand)]">
                  {formatYmdLong(g.day)}
                  {g.day === today ? ' · Today' : ''}
                </h3>
              )}
              <ul className="space-y-2">
                {g.rows.map((b) => (
                  <BookingItem key={b.id} b={b} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {list.total > list.rows.length && (
        <p className="text-xs text-[#6B7280]">
          Showing the first {list.rows.length} of {list.total}. Narrow the dates or filters to see the rest.
        </p>
      )}
    </>
  );
}

function BookingItem({ b, compact = false }: { b: BookingRow; compact?: boolean }) {
  return (
    <li className={`${crm.card} ${compact ? '!p-2.5' : ''}`} data-testid="booking-item">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold tabular-nums text-[var(--kb-brand)]">
            {formatKtmTime(b.startTime)}
            {!compact && b.endTime ? <span className="font-normal text-[#6B7280]"> – {formatKtmTime(b.endTime)}</span> : null}
          </p>
          {b.customerUserId ? (
            <Link href={`/admin/crm/customers/${b.customerUserId}`} className="block truncate text-sm font-medium text-[#111827] hover:underline">
              {b.customerName}
            </Link>
          ) : (
            <p className="truncate text-sm font-medium text-[#111827]">{b.customerName}</p>
          )}
        </div>
        <StatusBadge status={b.status} />
      </div>
      <p className="mt-1 text-xs text-[#6B7280]">
        {[b.serviceName, b.stylistName && `with ${b.stylistName}`, b.branchName && b.branchName.replace('KB Stylish_', '')].filter(Boolean).join(' · ')}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0">
        {b.customerPhone && (
          <a href={`tel:${b.customerPhone}`} className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--kb-brand-blue)]">
            {b.customerPhone}
          </a>
        )}
        <span className="text-sm font-semibold tabular-nums text-[#111827]">{formatNpr(b.priceCents)}</span>
        {!b.paid && b.status !== 'cancelled' && <span className="text-xs text-amber-700">not paid online</span>}
      </div>
      {b.customerNotes && <p className="text-xs italic text-[#6B7280]">&ldquo;{b.customerNotes}&rdquo;</p>}
      {b.status === 'cancelled' && b.cancellationReason && <p className="text-xs text-[#6B7280]">Cancelled: {b.cancellationReason}</p>}
      <div className="mt-2">
        <BookingActions bookingId={b.id} status={b.status} startTime={b.startTime} customerName={b.customerName} />
      </div>
    </li>
  );
}

/** Seven columns on a wide screen; the same days stacked one under another on a phone. */
function WeekGrid({ start, grouped, today }: { start: string; grouped: Array<{ day: string; rows: BookingRow[] }>; today: string }) {
  const byDay = new Map(grouped.map((g) => [g.day, g.rows]));
  const days = Array.from({ length: 7 }, (_, i) => addDaysYmd(start, i));
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-7" data-testid="week-grid">
      {days.map((d) => {
        const rows = byDay.get(d) ?? [];
        return (
          <section key={d} aria-label={formatYmdLong(d)} className="min-w-0">
            <h3 className={`mb-1.5 text-sm font-semibold ${d === today ? 'text-[#E53935]' : 'text-[var(--kb-brand)]'}`}>
              {formatYmdLong(d)}
              {d === today ? ' · Today' : ''}
            </h3>
            {rows.length === 0 ? (
              <p className="rounded-[10px] border border-dashed border-gray-300 px-2 py-3 text-center text-xs text-[#6B7280]">Free</p>
            ) : (
              <ul className="space-y-2">
                {rows.map((b) => (
                  <BookingItem key={b.id} b={b} compact />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
