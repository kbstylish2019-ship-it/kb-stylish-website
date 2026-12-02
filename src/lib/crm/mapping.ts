/**
 * CRM data mapping — pure functions (no React, no Supabase, no next/*), so they are unit-testable and safe to
 * import from both server and client components.
 *
 * Every mapper returns `null` when the payload is not the expected shape. Callers MUST treat null as "the
 * lookup failed" and show an error state, never as "no customers": 2026-08-22's lesson was that an empty
 * answer and a broken lookup look identical and the run reports success.
 */

export type RpcOutcome<T> =
  | { status: 'ok'; data: T }
  | { status: 'not_setup' } // the migration has not been applied yet (function not found)
  | { status: 'forbidden' } // signed in, but not an admin (42501)
  | { status: 'error'; message: string };

export interface RpcErrorLike {
  code?: string | null;
  message?: string | null;
  status?: number | null;
}

/**
 * Classify a PostgREST/Postgres error from an RPC call.
 * - PGRST202 / 42883 / 404  → the function is not deployed yet (migration pending) → friendly "being set up" state
 * - 42501 / 401 / 403       → not allowed
 */
export function classifyRpcError(err: RpcErrorLike | null | undefined): 'not_setup' | 'forbidden' | 'error' {
  if (!err) return 'error';
  const code = String(err.code ?? '');
  const msg = String(err.message ?? '').toLowerCase();
  if (code === 'PGRST202' || code === '42883' || code === '42P01' || err.status === 404) return 'not_setup';
  if (msg.includes('could not find the function') || msg.includes('schema cache')) return 'not_setup';
  if (code === '42501' || err.status === 401 || err.status === 403) return 'forbidden';
  if (msg.includes('access denied') || msg.includes('admin role required')) return 'forbidden';
  return 'error';
}

// ---------------------------------------------------------------------------------------------------------
// small coercion helpers
// ---------------------------------------------------------------------------------------------------------
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, d = 0): number => {
  const n = typeof v === 'string' ? Number(v) : (v as number);
  return typeof n === 'number' && Number.isFinite(n) ? n : d;
};
const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const strArr = (v: unknown): string[] => arr(v).filter((x): x is string => typeof x === 'string');

// ---------------------------------------------------------------------------------------------------------
// money / dates
// ---------------------------------------------------------------------------------------------------------
/** cents → "NPR 1,234" (en-IN grouping); keeps paisa only when there is some. */
export function formatNpr(cents: number | null | undefined): string {
  const rupees = num(cents) / 100;
  const whole = Number.isInteger(rupees);
  return `NPR ${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export const KATHMANDU_TZ = 'Asia/Kathmandu';
// Nepal has no DST; fixed +05:45 since 1986.
const KTM_OFFSET = '+05:45';

const ymd = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

/** "YYYY-MM-DD" for `now` in Kathmandu. */
export function todayKathmandu(now: Date = new Date()): string {
  return ymd(now, KATHMANDU_TZ);
}

export const isYmd = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/** Add whole days to a "YYYY-MM-DD" string (calendar arithmetic, tz-free). */
export function addDaysYmd(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing `day` ("YYYY-MM-DD"). */
export function weekStartYmd(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0=Sun
  return addDaysYmd(day, -((dow + 6) % 7));
}

/** [from, to) as ISO instants for `days` calendar days starting at `day`, Kathmandu midnight to midnight. */
export function ktmRange(day: string, days: number): { from: string; to: string } {
  return {
    from: new Date(`${day}T00:00:00${KTM_OFFSET}`).toISOString(),
    to: new Date(`${addDaysYmd(day, days)}T00:00:00${KTM_OFFSET}`).toISOString(),
  };
}

/** "YYYY-MM-DD" of an instant, in Kathmandu. */
export function ktmDay(iso: string): string {
  return ymd(new Date(iso), KATHMANDU_TZ);
}

export function formatKtmTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', { timeZone: KATHMANDU_TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
}

export function formatKtmDate(iso: string | null | undefined, withYear = true): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: KATHMANDU_TZ,
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  }).format(d);
}

export function formatKtmDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return `${formatKtmDate(iso)} · ${formatKtmTime(iso)}`;
}

/** "Mon 2 Dec" for a "YYYY-MM-DD". */
export function formatYmdLong(day: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${day}T00:00:00Z`));
}

