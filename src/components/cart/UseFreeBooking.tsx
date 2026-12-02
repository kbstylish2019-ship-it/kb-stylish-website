'use client';

import React from 'react';
import { Gift } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import useDecoupledCartStore from '@/lib/store/decoupledCartStore';
import { useBookingPersistStore } from '@/lib/store/bookingPersistStore';
import { friendlyLoyaltyError, mapLoyaltyDetail, usableVouchers, voucherCoversPrice, type RpcResultLike } from '@/lib/loyalty/status';

/**
 * "Use my free booking" for one appointment in the cart (item 7, 2 Dec 2026).
 *
 * The backend already had redeem_loyalty_reward(p_reservation_id), but nothing on the web called it, so a customer who
 * earned a voucher could never spend it here. This is PURELY ADDITIVE: it renders only when the customer has a
 * spendable voucher AND the booking is within the voucher's price cap, and it never touches the normal checkout button.
 *
 * On success the RPC has already CONFIRMED the booking (price 0). That reservation must leave the cart or checkout
 * would try to confirm and charge it again. removeBookingItem is NOT used because it cancels the reservation; instead
 * the booking is dropped locally and the cart is re-synced (the server cart lists only status='reserved' bookings).
 */
export default function UseFreeBooking({
  reservationId,
  price,
  serviceName,
  onRedeemed,
}: {
  reservationId: string;
  price: number;
  serviceName: string;
  onRedeemed: (serviceName: string) => void;
}) {
  const supabase = React.useMemo(() => createClient(), []);
  const [offer, setOffer] = React.useState<{ vouchers: number; capCents: number | null } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    supabase
      .rpc('get_my_loyalty_status')
      .then(({ data, error: err }) => {
        if (cancelled || err) return; // silent: no offer is the safe default (guests, errors)
        const d = mapLoyaltyDetail(data);
        if (!d || !d.isActive) return;
        const n = usableVouchers(d.vouchers).length;
        if (n > 0) setOffer({ vouchers: n, capCents: d.rewardMaxValueCents });
      })
      .then(undefined, () => {});
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  if (!offer || !voucherCoversPrice(price, offer.capCents)) return null;

  const redeem = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc('redeem_loyalty_reward', { p_reservation_id: reservationId });
      if (err) {
        setError('We could not use your free booking right now. You have not been charged. Please try again.');
        return;
      }
      const r = (data || {}) as RpcResultLike;
      if (!r.success) {
        setError(friendlyLoyaltyError(r));
        return;
      }
      // Booking is confirmed server-side: take it out of the cart WITHOUT cancelling it.
      const st = useDecoupledCartStore.getState();
      const rest = st.bookingItems.filter((b) => b.reservation_id !== reservationId);
      useDecoupledCartStore.setState({
        bookingItems: rest,
        bookingCount: rest.length,
        bookingTotal: rest.reduce((s, b) => s + b.price, 0),
      });
      useBookingPersistStore.getState().saveBookings(rest);
      st.updateGrandTotals();
      onRedeemed(serviceName);
      void st.syncWithServer();
    } catch {
      setError('We could not reach KB Stylish. Check your connection and try again. You have not been charged.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={redeem}
        disabled={busy}
        aria-busy={busy}
        data-testid="use-free-booking"
        className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#C49400] bg-[#FFF8DB] px-4 text-sm font-semibold text-[#5c4300] hover:bg-[#FFF1B8] disabled:opacity-60"
      >
        <Gift className="h-4 w-4" />
        {busy ? 'Using your free booking…' : 'Use my free booking'}
      </button>
      {error && (
        <p role="alert" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {error}
        </p>
      )}
    </div>
  );
}
