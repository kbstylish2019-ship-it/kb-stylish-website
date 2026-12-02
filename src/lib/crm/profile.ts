/**
 * Customer profile helpers (QA S-01 / S-06, 2 Dec 2026). Pure, so they are unit-tested.
 */
import type { UserProfile } from '@/lib/apiClient';

interface AuthUserLike {
  id: string;
  email?: string | null;
  created_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

/**
 * S-01: a customer whose signup trigger failed has an auth account but no user_profiles row, and /profile used to
 * bounce them to "/" with no message. When the row cannot be created or read we still show the page, built from
 * what we know about the signed-in user. Never an empty/guest page for a signed-in person.
 */
export function profileFromAuthUser(user: AuthUserLike): UserProfile {
  const meta = user.user_metadata ?? {};
  const metaName = [meta.full_name, meta.name].find((v): v is string => typeof v === 'string' && v.trim().length > 0);
  const emailLocal = (user.email ?? '').split('@')[0] ?? '';
  const display = metaName?.trim() || emailLocal || 'Customer';
  const username = emailLocal.toLowerCase().replace(/[^a-z0-9]/g, '') || `user${user.id.slice(0, 8)}`;
  const now = new Date().toISOString();
  return {
    id: user.id,
    username,
    display_name: display,
    is_verified: false,
    role_version: 1,
    created_at: user.created_at ?? now,
    updated_at: user.created_at ?? now,
  };
}

export interface ProfileOrder {
  id: string;
  orderNumber: string;
  status: string;
  totalCents: number;
  createdAt: string | null;
  paymentMethod: string | null;
  address: { name: string; line1: string; city: string; state: string; phone: string } | null;
}

export function mapOrders(rows: unknown): ProfileOrder[] {
  if (!Array.isArray(rows)) return [];
  const out: ProfileOrder[] = [];
  for (const r of rows) {
    if (typeof r !== 'object' || r === null) continue;
    const o = r as Record<string, unknown>;
    if (typeof o.id !== 'string' || typeof o.order_number !== 'string') continue;
    const s = (k: string) => (typeof o[k] === 'string' ? (o[k] as string) : '');
    out.push({
      id: o.id,
      orderNumber: o.order_number,
      status: s('status'),
      totalCents: typeof o.total_cents === 'number' ? o.total_cents : 0,
      createdAt: typeof o.created_at === 'string' ? o.created_at : null,
      paymentMethod: typeof o.payment_method === 'string' ? o.payment_method : null,
      address: s('shipping_address_line1')
        ? { name: s('shipping_name'), line1: s('shipping_address_line1'), city: s('shipping_city'), state: s('shipping_state'), phone: s('shipping_phone') }
        : null,
    });
  }
  return out;
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: 'Order placed',
  confirmed: 'Confirmed',
  processing: 'Being prepared',
  shipped: 'On the way',
  delivered: 'Delivered',
  canceled: 'Cancelled',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

/** Distinct delivery addresses used on past orders (most recent first), for the "use again" suggestions. */
export function pastOrderAddresses(orders: ProfileOrder[]): Array<{ key: string; name: string; line1: string; city: string; state: string; phone: string }> {
  const seen = new Set<string>();
  const out: Array<{ key: string; name: string; line1: string; city: string; state: string; phone: string }> = [];
  for (const o of orders) {
    if (!o.address) continue;
    const key = `${o.address.line1}|${o.address.city}`.toLowerCase().replace(/\s+/g, ' ').trim();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ key, ...o.address });
  }
  return out.slice(0, 3);
}

export interface LoyaltyCardModel {
  isActive: boolean;
  programName: string;
  stampsRequired: number;
  currentStamps: number;
  lifetimeStamps: number;
  vouchersAvailable: number;
  /** stamps still needed for the next free booking */
  toGo: number;
}

export function mapLoyaltyStatus(raw: unknown): LoyaltyCardModel | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const n = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const required = Math.max(1, n(r.stamps_required, 5));
  const current = Math.max(0, n(r.current_stamps));
  return {
    isActive: r.is_active === true,
    programName: typeof r.program_name === 'string' ? r.program_name : 'KB Stylish Rewards',
    stampsRequired: required,
    currentStamps: current,
    lifetimeStamps: Math.max(0, n(r.lifetime_stamps)),
    vouchersAvailable: Array.isArray(r.available_rewards) ? r.available_rewards.length : 0,
    toGo: Math.max(0, required - current),
  };
}
