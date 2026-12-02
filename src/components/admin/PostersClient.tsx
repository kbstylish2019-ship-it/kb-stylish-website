'use client';

import React from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';

interface Branch {
  id: string;
  name: string;
  referral_code: string | null;
}

/**
 * Printable per-salon QR poster sheet (one A5-ish card per branch).
 * QR encodes the public landing page; the human code is the universal fallback.
 */
export default function PostersClient({ branches, missing = [] }: { branches: Branch[]; missing?: string[] }) {
  return (
    <div className="mx-auto max-w-3xl sm:p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-neutral-900">Salon QR Posters</h1>
          <p className="text-sm text-neutral-500">
            One card per salon — print, cut, and place at the reception desk and mirror stations.
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="rounded-lg bg-[var(--kb-primary-brand)] px-4 py-2 text-sm font-semibold text-white"
          data-testid="print-button"
        >
          Print
        </button>
      </div>

      {missing.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 print:hidden" role="status" data-testid="posters-missing-codes">
          <p className="font-semibold">
            {missing.length} salon{missing.length > 1 ? 's have' : ' has'} no code yet, so no poster below:
          </p>
          <p className="mt-1">{missing.map((n) => n.replace('KB Stylish_', '')).join(', ')}</p>
          <p className="mt-1">
            Open{' '}
            <Link href="/admin/crm/loyalty" className="font-semibold underline">
              Loyalty
            </Link>{' '}
            and press &ldquo;Generate code&rdquo; next to each one.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6">
        {branches.map((b) => {
          const code = (b.referral_code || '').toUpperCase();
          const url = `https://www.kbstylish.com.np/join/${code}`;
          return (
            <div
              key={b.id}
              className="rounded-2xl border-2 border-neutral-900 p-5 text-center break-inside-avoid sm:p-8"
              style={{ pageBreakInside: 'avoid' }}
            >
              <p className="text-sm font-bold uppercase tracking-widest text-[var(--kb-primary-brand)]">
                KB Stylish Rewards
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-neutral-900">
                Your first stamp is FREE
              </h2>
              <p className="mt-1 text-sm text-neutral-600">
                Scan, install the KB Stylish app, and your stamp card starts at 1/5.
                <br />
                Collect 5 stamps — your next booking is on us.
              </p>
              <div className="mt-5 flex justify-center">
                <QRCodeSVG value={url} size={180} level="M" includeMargin />
              </div>
              <p className="mt-4 text-xs uppercase tracking-wider text-neutral-500">
                No camera? Enter this salon code in the app:
              </p>
              <p className="mt-1 break-all text-3xl font-black tracking-widest text-neutral-900">{code}</p>
              <p className="mt-3 text-xs text-neutral-400">
                {b.name.replace('KB Stylish_', 'KB Stylish ')} • kbstylish.com.np
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
