"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, XCircle, Clock, AlertCircle, Loader2 } from "lucide-react";
import type { PayoutRequest } from "@/actions/admin/payouts";
import { approvePayoutRequest, rejectPayoutRequest } from "@/actions/admin/payouts";
import { confirmAction } from '@/components/admin/confirmAsync';
import { formatKtmDate, nprFromCents, toFiniteNumber } from '@/lib/admin/money';
import toast from 'react-hot-toast';

interface PayoutRequestsTableProps {
  requests: PayoutRequest[];
}

const fieldCls = "w-full min-h-11 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-foreground placeholder:text-foreground/40 focus:border-[var(--kb-accent-gold)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--kb-accent-gold)]/20";

/** Label a stored key ("bankName" / "account_number") in plain words. */
const keyLabel = (k: string) => k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());

export default function PayoutRequestsTable({ requests }: PayoutRequestsTableProps) {
  const router = useRouter();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [error, setError] = useState('');

  const handleApprove = async (request: PayoutRequest) => {
    if (!(await confirmAction({ title: `Approve payout of ${nprFromCents(request.requested_amount_cents)}?`, description: `To ${request.vendor_name || 'this vendor'}. Make sure you have paid them before approving.`, confirmLabel: 'Approve payout' }))) {
      return;
    }

    setActioningId(request.request_id);
    setError('');

    const result = await approvePayoutRequest({
      requestId: request.request_id,
      paymentReference: paymentReference || undefined,
      adminNotes: adminNotes || undefined,
    });

    if (result.success) {
      toast.success(result.message);
      setExpandedId(null);
      setActioningId(null);
      router.refresh();
    } else {
      setError(result.message);
      setActioningId(null);
    }
  };

  const handleReject = async (request: PayoutRequest) => {
    if (!rejectionReason || rejectionReason.trim().length < 10) {
      setError('Please write at least 10 characters explaining why this request is rejected.');
      return;
    }

    if (!(await confirmAction({ title: `Reject the payout request from ${request.vendor_name || 'this vendor'}?`, tone: 'danger', confirmLabel: 'Reject request' }))) {
      return;
    }

    setActioningId(request.request_id);
    setError('');

    const result = await rejectPayoutRequest({
      requestId: request.request_id,
      rejectionReason: rejectionReason.trim(),
    });

    if (result.success) {
      toast.success(result.message);
      setExpandedId(null);
      setActioningId(null);
      router.refresh();
    } else {
      setError(result.message);
      setActioningId(null);
    }
  };

  if (requests.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-12 text-center ring-1 ring-white/10">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/5">
          <Clock className="h-8 w-8 text-foreground/40" aria-hidden />
        </div>
        <h3 className="text-lg font-medium">Nothing is waiting</h3>
        <p className="mt-2 text-sm text-foreground/60">Every payout request has been handled.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-4">
          <div className="flex gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden />
            <p className="text-sm text-red-200">{error}</p>
          </div>
        </div>
      )}

      {requests.map((request) => {
        const isExpanded = expandedId === request.request_id;
        const isActioning = actioningId === request.request_id;
        // Both can be null from the database; the old code crashed the whole page on `balance.pending_payout_cents`.
        const balance = request.available_balance ?? null;
        const available = toFiniteNumber(balance?.pending_payout_cents);
        const requested = toFiniteNumber(request.requested_amount_cents);
        const amountBad = requested === null || requested <= 0;
        const balanceUnknown = available === null;
        const insufficient = !balanceUnknown && !amountBad && available < requested;
        const approveBlocked = amountBad || balanceUnknown || insufficient;
        const details = Object.entries(request.payment_details ?? {}).filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '');

        return (
          <div key={request.request_id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 ring-1 ring-white/10">
            <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-6">
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="text-lg font-semibold">{request.vendor_name || 'Unknown vendor'}</h3>
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs text-amber-300 ring-1 ring-amber-500/30">Waiting</span>
                  <span className="text-xs text-foreground/50">#{String(request.request_id).slice(0, 8)}</span>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:flex sm:flex-wrap sm:gap-x-6">
                  <div><dt className="inline text-foreground/60">Amount: </dt><dd className="inline font-semibold text-emerald-400">{nprFromCents(request.requested_amount_cents)}</dd></div>
                  <div><dt className="inline text-foreground/60">Pay by: </dt><dd className="inline">{keyLabel(request.payment_method || 'not given')}</dd></div>
                  <div className="col-span-2 sm:col-span-1"><dt className="inline text-foreground/60">Asked on: </dt><dd className="inline">{formatKtmDate(request.created_at)}</dd></div>
                </dl>
              </div>

              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => {
                  // These fields are shared across rows; clear them so a reference or reason typed for one
                  // vendor can never be submitted against another vendor's payout.
                  setPaymentReference('');
                  setAdminNotes('');
                  setRejectionReason('');
                  setError('');
                  setExpandedId(isExpanded ? null : request.request_id);
                }}
                className="min-h-11 rounded-lg bg-white/10 px-5 text-sm font-medium transition-colors hover:bg-white/15"
              >
                {isExpanded ? 'Close' : 'Review'}
              </button>
            </div>

            {isExpanded && (
              <div className="space-y-6 border-t border-white/10 bg-white/[0.02] p-4 sm:p-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                    <div className="mb-1 text-xs text-foreground/60">Vendor balance available</div>
                    <div className="text-lg font-semibold text-emerald-400">{nprFromCents(balance?.pending_payout_cents)}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                    <div className="mb-1 text-xs text-foreground/60">Total delivered sales</div>
                    <div className="text-lg font-semibold">{nprFromCents(balance?.delivered_gmv_cents)}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                    <div className="mb-1 text-xs text-foreground/60">Platform fees</div>
                    <div className="text-lg font-semibold">{nprFromCents(balance?.platform_fees_cents)}</div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <h4 className="mb-3 text-sm font-medium">Where to send the money</h4>
                  {details.length === 0 ? (
                    <p className="text-sm text-amber-300">The vendor did not give payment details. Ask them before you pay.</p>
                  ) : (
                    <dl className="space-y-2 text-sm">
                      {details.map(([key, value]) => (
                        <div key={key} className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
                          <dt className="text-foreground/60">{keyLabel(key)}</dt>
                          <dd className="break-all font-mono">{String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>

                {(amountBad || balanceUnknown || insufficient) && (
                  <div role="alert" className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4">
                    <div className="flex gap-3">
                      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden />
                      <div>
                        <h4 className="font-medium text-amber-300">{amountBad ? 'The amount looks wrong' : balanceUnknown ? 'Balance not available' : 'Not enough balance'}</h4>
                        <p className="mt-1 text-sm text-amber-200/80">
                          {amountBad
                            ? 'This request has no valid amount, so it cannot be approved. You can reject it.'
                            : balanceUnknown
                              ? 'We could not read this vendor’s balance, so Approve is switched off. Refresh the page, or reject the request.'
                              : `The vendor has ${nprFromCents(available)} available but asked for ${nprFromCents(requested)}. Approve is switched off.`}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label htmlFor={`ref-${request.request_id}`} className="mb-2 block text-sm font-medium">Payment reference <span className="font-normal text-foreground/50">(optional)</span></label>
                    <input id={`ref-${request.request_id}`} type="text" value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="Transaction ID from the bank or wallet" className={fieldCls} disabled={isActioning} />
                  </div>

                  <div>
                    <label htmlFor={`notes-${request.request_id}`} className="mb-2 block text-sm font-medium">Note for your team <span className="font-normal text-foreground/50">(optional)</span></label>
                    <textarea id={`notes-${request.request_id}`} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Only admins can see this" rows={2} className={fieldCls} disabled={isActioning} />
                  </div>

                  <div>
                    <label htmlFor={`reason-${request.request_id}`} className="mb-2 block text-sm font-medium">
                      Reason for rejecting <span className="font-normal text-foreground/50">(only needed if you reject)</span>
                    </label>
                    <textarea id={`reason-${request.request_id}`} value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder="Tell the vendor why, in plain words" rows={3} className={fieldCls} disabled={isActioning} />
                    {rejectionReason && rejectionReason.trim().length < 10 && (
                      <p className="mt-1 text-xs text-red-400">Write at least 10 characters.</p>
                    )}
                  </div>

                  <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => handleReject(request)}
                      disabled={isActioning || !rejectionReason || rejectionReason.trim().length < 10}
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 font-medium text-red-300 transition-colors hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isActioning ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Working…</> : <><XCircle className="h-4 w-4" aria-hidden />Reject</>}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(request)}
                      disabled={isActioning || approveBlocked}
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isActioning ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Working…</> : <><CheckCircle className="h-4 w-4" aria-hidden />Approve payout</>}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