// ---------------------------------------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------------------------------------
export interface TodayBookingLine {
  id: string;
  startTime: string;
  status: string;
  customerUserId: string | null;
  customerName: string;
  serviceName: string | null;
  stylistName: string | null;
}
export interface CrmOverview {
  today: { total: number; pending: number; confirmed: number; inProgress: number; completed: number; cancelled: number; noShow: number };
  todayBookings: TodayBookingLine[];
  upcoming7d: number;
  newCustomers7d: number;
  ordersPending: number;
  ordersInProgress: number;
  revenueMonthCents: number;
  revenueMonthBookingsCents: number;
  revenueMonthOrdersCents: number;
  repeatCustomers: number;
  activeCustomers: number;
  /** null when there are no customers with activity yet (rate is undefined, not 0). */
  repeatRatePct: number | null;
  followupsDue: number;
}

export function mapOverview(raw: unknown): CrmOverview | null {
  if (!isObj(raw) || !isObj(raw.today)) return null;
  const t = raw.today;
  return {
    today: {
      total: num(t.total),
      pending: num(t.pending),
      confirmed: num(t.confirmed),
      inProgress: num(t.in_progress),
      completed: num(t.completed),
      cancelled: num(t.cancelled),
      noShow: num(t.no_show),
    },
    todayBookings: arr(raw.today_bookings)
      .filter(isObj)
      .map((b) => ({
        id: String(b.id ?? ''),
        startTime: String(b.start_time ?? ''),
        status: String(b.status ?? ''),
        customerUserId: str(b.customer_user_id),
        customerName: str(b.customer_name) ?? 'Customer',
        serviceName: str(b.service_name),
        stylistName: str(b.stylist_name),
      })),
    upcoming7d: num(raw.upcoming_7d_bookings),
    newCustomers7d: num(raw.new_customers_7d),
    ordersPending: num(raw.orders_pending),
    ordersInProgress: num(raw.orders_in_progress),
    revenueMonthCents: num(raw.revenue_month_cents),
    revenueMonthBookingsCents: num(raw.revenue_month_bookings_cents),
    revenueMonthOrdersCents: num(raw.revenue_month_orders_cents),
    repeatCustomers: num(raw.repeat_customers),
    activeCustomers: num(raw.active_customers),
    repeatRatePct: raw.repeat_rate_pct === null || raw.repeat_rate_pct === undefined ? null : num(raw.repeat_rate_pct),
    followupsDue: num(raw.followups_due),
  };
}

// ---------------------------------------------------------------------------------------------------------
// Customers list
// ---------------------------------------------------------------------------------------------------------
export interface CustomerRow {
  userId: string;
  name: string;
  email: string | null;
  phone: string | null;
  joinedAt: string | null;
  ordersCount: number;
  bookingsCount: number;
  totalSpendCents: number;
  lastVisit: string | null;
  points: number;
  lifetimePoints: number;
  tags: string[];
  followUpOn: string | null;
}
export interface CustomerList {
  total: number;
  limit: number;
  offset: number;
  rows: CustomerRow[];
}

export const CUSTOMER_SORTS = ['name', 'joined', 'orders', 'spent', 'bookings', 'last_visit', 'points'] as const;
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];
export const isCustomerSort = (s: unknown): s is CustomerSort => (CUSTOMER_SORTS as readonly unknown[]).includes(s);

export function mapCustomerList(raw: unknown): CustomerList | null {
  if (!isObj(raw) || !Array.isArray(raw.rows)) return null;
  const rows: CustomerRow[] = [];
  for (const r of raw.rows) {
    if (!isObj(r) || !str(r.user_id)) continue;
    rows.push({
      userId: String(r.user_id),
      name: str(r.display_name) ?? str(r.email) ?? 'Unnamed',
      email: str(r.email),
      phone: str(r.phone),
      joinedAt: str(r.joined_at),
      ordersCount: num(r.orders_count),
      bookingsCount: num(r.bookings_count),
      totalSpendCents: num(r.total_spend_cents),
      lastVisit: str(r.last_visit),
      points: num(r.current_stamps),
      lifetimePoints: num(r.lifetime_stamps),
      tags: strArr(r.tags),
      followUpOn: str(r.follow_up_on),
    });
  }
  return { total: num(raw.total, rows.length), limit: num(raw.limit, rows.length), offset: num(raw.offset), rows };
}

