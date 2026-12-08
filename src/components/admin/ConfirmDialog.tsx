'use client';

/**
 * Replaces window.confirm() / alert() in the admin, vendor and stylist areas (QA W-21, 2 Dec 2026).
 *
 * The browser's native confirm() is blocked or silently dismissed in some in-app browsers (Facebook/Instagram
 * webviews are how many of our customers and staff open the site), looks like a scam warning on a phone, and
 * cannot be styled or tested. This is a small accessible dialog on @radix-ui/react-dialog (already a dependency).
 *
 * Usage inside a client component:
 *   const [confirm, confirmDialog] = useConfirm();
 *   if (!(await confirm({ title: 'Delete branch?', description: '…', tone: 'danger', confirmLabel: 'Delete' }))) return;
 *   …
 *   return (<>… {confirmDialog}</>);
 * Pass `reason` to also collect text (returns the text, or null when cancelled).
 */

import React, { useCallback, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';

export interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  /** When set, shows a text box and disables the confirm button until `minLength` characters are typed. */
  reason?: { label: string; placeholder?: string; minLength?: number };
}

interface Pending extends ConfirmOptions {
  resolve: (value: { ok: boolean; reason: string }) => void;
}

export function ConfirmDialogView({
  pending,
  onClose,
}: {
  pending: Pending | null;
  onClose: (ok: boolean, reason: string) => void;
}) {
  const [text, setText] = useState('');
  const open = pending !== null;
  const min = pending?.reason?.minLength ?? 0;
  const canConfirm = !pending?.reason || text.trim().length >= min;
  const danger = pending?.tone === 'danger';

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          onClose(false, '');
          setText('');
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/50" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[101] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-white p-5 shadow-xl focus:outline-none"
          data-testid="confirm-dialog"
        >
          <Dialog.Title className="text-lg font-semibold text-[#111827]">{pending?.title}</Dialog.Title>
          <Dialog.Description asChild>
            <div className="mt-2 whitespace-pre-line text-sm text-[#6B7280]">{pending?.description ?? " "}</div>
          </Dialog.Description>

          {pending?.reason && (
            <label className="mt-4 block">
              <span className="text-sm font-medium text-[#111827]">{pending.reason.label}</span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
                placeholder={pending.reason.placeholder}
                className="mt-1 w-full rounded-[10px] border border-gray-300 px-3 py-2 text-sm focus:border-[var(--kb-brand-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--kb-brand-blue)]/30"
                data-testid="confirm-reason"
              />
            </label>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                onClose(false, '');
                setText('');
              }}
              className="min-h-11 rounded-[10px] border border-gray-300 bg-white px-4 text-sm font-semibold text-[#111827] hover:bg-gray-50"
            >
              {pending?.cancelLabel ?? 'Go back'}
            </button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={() => {
                onClose(true, text.trim());
                setText('');
              }}
              className={`min-h-11 rounded-[10px] px-4 text-sm font-semibold text-white disabled:opacity-50 ${
                danger ? 'bg-[#E53935] hover:bg-[#c62f2c]' : 'bg-[var(--kb-brand)] hover:bg-[var(--kb-brand-deep)]'
              }`}
              data-testid="confirm-ok"
            >
              {pending?.confirmLabel ?? 'Confirm'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function useConfirm(): [
  (opts: ConfirmOptions) => Promise<boolean>,
  React.ReactElement,
  (opts: ConfirmOptions & { reason: NonNullable<ConfirmOptions['reason']> }) => Promise<string | null>,
] {
  const [pending, setPending] = useState<Pending | null>(null);
  const ref = useRef<Pending | null>(null);

  const ask = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<{ ok: boolean; reason: string }>((resolve) => {
        // A second request while one is open cancels the first, so no promise is left dangling.
        ref.current?.resolve({ ok: false, reason: '' });
        const p: Pending = { ...opts, resolve };
        ref.current = p;
        setPending(p);
      }),
    []
  );

  const confirm = useCallback((opts: ConfirmOptions) => ask(opts).then((r) => r.ok), [ask]);
  const askReason = useCallback(
    (opts: ConfirmOptions & { reason: NonNullable<ConfirmOptions['reason']> }) =>
      ask(opts).then((r) => (r.ok ? r.reason : null)),
    [ask]
  );

  const element = (
    <ConfirmDialogView
      pending={pending}
      onClose={(ok, reason) => {
        ref.current?.resolve({ ok, reason });
        ref.current = null;
        setPending(null);
      }}
    />
  );
  return [confirm, element, askReason];
}
