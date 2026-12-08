import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Mail, Phone } from 'lucide-react';
import { CrmNotice, PointsChip, StatusBadge, crm } from '@/components/admin/crm/ui';
import { FollowUpEditor, NotesPanel, TagsEditor } from '@/components/admin/crm/CustomerNotes';
import { crmRpc } from '@/lib/crm/server';
import { createClient } from '@/lib/supabase/server';
import { logAuditEvent } from '@/lib/audit/logAuditEvent';
import { formatKtmDate, formatKtmDateTime, formatNpr, mapCustomer360 } from '@/lib/crm/mapping';

export const metadata = { title: 'Customer | CRM | KB Stylish Admin' };
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ORDER_STATUS: Record<string, string> = {
  pending: 'Waiting',
  confirmed: 'Confirmed',
  processing: 'Being prepared',
  shipped: 'On the way',
  delivered: 'Delivered',
  canceled: 'Cancelled',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export default async function Customer360Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [res, tagsRes] = await Promise.all([
    crmRpc('crm_get_customer_v1', { p_user_id: id }),
    crmRpc<Array<{ tag: string }>>('crm_list_tags_v1'),
  ]);
  if (res.status !== 'ok') return <CrmNotice outcome={res} what="This customer" />;
  const raw = res.data as { found?: boolean } | null;
  if (raw && raw.found === false) notFound();
  const c = mapCustomer360(res.data);
  if (!c) return <CrmNotice outcome={{ status: 'bad_shape' }} what="This customer" />;

  // Item 13: viewing a customer's full profile is PII access. Fail-soft until migration A13 is applied.
  await logAuditEvent(await createClient(), { action: 'crm_customer_viewed', category: 'data_access', targetType: 'crm_customer', targetId: id });

  const suggestions = tagsRes.status === 'ok' && Array.isArray(tagsRes.data) ? tagsRes.data.map((t) => t.tag) : [];
  const p = c.profile;
  const initial = p.name.trim().charAt(0).toUpperCase() || '?';

  return (
    <>
      <Link href="/admin/crm/customers" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-[var(--kb-brand-blue)] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All customers
      </Link>

      {/* Profile header */}
      <section className={crm.card} aria-label="Customer profile">
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--kb-brand)] text-xl font-semibold text-white" aria-hidden>
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-xl font-semibold text-[#111827]">{p.name}</h2>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {p.phone ? (
                <a href={`tel:${p.phone}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--kb-brand-blue)]">
                  <Phone className="h-4 w-4" aria-hidden /> {p.phone}
                </a>
              ) : (
                <span className="inline-flex min-h-11 items-center gap-1.5 text-sm text-[#6B7280]">
                  <Phone className="h-4 w-4" aria-hidden /> No phone on file
                </span>
              )}
              {p.email && (
                <a href={`mailto:${p.email}`} className="inline-flex min-h-11 items-center gap-1.5 break-all text-sm font-medium text-[var(--kb-brand-blue)]">
                  <Mail className="h-4 w-4" aria-hidden /> {p.email}
                </a>
              )}
            </div>
            <p className="text-xs text-[#6B7280]">
              Joined {formatKtmDate(p.joinedAt)}
              {p.lastSignInAt ? ` · Last signed in ${formatKtmDate(p.lastSignInAt)}` : ''}
              {p.marketingConsent ? ' · OK to send offers' : ''}
            </p>
            {p.roles.some((r) => r !== 'customer') && (
              <p className="mt-1 text-xs text-[#6B7280]">Also: {p.roles.filter((r) => r !== 'customer').join(', ')}</p>
            )}
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Metric label="Total spent" value={formatNpr(c.totals.totalSpendCents)} />
          <Metric label="Orders" value={String(c.totals.ordersCount)} />
          <Metric label="Bookings" value={`${c.totals.bookingsCompleted} done / ${c.totals.bookingsCount}`} />
          <Metric label="Last visit" value={c.totals.lastVisit ? formatKtmDate(c.totals.lastVisit) : '—'} />
        </dl>
        {c.totals.noShows > 0 && <p className="mt-2 text-xs font-medium text-[#E53935]">{c.totals.noShows} no-show{c.totals.noShows > 1 ? 's' : ''}</p>}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <TagsEditor userId={p.userId} tags={c.tags} suggestions={suggestions} />
        <FollowUpEditor userId={p.userId} followUp={c.followUp} />
      </div>

      <NotesPanel userId={p.userId} notes={c.notes} />

      {/* Bookings */}
      <section className={crm.card} aria-labelledby="bk-h">
        <h2 id="bk-h" className={crm.h2}>
          Bookings
        </h2>
        {c.bookings.length === 0 ? (
          <p className={`${crm.muted} mt-2`}>No bookings yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100">
            {c.bookings.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#111827]">{b.serviceName ?? 'Service'}</p>
                  <p className="text-xs text-[#6B7280]">
                    {formatKtmDateTime(b.startTime)}
                    {b.stylistName ? ` · ${b.stylistName}` : ''}
                    {b.branchName ? ` · ${b.branchName.replace('KB Stylish_', '')}` : ''}
                  </p>
                  {b.notes && <p className="mt-0.5 text-xs italic text-[#6B7280]">&ldquo;{b.notes}&rdquo;</p>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums">{formatNpr(b.priceCents)}</span>
                  <StatusBadge status={b.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Orders */}
      <section className={crm.card} aria-labelledby="od-h">
        <h2 id="od-h" className={crm.h2}>
          Shop orders
        </h2>
        {c.orders.length === 0 ? (
          <p className={`${crm.muted} mt-2`}>No shop orders yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100">
            {c.orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
                <div>
                  <Link href={`/track-order?order_number=${encodeURIComponent(o.orderNumber)}`} className="text-sm font-medium text-[var(--kb-brand)] hover:underline">
                    #{o.orderNumber}
                  </Link>
                  <p className="text-xs text-[#6B7280]">
                    {formatKtmDate(o.createdAt)}
                    {o.paymentMethod ? ` · ${o.paymentMethod.toUpperCase()}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums">{formatNpr(o.totalCents)}</span>
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 ring-1 ring-gray-200">
                    {ORDER_STATUS[o.status] ?? o.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Loyalty */}
        <section className={crm.card} aria-labelledby="loy-h">
          <div className="flex items-center justify-between gap-2">
            <h2 id="loy-h" className={crm.h2}>
              Loyalty
            </h2>
            <PointsChip points={c.loyalty.currentStamps} of={c.loyalty.stampsRequired} />
          </div>
          <p className={`${crm.muted} mt-1`}>
            {c.loyalty.lifetimeStamps} stamps earned in total · {c.loyalty.vouchersAvailable} free-booking voucher
            {c.loyalty.vouchersAvailable === 1 ? '' : 's'} available · {c.loyalty.vouchersRedeemed} used
            {!c.loyalty.isActive && ' · programme is switched off'}
          </p>
          {c.loyalty.ledger.length === 0 ? (
            <p className={`${crm.muted} mt-2`}>No stamp history yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-gray-100">
              {c.loyalty.ledger.map((e, i) => (
                <li key={i} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="text-[#111827]">{ledgerLabel(e.eventType, e.reason)}</span>
                    <span className="ml-2 text-xs text-[#6B7280]">{formatKtmDate(e.createdAt)}</span>
                  </span>
                  <span className={`shrink-0 font-semibold tabular-nums ${e.stampsDelta < 0 ? 'text-[#E53935]' : 'text-[#8a6700]'}`}>
                    {e.stampsDelta > 0 ? '+' : ''}
                    {e.stampsDelta} ★
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Referral + addresses */}
        <div className="space-y-4">
          <section className={crm.card} aria-labelledby="ref-h">
            <h2 id="ref-h" className={crm.h2}>
              Referral
            </h2>
            <dl className="mt-2 space-y-1 text-sm">
              <Row label="Their code" value={c.referral.code ?? 'Not created yet'} mono={!!c.referral.code} />
              <Row
                label="Joined through"
                value={c.referral.referredBy ? `${c.referral.referredBy.name}${c.referral.referredBy.rewarded ? ' (rewarded)' : ''}` : '—'}
              />
              <Row label="Friends referred" value={`${c.referral.claimed} (${c.referral.converted} became customers)`} />
            </dl>
          </section>
          <section className={crm.card} aria-labelledby="adr-h">
            <h2 id="adr-h" className={crm.h2}>
              Saved addresses
            </h2>
            {p.addresses.length === 0 ? (
              <p className={`${crm.muted} mt-2`}>None saved.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm">
                {p.addresses.map((a) => (
                  <li key={a.id} className="text-[#111827]">
                    {[a.street, a.city, a.province].filter(Boolean).join(', ')}
                    {a.isDefault && <span className="ml-2 text-xs text-[#6B7280]">(default)</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function ledgerLabel(event: string, reason: string | null): string {
  const base: Record<string, string> = { earn: 'Stamp earned', redeem: 'Free booking used', reversal: 'Stamp taken back', adjustment: 'Stamp added by staff' };
  const label = base[event] ?? event;
  return reason ? `${label} — ${reason}` : label;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-[10px] bg-[#F5F6F8] px-3 py-2 [overflow-wrap:anywhere]">
      <dt className="text-xs text-[#6B7280]">{label}</dt>
      <dd className="text-base font-semibold tabular-nums text-[#111827]">{value}</dd>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-wrap justify-between gap-2">
      <dt className="text-[#6B7280]">{label}</dt>
      <dd className={`font-medium text-[#111827] ${mono ? 'font-mono tracking-wider' : ''}`}>{value}</dd>
    </div>
  );
}