/**
 * CSV for the customer export. Cells that start with = + - @ (or tab/CR) are prefixed with an apostrophe so a
 * customer who signs up as `=HYPERLINK(...)` cannot run a formula when the owner opens the file in Excel/Sheets.
 */
export function csvCell(v: string | number | null | undefined): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CUSTOMER_CSV_HEADER = [
  'Name', 'Phone', 'Email', 'Joined', 'Orders', 'Bookings', 'Total spent (NPR)', 'Last visit', 'Loyalty stamps', 'Tags', 'Follow up on',
] as const;

export function customersToCsv(rows: CustomerRow[]): string {
  const lines = [CUSTOMER_CSV_HEADER.map(csvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.name,
        r.phone,
        r.email,
        r.joinedAt ? r.joinedAt.slice(0, 10) : '',
        r.ordersCount,
        r.bookingsCount,
        r.totalSpendCents / 100,
        r.lastVisit ? r.lastVisit.slice(0, 10) : '',
        r.points,
        r.tags.join('; '),
        r.followUpOn ?? '',
      ].map(csvCell).join(',')
    );
  }
  // CRLF + leading BOM so Excel opens UTF-8 (Nepali names) correctly.
  return '﻿' + lines.join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------------------------------------------------
// Customer 360
// ---------------------------------------------------------------------------------------------------------
export interface Customer360 {
  profile: {
    userId: string;
    name: string;
    username: string | null;
    avatarUrl: string | null;
    email: string | null;
    phone: string | null;
    joinedAt: string | null;
    lastSignInAt: string | null;
    isVerified: boolean;
    marketingConsent: boolean;
    roles: string[];
    addresses: Array<{ id: string; street: string; city: string; province: string | null; isDefault: boolean }>;
  };
  totals: {
    ordersCount: number;
    orderSpendCents: number;
    bookingsCount: number;
    bookingsCompleted: number;
    noShows: number;
    bookingSpendCents: number;
    lastVisit: string | null;
    totalSpendCents: number;
  };
  orders: Array<{ id: string; orderNumber: string; status: string; totalCents: number; paymentMethod: string | null; createdAt: string | null }>;
  bookings: Array<{ id: string; startTime: string; status: string; priceCents: number; serviceName: string | null; stylistName: string | null; branchName: string | null; notes: string | null }>;
  loyalty: {
    isActive: boolean;
    stampsRequired: number;
    currentStamps: number;
    lifetimeStamps: number;
    vouchersAvailable: number;
    vouchersRedeemed: number;
    ledger: Array<{ eventType: string; stampsDelta: number; rewardDelta: number; reason: string | null; createdAt: string | null }>;
  };
  referral: {
    code: string | null;
    referredBy: { userId: string; name: string; rewarded: boolean } | null;
    claimed: number;
    converted: number;
  };
  notes: Array<{ id: string; body: string; authorName: string; createdAt: string | null }>;
  tags: string[];
  followUp: { on: string; note: string | null } | null;
}

