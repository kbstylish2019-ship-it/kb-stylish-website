"use client";

import React, { useState } from "react";
import { Search, Store, CheckCircle, XCircle, Ban, DollarSign, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminVendorsListResponse } from "@/lib/apiClient";
import type { AdminVendor } from "@/lib/apiClientBrowser";
import { approveVendor, rejectVendor, reactivateVendor, updateVendorCommission, suspendVendor, activateVendor } from "@/lib/apiClientBrowser";
import VendorDetailsModal from "./VendorDetailsModal";
import { confirmAction, askForReason } from '@/components/admin/confirmAsync';
import { countOrDash, formatKtmDate, nprFromCents, toFiniteNumber } from '@/lib/admin/money';

interface VendorsPageClientProps {
  initialData: AdminVendorsListResponse;
  /** Real number of applications waiting, from its own query (the list below holds at most 100 vendors). */
  pendingTotal?: number | null;
}

type Tab = 'pending' | 'verified' | 'rejected' | 'all';

const STATUS_WORDS: Record<string, string> = { pending: 'Waiting', verified: 'Approved', rejected: 'Rejected' };

const btn = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50";

const pct = (rate: unknown) => `${Math.round((toFiniteNumber(rate) ?? 0) * 100)}%`;

export default function VendorsPageClient({ initialData, pendingTotal }: VendorsPageClientProps) {
  const [vendors, setVendors] = useState(initialData.vendors);
  const [searchQuery, setSearchQuery] = useState("");
  // Item 17 (2 Dec 2026): open on the waiting queue when there is one — that is the job this page exists for.
  const [tab, setTab] = useState<Tab>(initialData.vendors.some((v) => v.verification_status === 'pending') ? 'pending' : 'all');
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [selectedVendor, setSelectedVendor] = useState<AdminVendor | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  /** Best-effort email to the vendor. Never blocks: the approval/rejection has already been saved. */
  const sendVendorEmail = async (emailType: 'vendor_approved' | 'vendor_rejected', vendor: AdminVendor, extra: Record<string, unknown>) => {
    try {
      const { createBrowserClient } = await import('@supabase/ssr');
      const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
      const { data: vendorProfile } = await supabase
        .from('vendor_profiles')
        .select('contact_email, contact_name')
        .eq('user_id', vendor.user_id)
        .single();
      const recipientName = vendorProfile?.contact_name || vendor.display_name;
      await supabase.functions.invoke('send-email', {
        body: {
          email_type: emailType,
          recipient_email: vendorProfile?.contact_email || vendor.email,
          recipient_user_id: vendor.user_id,
          recipient_name: recipientName,
          reference_id: vendor.user_id,
          reference_type: 'vendor_application',
          template_data: { vendorName: recipientName, businessName: vendor.business_name, ...extra },
        },
      });
    } catch (emailError) {
      console.error(`[Admin] Failed to send ${emailType} email:`, emailError);
    }
  };

  const handleApprove = async (vendor: AdminVendor) => {
    const notes = await askForReason({ title: `Approve ${vendor.business_name}?`, description: 'They will be able to sell on the platform straight away.', confirmLabel: 'Approve', reason: { label: 'Note for your team (optional)', minLength: 0 } });
    if (notes === null) return;

    setIsLoading(true);
    const result = await approveVendor(vendor.user_id, notes || undefined);
    if (result?.success) {
      setVendors(prev => prev.map(v => v.user_id === vendor.user_id ? { ...v, verification_status: 'verified' as const } : v));
      showToast(`${vendor.business_name} approved`, 'success');
      await sendVendorEmail('vendor_approved', vendor, { dashboardUrl: 'https://kbstylish.com.np/vendor/dashboard' });
    } else {
      showToast(result?.message || 'Could not approve this vendor. Please try again.', 'error');
    }
    setIsLoading(false);
  };

  const handleReject = async (vendor: AdminVendor) => {
    // Item 17: the reason used to be optional, so vendors got a rejection email saying nothing. It is required now.
    const reason = await askForReason({
      title: `Reject ${vendor.business_name}?`,
      description: 'The vendor will be emailed this reason, so write it in plain words.',
      tone: 'danger',
      confirmLabel: 'Reject',
      reason: { label: 'Why is this application rejected?', placeholder: 'e.g. The PAN certificate photo is blurry', minLength: 5 },
    });
    if (reason === null) return;

    setIsLoading(true);
    const result = await rejectVendor(vendor.user_id, reason || undefined);
    if (result?.success) {
      setVendors(prev => prev.map(v => v.user_id === vendor.user_id ? { ...v, verification_status: 'rejected' as const } : v));
      showToast(`${vendor.business_name} rejected`, 'success');
      await sendVendorEmail('vendor_rejected', vendor, { reason: reason || null, canReapply: true });
    } else {
      showToast(result?.message || 'Could not reject this vendor. Please try again.', 'error');
    }
    setIsLoading(false);
  };

  // "Ask for more info": there is no "info requested" status in the database, so rather than invent one this opens an
  // email to the vendor with a ready-to-edit message. The application stays Waiting until the vendor replies.
  const handleRequestInfo = (vendor: AdminVendor) => {
    if (!vendor.email) {
      showToast('This vendor has no email address on file.', 'error');
      return;
    }
    const subject = `KB Stylish: more information needed for ${vendor.business_name}`;
    const body = `Hello ${vendor.display_name || ''},\n\nThank you for applying to sell on KB Stylish. Before we can approve ${vendor.business_name} we need:\n\n- \n\nPlease reply to this email with the details.\n\nThank you,\nKB Stylish team`;
    window.location.href = `mailto:${vendor.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleUpdateCommission = async (vendor: AdminVendor) => {
    const currentRate = pct(vendor.commission_rate).replace('%', '');
    const newRateStr = await askForReason({
      title: `Update commission for ${vendor.business_name}?`,
      description: `Current rate: ${currentRate}%`,
      confirmLabel: 'Update',
      reason: { label: 'New rate in percent (0 to 100)', placeholder: currentRate, minLength: 1 },
    });
    if (newRateStr === null) return;

    const newRatePercent = parseFloat(newRateStr);
    if (isNaN(newRatePercent) || newRatePercent < 0 || newRatePercent > 100) {
      showToast('Invalid rate. Must be between 0 and 100', 'error');
      return;
    }
    const newRateDecimal = newRatePercent / 100;

    setIsLoading(true);
    const result = await updateVendorCommission(vendor.user_id, newRateDecimal);
    if (result?.success) {
      setVendors(prev => prev.map(v => v.user_id === vendor.user_id ? { ...v, commission_rate: newRateDecimal } : v));
      showToast(`Commission updated to ${newRatePercent}%`, 'success');
    } else {
      showToast(result?.message || 'Failed to update commission', 'error');
    }
    setIsLoading(false);
  };

  const handleSuspend = async (vendor: AdminVendor) => {
    if (vendor.pending_orders > 0) {
      const confirmSuspend = await confirmAction({
        title: `${vendor.business_name} has ${vendor.pending_orders} pending order(s)!`,
        description:
          `Suspending will:\n` +
          `- Ban the vendor account\n` +
          `- Deactivate all ${vendor.active_products} active products\n` +
          `- Pending orders may need manual handling`,
        tone: 'danger',
        confirmLabel: 'Continue with suspension',
      });
      if (!confirmSuspend) return;
    }

    const reason = await askForReason({
      title: `Suspend ${vendor.business_name}?`,
      description: `This will deactivate ${vendor.active_products} product(s).`,
      tone: 'danger',
      confirmLabel: 'Suspend',
      reason: { label: 'Reason for suspension (optional)', minLength: 0 },
    });
    if (reason === null) return;

    setIsLoading(true);
    const result = await suspendVendor(vendor.user_id, reason || undefined);
    if (result?.success) {
      setVendors(prev => prev.map(v => v.user_id === vendor.user_id ? { ...v, banned_until: 'infinity', active_products: 0 } : v));
      showToast(`${vendor.business_name} suspended (${result.products_deactivated} products deactivated)`, 'success');
    } else {
      showToast(result?.message || 'Failed to suspend vendor', 'error');
    }
    setIsLoading(false);
  };

  const handleActivate = async (vendor: AdminVendor) => {
    if (!(await confirmAction({ title: `Activate ${vendor.business_name}?`, description: 'Note: products remain inactive and must be reactivated by the vendor.', confirmLabel: 'Activate' }))) {
      return;
    }
    setIsLoading(true);
    const result = await activateVendor(vendor.user_id);
    if (result?.success) {
      setVendors(prev => prev.map(v => v.user_id === vendor.user_id ? { ...v, banned_until: undefined } : v));
      showToast(`${vendor.business_name} activated`, 'success');
    } else {
      showToast(result?.message || 'Failed to activate vendor', 'error');
    }
    setIsLoading(false);
  };

  const handleReactivate = async (vendor: AdminVendor) => {
    const notes = await askForReason({
      title: `Reactivate ${vendor.business_name}?`,
      description:
        `This will:\n` +
        `- Change status from rejected → verified\n` +
        `- Restore vendor role\n` +
        `- Reactivate ALL products (${vendor.total_products} products)`,
      confirmLabel: 'Reactivate',
      reason: { label: 'Note for your team (optional)', minLength: 0 },
    });
    if (notes === null) return;

    setIsLoading(true);
    const result = await reactivateVendor(vendor.user_id, notes || undefined);
    if (result?.success) {
      setVendors(prev => prev.map(v => v.user_id === vendor.user_id ? { ...v, verification_status: 'verified' as const, active_products: vendor.total_products } : v));
      showToast(`${vendor.business_name} reactivated! ${result.products_reactivated || 0} products restored`, 'success');
    } else {
      showToast(result?.message || 'Failed to reactivate vendor', 'error');
    }
    setIsLoading(false);
  };

  // Counts. "Waiting" prefers the real total from its own query so it matches what is actually in the queue.
  const loadedPending = vendors.filter(v => v.verification_status === 'pending').length;
  const waitingCount = typeof pendingTotal === 'number' && pendingTotal >= loadedPending ? pendingTotal : loadedPending;
  const verifiedCount = vendors.filter(v => v.verification_status === 'verified').length;
  const rejectedCount = vendors.filter(v => v.verification_status === 'rejected').length;
  const totalKnown = toFiniteNumber(initialData.total);
  const notAllLoaded = totalKnown !== null && totalKnown > vendors.length;

  const q = searchQuery.trim().toLowerCase();
  const filteredVendors = vendors
    .filter(v => {
      if (q && !((v.business_name || '').toLowerCase().includes(q) || (v.display_name || '').toLowerCase().includes(q) || (v.email || '').toLowerCase().includes(q))) return false;
      return tab === 'all' || v.verification_status === tab;
    })
    // Waiting applications first, oldest first (first come, first served); everyone else newest first.
    .sort((a, b) => {
      const ap = a.verification_status === 'pending', bp = b.verification_status === 'pending';
      if (ap !== bp) return ap ? -1 : 1;
      const at = new Date(a.created_at).getTime() || 0, bt = new Date(b.created_at).getTime() || 0;
      return ap ? at - bt : bt - at;
    });

  const tabs: Array<{ id: Tab; label: string; count: number }> = [
    { id: 'pending', label: 'Waiting', count: waitingCount },
    { id: 'verified', label: 'Approved', count: verifiedCount },
    { id: 'rejected', label: 'Rejected', count: rejectedCount },
    { id: 'all', label: 'All', count: vendors.length },
  ];

  const StatusBadge = ({ vendor }: { vendor: AdminVendor }) => {
    const isSuspended = vendor.banned_until && vendor.banned_until !== 'null';
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        <span className={cn(
          "inline-flex items-center rounded-full px-2 py-0.5 text-xs ring-1",
          vendor.verification_status === 'verified' ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
            : vendor.verification_status === 'pending' ? "bg-amber-50 text-amber-700 ring-amber-200"
            : "bg-red-50 text-red-700 ring-red-200"
        )}>
          {STATUS_WORDS[vendor.verification_status] ?? vendor.verification_status}
        </span>
        {isSuspended && <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700 ring-1 ring-red-200">Suspended</span>}
      </span>
    );
  };

  const RowActions = ({ vendor }: { vendor: AdminVendor }) => {
    const isSuspended = vendor.banned_until && vendor.banned_until !== 'null';
    return (
      <div className="flex flex-wrap items-center gap-2 md:justify-end">
        <button onClick={() => setSelectedVendor(vendor)} className={btn} title="See the application and documents">
          <Eye className="h-4 w-4 text-[var(--kb-brand-blue)]" aria-hidden />
          <span>{vendor.verification_status === 'pending' ? 'Review' : 'Details'}</span>
        </button>

        {vendor.verification_status === 'pending' && (
          <>
            <button onClick={() => handleApprove(vendor)} className={btn} disabled={isLoading}>
              <CheckCircle className="h-4 w-4 text-emerald-600" aria-hidden /><span>Approve</span>
            </button>
            <button onClick={() => handleReject(vendor)} className={btn} disabled={isLoading}>
              <XCircle className="h-4 w-4 text-red-600" aria-hidden /><span>Reject</span>
            </button>
          </>
        )}

        {vendor.verification_status === 'rejected' && (
          <button onClick={() => handleReactivate(vendor)} className={btn} disabled={isLoading}>
            <CheckCircle className="h-4 w-4 text-[var(--kb-brand-blue)]" aria-hidden /><span>Reactivate</span>
          </button>
        )}

        {/* W-AD2 (2 Dec 2026): "no way to undo an approval" — Suspend (suspend_vendor RPC: bans the login and
            deactivates every product, with confirm + reason) is the safe undo, so every row action carries a visible
            text label. reject_vendor on a verified vendor would revoke the role but leave products listed. */}
        {vendor.verification_status === 'verified' && (
          <>
            <button onClick={() => handleUpdateCommission(vendor)} className={btn} disabled={isLoading}>
              <DollarSign className="h-4 w-4 text-[var(--kb-gold-bright)]" aria-hidden /><span>Commission</span>
            </button>
            {isSuspended ? (
              <button onClick={() => handleActivate(vendor)} className={btn} disabled={isLoading}>
                <CheckCircle className="h-4 w-4 text-emerald-600" aria-hidden /><span>Activate</span>
              </button>
            ) : (
              <button onClick={() => handleSuspend(vendor)} className={btn} disabled={isLoading}>
                <Ban className="h-4 w-4 text-red-600" aria-hidden /><span>Suspend</span>
              </button>
            )}
          </>
        )}
      </div>
    );
  };

  const emptyMessage = q
    ? 'No vendor matches your search.'
    : tab === 'pending' ? 'No applications are waiting. You are all caught up.'
    : tab === 'verified' ? 'No approved vendors yet.'
    : tab === 'rejected' ? 'No rejected applications.'
    : 'No vendors yet.';

  return (
    <>
      <div className="space-y-5">
        {toast && (
          <div
            role="status"
            className={cn(
              "fixed left-4 right-4 top-4 z-50 rounded-xl border px-4 py-3 shadow-lg sm:left-auto sm:max-w-sm",
              toast.type === 'success' ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"
            )}
          >
            {toast.message}
          </div>
        )}

        <p className="text-sm text-gray-600">
          New sellers apply here. Open <strong>Review</strong> to check their documents, then approve or reject. If a rejection needs a reason, the vendor is emailed it.
        </p>

        {/* Status tabs — the waiting queue first */}
        <div role="tablist" aria-label="Filter vendors by status" className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1 sm:inline-grid sm:w-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "min-h-11 rounded-lg px-2 text-sm font-medium transition-colors sm:px-4",
                tab === t.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
              )}
            >
              {t.label} <span className={cn("ml-0.5 text-xs", t.id === 'pending' && t.count > 0 ? "font-semibold text-amber-600" : "text-gray-400")}>{countOrDash(t.count)}</span>
            </button>
          ))}
        </div>

        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by shop name, owner or email"
            aria-label="Search vendors"
            className="min-h-11 w-full rounded-xl border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm ring-1 ring-gray-100 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[var(--kb-brand-blue)]"
          />
        </div>

        {notAllLoaded && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
            Showing the first {vendors.length} of {countOrDash(totalKnown)} vendors (every waiting application is included). Search covers these only.
          </p>
        )}

        {filteredVendors.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-12 text-center ring-1 ring-gray-100">
            <div className="rounded-full bg-gray-100 p-4"><Store className="h-8 w-8 text-gray-400" aria-hidden /></div>
            <p className="font-medium text-gray-700">{emptyMessage}</p>
            {tab !== 'all' && !q && vendors.length > 0 && (
              <button onClick={() => setTab('all')} className={btn}>Show all vendors</button>
            )}
          </div>
        ) : (
          <>
            {/* Phone: one card per vendor, no sideways scrolling */}
            <ul className="space-y-3 md:hidden">
              {filteredVendors.map((vendor) => (
                <li key={vendor.user_id} className="rounded-2xl border border-gray-200 bg-white p-4 ring-1 ring-gray-100 shadow-sm">
                  <div className="flex items-start gap-3">
                    {vendor.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={vendor.avatar_url} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-gray-200" />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-100 ring-1 ring-gray-200"><Store className="h-5 w-5 text-gray-400" aria-hidden /></div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-gray-900">{vendor.business_name}</div>
                      <div className="truncate text-xs text-gray-500">{vendor.display_name} · {vendor.email}</div>
                      <div className="mt-1.5"><StatusBadge vendor={vendor} /></div>
                    </div>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-gray-600">
                    <div><dt className="inline text-gray-500">Applied: </dt><dd className="inline">{formatKtmDate(vendor.created_at)}</dd></div>
                    <div><dt className="inline text-gray-500">Commission: </dt><dd className="inline">{pct(vendor.commission_rate)}</dd></div>
                    {vendor.verification_status === 'verified' && (
                      <>
                        <div><dt className="inline text-gray-500">Products: </dt><dd className="inline">{countOrDash(vendor.active_products)} / {countOrDash(vendor.total_products)}</dd></div>
                        <div><dt className="inline text-gray-500">Sales: </dt><dd className="inline">{nprFromCents(vendor.total_revenue_cents)}</dd></div>
                      </>
                    )}
                  </dl>
                  <div className="mt-3"><RowActions vendor={vendor} /></div>
                </li>
              ))}
            </ul>

            {/* Tablet / desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-gray-200 ring-1 ring-gray-100 shadow-sm md:block">
              <div className="max-w-full overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                      <th className="w-12 px-4 py-3"></th>
                      <th className="px-4 py-3">Business</th>
                      <th className="px-4 py-3">Owner</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Products</th>
                      <th className="px-4 py-3">Sales</th>
                      <th className="px-4 py-3">Commission</th>
                      <th className="px-4 py-3">Applied</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVendors.map((vendor, idx) => (
                      <tr key={vendor.user_id} className={cn(idx % 2 === 1 ? "bg-gray-50" : "bg-white")}>
                        <td className="px-4 py-3">
                          {vendor.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={vendor.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover ring-1 ring-gray-200" />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 ring-1 ring-gray-200"><Store className="h-5 w-5 text-gray-400" aria-hidden /></div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-900">{vendor.business_name}</div>
                          {vendor.business_type && <div className="text-xs capitalize text-gray-500">{vendor.business_type}</div>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 text-gray-900">
                            <span>{vendor.display_name}</span>
                            {vendor.is_verified && <CheckCircle className="h-3 w-3 text-[var(--kb-brand-blue)]" aria-hidden />}
                          </div>
                          <div className="text-xs text-gray-500">{vendor.email}</div>
                        </td>
                        <td className="px-4 py-3"><StatusBadge vendor={vendor} /></td>
                        <td className="px-4 py-3">
                          <div className="text-gray-700">{countOrDash(vendor.active_products)} / {countOrDash(vendor.total_products)}</div>
                          <div className="text-xs text-gray-500">active</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-gray-700">{nprFromCents(vendor.total_revenue_cents)}</div>
                          <div className="text-xs text-gray-500">{countOrDash(vendor.total_orders)} orders</div>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{pct(vendor.commission_rate)}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">{formatKtmDate(vendor.created_at)}</td>
                        <td className="px-4 py-3"><RowActions vendor={vendor} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        <div className="text-center text-sm text-gray-500">
          Showing {filteredVendors.length} of {vendors.length} loaded vendors
        </div>
      </div>

      {selectedVendor && (
        <VendorDetailsModal
          vendor={{
            user_id: selectedVendor.user_id,
            business_name: selectedVendor.business_name,
            business_type: selectedVendor.business_type,
            verification_status: selectedVendor.verification_status,
            created_at: selectedVendor.created_at,
          }}
          onClose={() => setSelectedVendor(null)}
          onApprove={() => {
            handleApprove(selectedVendor);
            setSelectedVendor(null);
          }}
          onReject={() => {
            handleReject(selectedVendor);
            setSelectedVendor(null);
          }}
          onRequestInfo={() => handleRequestInfo(selectedVendor)}
        />
      )}
    </>
  );
}
