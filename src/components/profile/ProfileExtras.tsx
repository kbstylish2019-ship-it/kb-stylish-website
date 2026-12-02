import React from 'react';
import { createClient } from '@/lib/supabase/server';
import MyOrdersCard from '@/components/profile/MyOrdersCard';
import AddressesCard, { type SavedAddress } from '@/components/profile/AddressesCard';
import LoyaltyCard from '@/components/profile/LoyaltyCard';
import DeleteAccountCard from '@/components/profile/DeleteAccountCard';
import { mapLoyaltyStatus, mapOrders, pastOrderAddresses } from '@/lib/crm/profile';

/**
 * Everything below the profile header (QA S-06): loyalty & QR, my orders, addresses, delete account.
 * Each query is independent; one failing never blanks the others, and a failed orders query says so
 * (it is never rendered as "you have no orders").
 */
export default async function ProfileExtras({ userId }: { userId: string }) {
  const supabase = await createClient();

  const [ordersRes, addressesRes, loyaltyRes, codeRes] = await Promise.all([
    supabase
      .from('orders')
      .select('id, order_number, status, total_cents, created_at, payment_method, shipping_name, shipping_phone, shipping_address_line1, shipping_city, shipping_state')
      // The orders table's SELECT policy is permissive for every signed-in user ("... OR true", see CRM-REPORT), so
      // the filter on user_id is what actually scopes this list to the customer. Do not remove it.
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase.from('user_addresses').select('id, street_address, city, state_province, postal_code, is_default').eq('user_id', userId).order('created_at', { ascending: false }).limit(20),
    supabase.rpc('get_my_loyalty_status'),
    supabase.rpc('get_my_referral_code'),
  ]);

  const orders = mapOrders(ordersRes.data);
  const saved = (addressesRes.error ? [] : (addressesRes.data ?? [])) as SavedAddress[];
  const loyalty = loyaltyRes.error ? null : mapLoyaltyStatus(loyaltyRes.data);
  const codeData = codeRes.error ? null : (codeRes.data as { code?: unknown } | null);
  const code = codeData && typeof codeData.code === 'string' ? codeData.code : null;

  return (
    <>
      <LoyaltyCard loyalty={loyalty} code={code} />
      <MyOrdersCard orders={orders} failed={!!ordersRes.error} />
      <AddressesCard userId={userId} saved={saved} past={pastOrderAddresses(orders)} />
      <DeleteAccountCard />
    </>
  );
}
