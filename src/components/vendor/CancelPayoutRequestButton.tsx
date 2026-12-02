"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { cancelPayoutRequest } from "@/actions/vendor/payouts";

/**
 * Lets a vendor withdraw a payout request that is still waiting for approval.
 * (2 Dec 2026, item 11-vendor) cancelPayoutRequest existed but nothing in the UI called it, so a vendor who
 * picked the wrong account number had no way to fix it. Asks first; the server only cancels while still pending.
 */
export default function CancelPayoutRequestButton({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const res = await cancelPayoutRequest(requestId);
      if (res.success) {
        toast.success("Request cancelled");
        router.refresh();
      } else {
        toast.error(res.message || "Could not cancel the request");
      }
    } catch {
      toast.error("Could not cancel the request. Please try again.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="min-h-[36px] rounded-lg px-2 text-xs font-medium text-red-600 hover:bg-red-50"
      >
        Cancel request
      </button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-gray-600">Cancel this request?</span>
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="min-h-[36px] rounded-lg bg-red-600 px-3 font-medium text-white hover:bg-red-700 disabled:opacity-50"
      >
        {busy ? "Cancelling..." : "Yes, cancel"}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        disabled={busy}
        className="min-h-[36px] rounded-lg px-2 font-medium text-gray-700 hover:bg-gray-100"
      >
        Keep it
      </button>
    </span>
  );
}
