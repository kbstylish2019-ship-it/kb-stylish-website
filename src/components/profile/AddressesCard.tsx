'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { createClient } from '@/lib/supabase/client';
import { useConfirm } from '@/components/admin/ConfirmDialog';

export interface SavedAddress {
  id: string;
  street_address: string;
  city: string;
  state_province: string | null;
  postal_code: string;
  is_default: boolean | null;
}
export interface PastAddress {
  key: string;
  name: string;
  line1: string;
  city: string;
  state: string;
}

const field =
  'min-h-11 w-full rounded-[10px] border border-gray-300 bg-white px-3 text-sm text-[#111827] placeholder:text-gray-400 focus:border-[var(--kb-brand-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--kb-brand-blue)]/30';

/**
 * Saved delivery addresses (QA S-06). Reads/writes user_addresses under the user's own RLS policy
 * ("Users can manage own addresses"). Addresses from past orders are offered as one-tap saves.
 */
export default function AddressesCard({ userId, saved, past }: { userId: string; saved: SavedAddress[]; past: PastAddress[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [postal, setPostal] = useState('');
  const [confirm, confirmDialog] = useConfirm();

  const save = async (a: { street: string; city: string; province: string; postal: string }) => {
    setBusy(true);
    const { error } = await createClient().from('user_addresses').insert({
      user_id: userId,
      type: 'both',
      is_default: saved.length === 0,
      street_address: a.street.trim(),
      city: a.city.trim(),
      state_province: a.province.trim() || null,
      postal_code: a.postal.trim(),
      country: 'Nepal',
    });
    setBusy(false);
    if (error) return void toast.error('Could not save the address. Please try again.');
    toast.success('Address saved');
    setAdding(false);
    setStreet('');
    setCity('');
    setProvince('');
    setPostal('');
    router.refresh();
  };

  const remove = async (a: SavedAddress) => {
    if (!(await confirm({ title: 'Remove this address?', description: `${a.street_address}, ${a.city}`, tone: 'danger', confirmLabel: 'Remove' }))) return;
    const { error } = await createClient().from('user_addresses').delete().eq('id', a.id).eq('user_id', userId);
    if (error) return void toast.error('Could not remove the address. Please try again.');
    toast.success('Address removed');
    router.refresh();
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="addr-h" data-testid="addresses-card">
      <div className="flex items-center justify-between gap-2">
        <h2 id="addr-h" className="text-lg font-semibold text-[#111827]">
          Addresses
        </h2>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="min-h-11 rounded-[10px] border border-gray-300 px-4 text-sm font-semibold text-[#111827] hover:bg-gray-50">
            Add address
          </button>
        )}
      </div>

      {saved.length === 0 && !adding && <p className="mt-2 text-sm text-[#6B7280]">No saved addresses yet.</p>}
      {saved.length > 0 && (
        <ul className="mt-2 divide-y divide-gray-100">
          {saved.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-3 py-3">
              <p className="text-sm text-[#111827]">
                {[a.street_address, a.city, a.state_province, a.postal_code].filter(Boolean).join(', ')}
                {a.is_default && <span className="ml-2 rounded-full bg-[var(--kb-brand)]/5 px-2 py-0.5 text-xs font-medium text-[var(--kb-brand)]">Default</span>}
              </p>
              <button type="button" onClick={() => remove(a)} className="min-h-11 shrink-0 px-2 text-sm font-medium text-[#E53935] hover:underline">
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <form
          className="mt-3 grid gap-2 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!street.trim() || !city.trim()) return;
            void save({ street, city, province, postal });
          }}
        >
          <label className="sm:col-span-2">
            <span className="text-xs font-medium text-[#6B7280]">Street / area / landmark</span>
            <input value={street} onChange={(e) => setStreet(e.target.value)} required maxLength={200} className={field} autoComplete="street-address" />
          </label>
          <label>
            <span className="text-xs font-medium text-[#6B7280]">City</span>
            <input value={city} onChange={(e) => setCity(e.target.value)} required maxLength={80} className={field} autoComplete="address-level2" />
          </label>
          <label>
            <span className="text-xs font-medium text-[#6B7280]">Province (optional)</span>
            <input value={province} onChange={(e) => setProvince(e.target.value)} maxLength={80} className={field} autoComplete="address-level1" />
          </label>
          <label>
            <span className="text-xs font-medium text-[#6B7280]">Postal code (optional)</span>
            <input value={postal} onChange={(e) => setPostal(e.target.value)} maxLength={12} inputMode="numeric" className={field} autoComplete="postal-code" />
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy || !street.trim() || !city.trim()} className="min-h-11 rounded-[10px] bg-[var(--kb-brand)] px-4 text-sm font-semibold text-white hover:bg-[var(--kb-brand-deep)] disabled:opacity-50">
              {busy ? 'Saving…' : 'Save address'}
            </button>
            <button type="button" onClick={() => setAdding(false)} className="min-h-11 rounded-[10px] border border-gray-300 px-4 text-sm font-semibold text-[#111827] hover:bg-gray-50">
              Cancel
            </button>
          </div>
        </form>
      )}

      {past.length > 0 && !adding && (
        <div className="mt-4 border-t border-gray-100 pt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-[#6B7280]">From your past orders</p>
          <ul className="mt-1 divide-y divide-gray-100">
            {past
              .filter((p) => !saved.some((s) => s.street_address.trim().toLowerCase() === p.line1.trim().toLowerCase()))
              .map((p) => (
                <li key={p.key} className="flex items-center justify-between gap-3 py-2">
                  <p className="text-sm text-[#111827]">{[p.line1, p.city, p.state].filter(Boolean).join(', ')}</p>
                  <button type="button" disabled={busy} onClick={() => save({ street: p.line1, city: p.city, province: p.state, postal: '' })} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-[var(--kb-brand-blue)] hover:underline">
                    Save
                  </button>
                </li>
              ))}
          </ul>
        </div>
      )}
      {confirmDialog}
    </section>
  );
}
