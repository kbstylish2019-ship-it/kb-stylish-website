import Link from 'next/link';
import { ArrowDown, ArrowUp, Download, Search } from 'lucide-react';
import { CrmNotice, PointsChip, TagChip, crm } from '@/components/admin/crm/ui';
import { crmRpc } from '@/lib/crm/server';
import {
  formatKtmDate,
  formatNpr,
  isCustomerSort,
  mapCustomerList,
  type CustomerRow,
  type CustomerSort,
} from '@/lib/crm/mapping';

export const metadata = { title: 'Customers | CRM | KB Stylish Admin' };
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 25;

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

const COLUMNS: Array<{ key: CustomerSort | null; label: string; right?: boolean }> = [
  { key: 'name', label: 'Customer' },
  { key: null, label: 'Phone' },
  { key: 'joined', label: 'Joined' },
  { key: 'orders', label: 'Orders', right: true },
  { key: 'bookings', label: 'Bookings', right: true },
  { key: 'spent', label: 'Total spent', right: true },
  { key: 'last_visit', label: 'Last visit' },
  { key: 'points', label: 'Stamps', right: true },
  { key: null, label: 'Tags' },
];

function href(base: Record<string, string>, over: Record<string, string | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...over })) if (v) p.set(k, v);
  const s = p.toString();
  return `/admin/crm/customers${s ? `?${s}` : ''}`;
}

