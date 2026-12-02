'use client';

/**
 * Imperative replacement for window.confirm() (QA W-21): `if (!(await confirmAction({...}))) return;`
 * Mounts a one-off dialog, resolves when the user answers, and unmounts it. For existing handlers that already
 * `confirm(...)` in the middle of an async function, this is a drop-in change with no JSX edits.
 * New components should prefer the useConfirm() hook in ConfirmDialog.tsx.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import { ConfirmDialogView, type ConfirmOptions } from '@/components/admin/ConfirmDialog';

function open(opts: ConfirmOptions): Promise<{ ok: boolean; reason: string }> {
  return new Promise((resolve) => {
    // No document = running on the server or in a non-DOM test: refuse rather than silently approving a destructive action.
    if (typeof document === 'undefined') return resolve({ ok: false, reason: '' });

    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const close = (ok: boolean, reason: string) => {
      resolve({ ok, reason });
      // unmount after the click handler finishes
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
    };
    root.render(<ConfirmDialogView pending={{ ...opts, resolve: () => undefined }} onClose={close} />);
  });
}

/** true = the user pressed the confirm button. */
export async function confirmAction(opts: ConfirmOptions): Promise<boolean> {
  return (await open(opts)).ok;
}

/** the typed reason, or null when the user backed out. */
export async function askForReason(opts: ConfirmOptions & { reason: NonNullable<ConfirmOptions['reason']> }): Promise<string | null> {
  const r = await open(opts);
  return r.ok ? r.reason : null;
}
