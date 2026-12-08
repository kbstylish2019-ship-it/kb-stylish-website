'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { crm } from '@/components/admin/crm/ui';
import { crmMutate } from '@/lib/crm/client';
import { formatKtmDateTime, MAX_TAGS, normalizeTag } from '@/lib/crm/mapping';
import { useConfirm } from '@/components/admin/ConfirmDialog';

/** Internal staff notes. Never shown to the customer. */
export function NotesPanel({
  userId,
  notes,
}: {
  userId: string;
  notes: Array<{ id: string; body: string; authorName: string; createdAt: string | null }>;
}) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    const r = await crmMutate('crm_add_note_v1', { p_user_id: userId, p_body: body });
    setBusy(false);
    if (!r.ok) return void toast.error(r.message);
    setBody('');
    toast.success('Note saved');
    router.refresh();
  };

  const remove = async (id: string) => {
    if (!(await confirm({ title: 'Delete this note?', description: 'It will be removed for everyone on the team.', tone: 'danger', confirmLabel: 'Delete note' }))) return;
    const r = await crmMutate('crm_delete_note_v1', { p_note_id: id });
    if (!r.ok) return void toast.error(r.message);
    toast.success('Note deleted');
    router.refresh();
  };

  return (
    <section className={crm.card} aria-labelledby="notes-h">
      <h2 id="notes-h" className={crm.h2}>
        Staff notes
      </h2>
      <p className={crm.muted}>Private to the team — the customer never sees these.</p>
      <form onSubmit={add} className="mt-3 space-y-2">
        <label className="block">
          <span className="sr-only">New note</span>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="e.g. Prefers Sunita. Allergic to ammonia dye."
            className={`${crm.input} py-2`}
            data-testid="note-input"
          />
        </label>
        <button type="submit" disabled={busy || !body.trim()} className={crm.btnPrimary} data-testid="note-save">
          {busy ? 'Saving…' : 'Add note'}
        </button>
      </form>
      {notes.length === 0 ? (
        <p className={`${crm.muted} mt-3`}>No notes yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded-[10px] bg-[#F5F6F8] p-3">
              <p className="whitespace-pre-wrap break-words text-sm text-[#111827]">{n.body}</p>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs text-[#6B7280]">
                <span>
                  {n.authorName} · {formatKtmDateTime(n.createdAt)}
                </span>
                <button type="button" onClick={() => remove(n.id)} className="min-h-11 px-2 font-medium text-[#E53935] hover:underline">
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {confirmDialog}
    </section>
  );
}

/** Tag chips + add box. Saves the whole set on every change (replace semantics in crm_set_tags_v1). */
export function TagsEditor({ userId, tags, suggestions }: { userId: string; tags: string[]; suggestions: string[] }) {
  const router = useRouter();
  const [current, setCurrent] = useState(tags);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (next: string[]) => {
    setBusy(true);
    const before = current;
    setCurrent(next);
    const r = await crmMutate<{ tags?: string[] }>('crm_set_tags_v1', { p_user_id: userId, p_tags: next });
    setBusy(false);
    if (!r.ok) {
      setCurrent(before);
      return void toast.error(r.message);
    }
    router.refresh();
  };

  const add = (raw: string) => {
    const t = normalizeTag(raw);
    if (!t || current.includes(t)) return void setDraft('');
    if (current.length >= MAX_TAGS) return void toast.error(`A customer can have at most ${MAX_TAGS} tags`);
    setDraft('');
    void save([...current, t].sort());
  };

  const quick = suggestions.filter((s) => !current.includes(s)).slice(0, 6);

  return (
    <section className={crm.card} aria-labelledby="tags-h">
      <h2 id="tags-h" className={crm.h2}>
        Tags
      </h2>
      <div className="mt-2 flex flex-wrap gap-2" data-testid="tag-list">
        {current.length === 0 && <span className={crm.muted}>No tags yet.</span>}
        {current.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-[var(--kb-brand)]/5 py-0.5 pl-3 pr-1 text-sm font-medium text-[var(--kb-brand)]">
            {t}
            <button type="button" aria-label={`Remove tag ${t}`} disabled={busy} onClick={() => save(current.filter((x) => x !== t))} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--kb-brand)]/10">
              ×
            </button>
          </span>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add(draft);
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Add a tag</span>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={30} placeholder="Add a tag, e.g. VIP, bridal, wholesale" className={crm.input} data-testid="tag-input" />
        </label>
        <button type="submit" disabled={busy || !draft.trim()} className={crm.btnGhost}>
          Add
        </button>
      </form>
      {quick.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Suggested tags">
          {quick.map((s) => (
            <button key={s} type="button" disabled={busy} onClick={() => add(s)} className="min-h-8 rounded-full border border-dashed border-gray-300 px-2.5 text-xs text-[#6B7280] hover:border-[var(--kb-brand-blue)] hover:text-[var(--kb-brand-blue)]">
              + {s}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** One follow-up date per customer ("call back after her bridal trial"). Clearing the date removes it. */
export function FollowUpEditor({ userId, followUp }: { userId: string; followUp: { on: string; note: string | null } | null }) {
  const router = useRouter();
  const [on, setOn] = useState(followUp?.on ?? '');
  const [note, setNote] = useState(followUp?.note ?? '');
  const [busy, setBusy] = useState(false);

  const save = async (clear = false) => {
    setBusy(true);
    const r = await crmMutate('crm_set_follow_up_v1', { p_user_id: userId, p_follow_up_on: clear || !on ? null : on, p_note: clear ? null : note || null });
    setBusy(false);
    if (!r.ok) return void toast.error(r.message);
    if (clear || !on) {
      setOn('');
      setNote('');
    }
    toast.success(clear || !on ? 'Follow-up cleared' : 'Follow-up saved');
    router.refresh();
  };

  return (
    <section className={crm.card} aria-labelledby="fu-h">
      <h2 id="fu-h" className={crm.h2}>
        Follow-up
      </h2>
      <p className={crm.muted}>A reminder to call or message this customer. It shows on the Overview when it&apos;s due.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[170px_1fr]">
        <label>
          <span className="text-xs font-medium text-[#6B7280]">Date</span>
          <input type="date" value={on} onChange={(e) => setOn(e.target.value)} className={crm.input} data-testid="followup-date" />
        </label>
        <label>
          <span className="text-xs font-medium text-[#6B7280]">What for? (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Ask about bridal package" className={crm.input} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy || !on} onClick={() => save(false)} className={crm.btnPrimary} data-testid="followup-save">
          {busy ? 'Saving…' : 'Save follow-up'}
        </button>
        {followUp && (
          <button type="button" disabled={busy} onClick={() => save(true)} className={crm.btnGhost}>
            Clear
          </button>
        )}
      </div>
    </section>
  );
}