export function mapCustomer360(raw: unknown): Customer360 | null {
  if (!isObj(raw) || raw.found !== true || !isObj(raw.profile)) return null;
  const p = raw.profile;
  const t = isObj(raw.totals) ? raw.totals : {};
  const l = isObj(raw.loyalty) ? raw.loyalty : {};
  const ref = isObj(raw.referral) ? raw.referral : {};
  const refBy = isObj(ref.referred_by) ? ref.referred_by : null;
  const refd = isObj(ref.referred) ? ref.referred : {};
  const fu = isObj(raw.follow_up) && str(raw.follow_up.follow_up_on) ? raw.follow_up : null;
  const rewards = arr(l.rewards).filter(isObj);
  const orderSpend = num(t.order_spend_cents);
  const bookingSpend = num(t.booking_spend_cents);

  return {
    profile: {
      userId: String(p.user_id ?? ''),
      name: str(p.display_name) ?? str(p.email) ?? 'Unnamed',
      username: str(p.username),
      avatarUrl: str(p.avatar_url),
      email: str(p.email),
      phone: str(p.phone),
      joinedAt: str(p.joined_at),
      lastSignInAt: str(p.last_sign_in_at),
      isVerified: p.is_verified === true,
      marketingConsent: p.marketing_consent === true,
      roles: strArr(p.roles),
      addresses: arr(p.addresses).filter(isObj).map((a) => ({
        id: String(a.id ?? ''),
        street: str(a.street_address) ?? '',
        city: str(a.city) ?? '',
        province: str(a.state_province),
        isDefault: a.is_default === true,
      })),
    },
    totals: {
      ordersCount: num(t.orders_count),
      orderSpendCents: orderSpend,
      bookingsCount: num(t.bookings_count),
      bookingsCompleted: num(t.bookings_completed),
      noShows: num(t.no_shows),
      bookingSpendCents: bookingSpend,
      lastVisit: str(t.last_visit),
      totalSpendCents: orderSpend + bookingSpend,
    },
    orders: arr(raw.orders).filter(isObj).map((o) => ({
      id: String(o.id ?? ''),
      orderNumber: str(o.order_number) ?? '—',
      status: str(o.status) ?? '',
      totalCents: num(o.total_cents),
      paymentMethod: str(o.payment_method),
      createdAt: str(o.created_at),
    })),
    bookings: arr(raw.bookings).filter(isObj).map((b) => ({
      id: String(b.id ?? ''),
      startTime: String(b.start_time ?? ''),
      status: str(b.status) ?? '',
      priceCents: num(b.price_cents),
      serviceName: str(b.service_name),
      stylistName: str(b.stylist_name),
      branchName: str(b.branch_name),
      notes: str(b.customer_notes),
    })),
    loyalty: {
      isActive: l.is_active === true,
      stampsRequired: num(l.stamps_required, 5),
      currentStamps: num(l.current_stamps),
      lifetimeStamps: num(l.lifetime_stamps),
      vouchersAvailable: rewards.filter((r) => r.status === 'available').length,
      vouchersRedeemed: rewards.filter((r) => r.status === 'redeemed').length,
      ledger: arr(l.ledger).filter(isObj).map((e) => ({
        eventType: str(e.event_type) ?? '',
        stampsDelta: num(e.stamps_delta),
        rewardDelta: num(e.reward_delta),
        reason: str(e.reason),
        createdAt: str(e.created_at),
      })),
    },
    referral: {
      code: str(ref.code),
      referredBy: refBy ? { userId: String(refBy.user_id ?? ''), name: str(refBy.display_name) ?? 'Another customer', rewarded: !!str(refBy.rewarded_at) } : null,
      claimed: num(refd.claimed),
      converted: num(refd.converted),
    },
    notes: arr(raw.notes).filter(isObj).map((n) => ({
      id: String(n.id ?? ''),
      body: str(n.body) ?? '',
      authorName: str(n.author_name) ?? 'Staff',
      createdAt: str(n.created_at),
    })),
    tags: strArr(raw.tags),
    followUp: fu ? { on: String(fu.follow_up_on), note: str(fu.note) } : null,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------------------------------------
export type BookingStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export const BOOKING_STATUSES: BookingStatus[] = ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'];
export const isBookingStatus = (s: unknown): s is BookingStatus => (BOOKING_STATUSES as unknown[]).includes(s);

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'New',
  confirmed: 'Confirmed',
  in_progress: 'In progress',
  completed: 'Done',
  cancelled: 'Cancelled',
  no_show: 'No-show',
};

export interface BookingRow {
  id: string;
  startTime: string;
  endTime: string;
  status: string;
  priceCents: number;
  paid: boolean;
  customerUserId: string | null;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  customerNotes: string | null;
  stylistUserId: string | null;
  stylistName: string | null;
  branchId: string | null;
  branchName: string | null;
  serviceName: string | null;
  durationMinutes: number | null;
  cancellationReason: string | null;
}
export interface BookingList {
  total: number;
  limit: number;
  rows: BookingRow[];
}

export function mapBookingList(raw: unknown): BookingList | null {
  if (!isObj(raw) || !Array.isArray(raw.rows)) return null;
  const rows: BookingRow[] = [];
  for (const b of raw.rows) {
    if (!isObj(b) || !str(b.id) || !str(b.start_time)) continue;
    rows.push({
      id: String(b.id),
      startTime: String(b.start_time),
      endTime: str(b.end_time) ?? String(b.start_time),
      status: str(b.status) ?? '',
      priceCents: num(b.price_cents),
      paid: b.paid === true,
      customerUserId: str(b.customer_user_id),
      customerName: str(b.customer_name) ?? 'Customer',
      customerPhone: str(b.customer_phone),
      customerEmail: str(b.customer_email),
      customerNotes: str(b.customer_notes),
      stylistUserId: str(b.stylist_user_id),
      stylistName: str(b.stylist_name),
      branchId: str(b.branch_id),
      branchName: str(b.branch_name),
      serviceName: str(b.service_name),
      durationMinutes: b.duration_minutes === null || b.duration_minutes === undefined ? null : num(b.duration_minutes),
      cancellationReason: str(b.cancellation_reason),
    });
  }
  return { total: num(raw.total, rows.length), limit: num(raw.limit, rows.length), rows };
}

export interface BookingFilterOptions {
  branches: Array<{ id: string; name: string }>;
  stylists: Array<{ id: string; name: string; branchId: string | null }>;
}
export function mapBookingFilters(raw: unknown): BookingFilterOptions | null {
  if (!isObj(raw)) return null;
  return {
    branches: arr(raw.branches).filter(isObj).filter((b) => str(b.id)).map((b) => ({ id: String(b.id), name: str(b.name) ?? 'Branch' })),
    stylists: arr(raw.stylists).filter(isObj).filter((s) => str(s.id)).map((s) => ({ id: String(s.id), name: str(s.name) ?? 'Stylist', branchId: str(s.branch_id) })),
  };
}

export interface BookingAction {
  status: 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  label: string;
  tone: 'primary' | 'danger' | 'neutral';
  /** the database rejects a cancellation without a reason of 3+ characters */
  needsReason: boolean;
}

/**
 * The buttons the owner may press for a booking. Mirrors validate_status_transition() + the timing rules in
 * update_booking_status(): "completed" and "no_show" are only allowed once the appointment time has passed.
 * (The database is the authority; this only avoids offering a button that is certain to be refused.)
 */
export function bookingActions(status: string, startTimeIso: string, now: Date = new Date()): BookingAction[] {
  const started = new Date(startTimeIso).getTime() <= now.getTime();
  const cancel: BookingAction = { status: 'cancelled', label: 'Cancel booking', tone: 'danger', needsReason: true };
  switch (status) {
    case 'pending':
      return [{ status: 'confirmed', label: 'Confirm', tone: 'primary', needsReason: false }, cancel];
    case 'confirmed':
      return [
        ...(started
          ? ([
              { status: 'completed', label: 'Mark done', tone: 'primary', needsReason: false },
              { status: 'no_show', label: 'No-show', tone: 'neutral', needsReason: false },
            ] as BookingAction[])
          : []),
        cancel,
      ];
    case 'in_progress':
      return [{ status: 'completed', label: 'Mark done', tone: 'primary', needsReason: false }, cancel];
    default:
      return [];
  }
}

export function isValidCancelReason(reason: string): boolean {
  return reason.trim().length >= 3;
}

/** Group bookings by Kathmandu calendar day, in time order. */
export function groupBookingsByDay(rows: BookingRow[]): Array<{ day: string; rows: BookingRow[] }> {
  const map = new Map<string, BookingRow[]>();
  for (const r of rows) {
    const d = ktmDay(r.startTime);
    const list = map.get(d);
    if (list) list.push(r);
    else map.set(d, [r]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, list]) => ({ day, rows: list.sort((x, y) => (x.startTime < y.startTime ? -1 : 1)) }));
}

// ---------------------------------------------------------------------------------------------------------
// Tag input
// ---------------------------------------------------------------------------------------------------------
/** Same normalisation as crm_set_tags_v1 so the UI shows what the database will store. */
export function normalizeTag(raw: string): string {
  return raw.replace(/,/g, ' ').trim().toLowerCase().slice(0, 30);
}
export const MAX_TAGS = 12;
