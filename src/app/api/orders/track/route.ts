import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { normalizeOrderNumber } from '@/lib/orders/trackOrder';

/**
 * Track Order API (rewritten 2 Dec 2026, item 6).
 *
 * WHY it changed. The old version said "public, no login", but orders.user_id is NOT NULL (checkout needs an account)
 * and the only anon-reachable policy on orders is `auth.uid() = user_id`, so a signed-out visitor could never find
 * anything. Worse, for signed-in users the table also carries a permissive SELECT policy (`... OR true`, see
 * db-dump/schema.sql "Vendors can view order details"), so any logged-in customer could look up ANY order number and
 * read its shipping name, phone and address, plus the vendor's email/phone through the SECURITY DEFINER item RPC.
 * The old route also built its Supabase client with the legacy cookie `get` adapter that @supabase/ssr ignores.
 *
 * This route now:
 *   - needs a signed-in user (401 otherwise, so the page can ask them to sign in),
 *   - always filters on user_id = the caller, whatever RLS allows,
 *   - reads items straight from order_items (own rows) and never returns vendor contact details,
 *   - with no order_number returns the caller's 5 most recent orders (a signed-in customer need not type anything).
 */

const ORDER_FIELDS =
  'id, order_number, status, created_at, confirmed_at, shipped_at, delivered_at, canceled_at, tracking_number, total_cents, payment_method, shipping_name, shipping_address_line1, shipping_city';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, code: 'SIGN_IN_REQUIRED', error: 'Please sign in to see your orders.' },
        { status: 401 }
      );
    }

    const raw = request.nextUrl.searchParams.get('order_number');

    // No number given: the signed-in user's recent orders.
    if (raw === null || raw.trim() === '') {
      const { data, error } = await supabase
        .from('orders')
        .select('order_number, status, created_at, total_cents')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);
      if (error) {
        console.error('[TrackOrder] recent orders failed:', error.message);
        return NextResponse.json({ success: false, error: 'We could not load your orders. Please try again.' }, { status: 500 });
      }
      return NextResponse.json({ success: true, recent: data ?? [] });
    }

    const orderNumber = normalizeOrderNumber(raw);
    if (!orderNumber) {
      return NextResponse.json(
        {
          success: false,
          code: 'BAD_FORMAT',
          error: 'That does not look like an order number. It has 13 digits, like ORD-20261203-01234, and is in your order confirmation.',
        },
        { status: 400 }
      );
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select(ORDER_FIELDS)
      .eq('order_number', orderNumber)
      .eq('user_id', user.id)
      .maybeSingle();

    if (orderError) {
      console.error('[TrackOrder] lookup failed:', orderError.message);
      return NextResponse.json({ success: false, error: 'We could not check that right now. Please try again.' }, { status: 500 });
    }
    if (!order) {
      // Same answer for "does not exist" and "belongs to someone else": we never confirm another customer's order.
      return NextResponse.json(
        {
          success: false,
          code: 'NOT_FOUND',
          error: `We could not find ${orderNumber} on your account. Check the number, and make sure you are signed in with the account you ordered with.`,
        },
        { status: 404 }
      );
    }

    const { data: items, error: itemsError } = await supabase
      .from('order_items')
      .select('product_name, quantity, total_price_cents, fulfillment_status, tracking_number, shipping_carrier')
      .eq('order_id', order.id);
    if (itemsError) console.error('[TrackOrder] items failed:', itemsError.message);

    const { id: _id, ...publicOrder } = order;
    void _id;
    return NextResponse.json({ success: true, order: { ...publicOrder, items: items ?? [], items_failed: Boolean(itemsError) } });
  } catch (error) {
    console.error('[TrackOrder] Unexpected error:', error);
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