export default async function CustomersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const tag = one(sp.tag).trim().toLowerCase().slice(0, 30);
  const sort: CustomerSort = isCustomerSort(one(sp.sort)) ? (one(sp.sort) as CustomerSort) : 'joined';
  const dir = one(sp.dir) === 'asc' ? 'asc' : 'desc';
  const page = Math.max(1, Math.min(10000, parseInt(one(sp.page), 10) || 1));

  const [res, tagsRes] = await Promise.all([
    crmRpc('crm_list_customers_v1', { p_search: q || null, p_tag: tag || null, p_sort: sort, p_dir: dir, p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE }),
    crmRpc<Array<{ tag: string; count: number }>>('crm_list_tags_v1'),
  ]);
  if (res.status !== 'ok') return <CrmNotice outcome={res} what="The customer list" />;
  const list = mapCustomerList(res.data);
  if (!list) return <CrmNotice outcome={{ status: 'bad_shape' }} what="The customer list" />;

  const knownTags = tagsRes.status === 'ok' && Array.isArray(tagsRes.data) ? tagsRes.data : [];
  const base = { q, tag, sort, dir };
  const pages = Math.max(1, Math.ceil(list.total / PAGE_SIZE));
  const exportHref = `/api/admin/crm/customers/export?${new URLSearchParams(Object.fromEntries(Object.entries(base).filter(([, v]) => v))).toString()}`;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#111827]">Customers</h2>
          <p className={crm.muted}>
            {list.total} {list.total === 1 ? 'customer' : 'customers'}
            {q || tag ? ' match your search' : ''}
          </p>
        </div>
        <a href={exportHref} className={crm.btnGhost} data-testid="export-csv">
          <Download className="h-4 w-4" aria-hidden /> Download CSV
        </a>
      </div>

      <form method="get" action="/admin/crm/customers" className={`${crm.card} flex flex-col gap-2 sm:flex-row`} role="search">
        <input type="hidden" name="sort" value={sort} />
        <input type="hidden" name="dir" value={dir} />
        <label className="relative flex-1">
          <span className="sr-only">Search customers</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Search by name, phone or email" className={`${crm.input} pl-9`} />
        </label>
        <label className="sm:w-48">
          <span className="sr-only">Filter by tag</span>
          <select name="tag" defaultValue={tag} className={crm.input}>
            <option value="">All tags</option>
            {knownTags.map((t) => (
              <option key={t.tag} value={t.tag}>
                {t.tag} ({t.count})
              </option>
            ))}
            {tag && !knownTags.some((t) => t.tag === tag) && <option value={tag}>{tag}</option>}
          </select>
        </label>
        <button type="submit" className={crm.btnPrimary}>
          Search
        </button>
        {(q || tag) && (
          <Link href="/admin/crm/customers" className={crm.btnGhost}>
            Clear
          </Link>
        )}
      </form>

      {list.rows.length === 0 ? (
        <div className={crm.card} data-testid="customers-empty">
          <p className="text-sm text-[#111827]">{q || tag ? 'No customer matches that search.' : 'No customers yet.'}</p>
          <p className={`${crm.muted} mt-1`}>
            {q || tag ? 'Try a shorter name, or just the last digits of the phone number.' : 'People appear here as soon as they sign up on the website or the app.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop / tablet: table. Under 768 px the same rows render as cards below. */}
          <div className="hidden overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm md:block">
            <table className="w-full text-sm" data-testid="customers-table">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-[#6B7280]">
                  {COLUMNS.map((c) => {
                    const active = c.key !== null && c.key === sort;
                    return (
                      <th key={c.label} scope="col" className={`px-3 py-2.5 font-medium ${c.right ? 'text-right' : ''}`} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                        {c.key ? (
                          <Link
                            href={href(base, { sort: c.key, dir: active && dir === 'desc' ? 'asc' : 'desc', page: undefined })}
                            className="inline-flex min-h-11 items-center gap-1 hover:text-[var(--kb-brand)]"
                          >
                            {c.label}
                            {active && (dir === 'asc' ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />)}
                          </Link>
                        ) : (
                          c.label
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {list.rows.map((c) => (
                  <DesktopRow key={c.userId} c={c} />
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2 md:hidden" data-testid="customers-cards">
            {list.rows.map((c) => (
              <MobileCard key={c.userId} c={c} />
            ))}
          </ul>

          {pages > 1 && (
            <nav className="flex items-center justify-between gap-2" aria-label="Pages">
              {page > 1 ? (
                <Link href={href(base, { page: String(page - 1) })} className={crm.btnGhost}>
                  ← Previous
                </Link>
              ) : (
                <span />
              )}
              <span className={crm.muted}>
                Page {page} of {pages}
              </span>
              {page < pages ? (
                <Link href={href(base, { page: String(page + 1) })} className={crm.btnGhost}>
                  Next →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
      <p className="text-xs text-[#6B7280]">
        Click a column heading to sort. &quot;Total spent&quot; = paid salon bookings + shop orders (cancelled and refunded orders left out).
        &quot;Last visit&quot; = latest completed booking.
      </p>
    </>
  );
}

function DesktopRow({ c }: { c: CustomerRow }) {
  return (
    <tr className="border-b border-gray-100 align-top last:border-0 hover:bg-gray-50/60">
      <td className="px-3 py-2.5">
        <Link href={`/admin/crm/customers/${c.userId}`} className="font-medium text-[var(--kb-brand)] hover:underline">
          {c.name}
        </Link>
        <div className="text-xs text-[#6B7280]">{c.email ?? '—'}</div>
        {c.followUpOn && <FollowBadge on={c.followUpOn} />}
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 text-[#111827]">{c.phone ?? '—'}</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-[#6B7280]">{formatKtmDate(c.joinedAt)}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{c.ordersCount}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{c.bookingsCount}</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-[#111827]">{formatNpr(c.totalSpendCents)}</td>
      <td className="whitespace-nowrap px-3 py-2.5 text-[#6B7280]">{c.lastVisit ? formatKtmDate(c.lastVisit) : '—'}</td>
      <td className="px-3 py-2.5 text-right">
        <PointsChip points={c.points} />
      </td>
      <td className="px-3 py-2.5">
        <div className="flex flex-wrap gap-1">{c.tags.map((t) => <TagChip key={t}>{t}</TagChip>)}</div>
      </td>
    </tr>
  );
}

function MobileCard({ c }: { c: CustomerRow }) {
  return (
    <li className={crm.card}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/admin/crm/customers/${c.userId}`} className="block truncate text-base font-semibold text-[var(--kb-brand)]">
            {c.name}
          </Link>
          <p className="truncate text-xs text-[#6B7280]">{c.email ?? '—'}</p>
        </div>
        <PointsChip points={c.points} />
      </div>
      {c.phone && (
        <a href={`tel:${c.phone}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-[var(--kb-brand-blue)]">
          {c.phone}
        </a>
      )}
      <dl className="mt-1 grid grid-cols-3 gap-2 text-center">
        <Stat label="Orders" value={String(c.ordersCount)} />
        <Stat label="Bookings" value={String(c.bookingsCount)} />
        <Stat label="Spent" value={formatNpr(c.totalSpendCents)} />
      </dl>
      <p className="mt-2 text-xs text-[#6B7280]">
        Joined {formatKtmDate(c.joinedAt)} · Last visit {c.lastVisit ? formatKtmDate(c.lastVisit) : '—'}
      </p>
      {(c.tags.length > 0 || c.followUpOn) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {c.followUpOn && <FollowBadge on={c.followUpOn} />}
          {c.tags.map((t) => <TagChip key={t}>{t}</TagChip>)}
        </div>
      )}
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] bg-[#F5F6F8] px-2 py-1.5">
      <dt className="text-[11px] text-[#6B7280]">{label}</dt>
      <dd className="text-sm font-semibold tabular-nums text-[#111827]">{value}</dd>
    </div>
  );
}

function FollowBadge({ on }: { on: string }) {
  return (
    <span className="mt-1 inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
      Follow up {on}
    </span>
  );
}
