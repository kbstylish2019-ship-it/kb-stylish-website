'use client';

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  BANNER_COLUMNS,
  DESTINATION_KEYS,
  HOME_DESTINATIONS,
  POPUP_COLUMNS,
  checkHomeMedia,
  uploadHomeMedia,
  type HomeBannerRow,
  type HomeDestination,
  type HomePopupRow,
} from "@/lib/homeContent";

/**
 * /admin/home-content: the home offer popup and the banner carousel shown by the website and the app.
 * Writes go straight to Supabase with the admin's session; RLS (user_has_role 'admin') is the real guard,
 * so a non-admin who reached this form would get a permission error, not a change.
 */
export default function HomeContentAdmin({
  initialPopup,
  initialBanners,
}: {
  initialPopup: HomePopupRow | null;
  initialBanners: HomeBannerRow[];
}) {
  const supabase = useMemo(() => createClient(), []);
  return (
    <div className="space-y-10">
      <PopupForm supabase={supabase} initial={initialPopup} />
      <BannerManager supabase={supabase} initial={initialBanners} />
    </div>
  );
}

type Client = ReturnType<typeof createClient>;

const field = "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[var(--kb-brand-blue)] focus:outline-none";
const primaryBtn = "rounded-lg bg-[var(--kb-brand-blue)] px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blue-dark disabled:opacity-50";

function DestinationSelect({ id, value, onChange }: { id: string; value: HomeDestination; onChange: (v: HomeDestination) => void }) {
  return (
    <select id={id} className={field} value={value} onChange={(e) => onChange(e.target.value as HomeDestination)}>
      {DESTINATION_KEYS.map((k) => (
        <option key={k} value={k}>
          {HOME_DESTINATIONS[k].label}
        </option>
      ))}
    </select>
  );
}

function Status({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p role="status" className={msg.ok ? "text-sm text-green-700" : "text-sm text-red-600"}>
      {msg.text}
    </p>
  );
}

/* ----------------------------------------------------------------- popup */

function PopupForm({ supabase, initial }: { supabase: Client; initial: HomePopupRow | null }) {
  const [id, setId] = useState(initial?.id ?? null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [cta, setCta] = useState(initial?.cta_text ?? "Book now");
  const [route, setRoute] = useState<HomeDestination>(initial?.action_route ?? "book");
  const [active, setActive] = useState(initial?.is_active ?? false);
  const [image, setImage] = useState<string | null>(initial?.image_url ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const problem =
    title.trim().length === 0 ? "Title is required." :
    title.length > 80 ? "Title must be 80 characters or fewer." :
    body.length > 240 ? "Body must be 240 characters or fewer." :
    cta.trim().length === 0 ? "Button text is required." :
    cta.length > 30 ? "Button text must be 30 characters or fewer." : null;

  async function onImage(file: File | undefined) {
    if (!file) return;
    const bad = checkHomeMedia(file);
    if (bad) return setMsg({ ok: false, text: bad });
    setBusy(true);
    try {
      setImage(await uploadHomeMedia(supabase, file, "popup"));
      setMsg({ ok: true, text: "Image uploaded. Save to publish it." });
    } catch (e) {
      setMsg({ ok: false, text: `Upload failed: ${(e as Error).message}` });
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (problem) return setMsg({ ok: false, text: problem });
    setBusy(true);
    const row = { title: title.trim(), body: body.trim(), cta_text: cta.trim(), action_route: route, is_active: active, image_url: image };
    const q = id
      ? supabase.from("home_popup").update(row).eq("id", id).select(POPUP_COLUMNS).single()
      : supabase.from("home_popup").insert(row).select(POPUP_COLUMNS).single();
    const { data, error } = await q;
    setBusy(false);
    if (error) return setMsg({ ok: false, text: `Not saved: ${error.message}` });
    setId((data as HomePopupRow).id);
    setMsg({ ok: true, text: active ? "Saved. Customers see it on their next visit of the day." : "Saved. The popup is off." });
  }

  return (
    <section aria-labelledby="popup-h" className="rounded-2xl border border-gray-200 bg-white p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="popup-h" className="text-lg font-semibold text-gray-900">Offer popup</h2>
          <p className="mt-1 text-sm text-gray-600">Shown once a day on the home page of the website and the app.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-800">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4" />
          Popup on
        </label>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-gray-700 sm:col-span-2">
          Title
          <input className={field} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-gray-700">
            Body text
            <textarea className={field} rows={3} value={body} maxLength={240} onChange={(e) => setBody(e.target.value)} />
          </label>
          <span className="text-xs text-gray-500">{body.length}/240</span>
        </div>
        <label className="block text-sm font-medium text-gray-700">
          Button text
          <input className={field} value={cta} maxLength={30} onChange={(e) => setCta(e.target.value)} />
        </label>
        <label className="block text-sm font-medium text-gray-700" htmlFor="popup-dest">
          Button opens
          <DestinationSelect id="popup-dest" value={route} onChange={setRoute} />
        </label>
        <div className="sm:col-span-2">
          <span className="block text-sm font-medium text-gray-700">Image (optional)</span>
          {image ? (
            <div className="mt-2 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt="Popup image" className="h-20 w-28 rounded-lg object-cover" />
              <button type="button" className="text-sm text-red-600 hover:underline" onClick={() => setImage(null)}>
                Remove image
              </button>
            </div>
          ) : null}
          <input
            aria-label="Upload popup image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="mt-2 block text-sm"
            disabled={busy}
            onChange={(e) => onImage(e.target.files?.[0])}
          />
          <p className="mt-1 text-xs text-gray-500">JPG, PNG or WebP, up to 5 MB. Never use a photo of a person without their consent.</p>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-4">
        <button type="button" className={primaryBtn} disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Save popup"}
        </button>
        <Status msg={msg} />
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- banners */

function BannerManager({ supabase, initial }: { supabase: Client; initial: HomeBannerRow[] }) {
  const [banners, setBanners] = useState<HomeBannerRow[]>(() => [...initial].sort((a, b) => a.sort_order - b.sort_order));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function patch(id: string, change: Partial<HomeBannerRow>) {
    const before = banners;
    setBanners((bs) => bs.map((b) => (b.id === id ? { ...b, ...change } : b)));
    const { error } = await supabase.from("home_banners").update(change).eq("id", id);
    if (error) {
      setBanners(before);
      setMsg({ ok: false, text: `Not saved: ${error.message}` });
    } else setMsg({ ok: true, text: "Saved." });
  }

  async function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= banners.length) return;
    const before = banners;
    const next = [...banners];
    [next[index], next[j]] = [next[j], next[index]];
    const renumbered = next.map((b, i) => ({ ...b, sort_order: i + 1 }));
    setBanners(renumbered);
    const results = await Promise.all(
      [renumbered[index], renumbered[j]].map((b) => supabase.from("home_banners").update({ sort_order: b.sort_order }).eq("id", b.id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      setBanners(before);
      setMsg({ ok: false, text: `Order not saved: ${failed.error.message}` });
    } else setMsg({ ok: true, text: "Order saved." });
  }

  async function remove(b: HomeBannerRow) {
    if (!window.confirm(`Delete the banner "${b.label}"?`)) return;
    const { error } = await supabase.from("home_banners").delete().eq("id", b.id);
    if (error) return setMsg({ ok: false, text: `Not deleted: ${error.message}` });
    setBanners((bs) => bs.filter((x) => x.id !== b.id));
    setMsg({ ok: true, text: "Banner deleted." });
  }

  async function add(input: { label: string; route: HomeDestination; phone: File; desktop: File | null }) {
    setBusy(true);
    try {
      const image_url = await uploadHomeMedia(supabase, input.phone, "banners");
      const image_url_desktop = input.desktop ? await uploadHomeMedia(supabase, input.desktop, "banners") : null;
      const sort_order = banners.reduce((m, b) => Math.max(m, b.sort_order), 0) + 1;
      const { data, error } = await supabase
        .from("home_banners")
        .insert({ image_url, image_url_desktop, label: input.label, action_route: input.route, sort_order, is_active: true })
        .select(BANNER_COLUMNS)
        .single();
      if (error) throw error;
      setBanners((bs) => [...bs, data as HomeBannerRow]);
      setMsg({ ok: true, text: "Banner added and live." });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: `Not added: ${(e as Error).message}` });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const liveCount = banners.filter((b) => b.is_active).length;

  return (
    <section aria-labelledby="banners-h" className="rounded-2xl border border-gray-200 bg-white p-6">
      <h2 id="banners-h" className="text-lg font-semibold text-gray-900">Home banners</h2>
      <p className="mt-1 text-sm text-gray-600">
        {liveCount === 0
          ? "No banner is live, so the website and the app show their built-in banner set."
          : `${liveCount} live banner${liveCount === 1 ? "" : "s"}, shown in this order. They replace the built-in set.`}
      </p>

      <ul className="mt-5 space-y-3">
        {banners.map((b, i) => (
          <li key={b.id} data-testid="banner-row" className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.image_url} alt="" className="h-16 w-28 rounded-md object-cover" />
            <input
              aria-label="Banner label"
              className={`${field} mt-0 min-w-[12rem] flex-1`}
              defaultValue={b.label}
              maxLength={120}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== b.label) patch(b.id, { label: v });
              }}
            />
            <div className="w-44">
              <DestinationSelect id={`dest-${b.id}`} value={b.action_route} onChange={(v) => patch(b.id, { action_route: v })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={b.is_active} onChange={(e) => patch(b.id, { is_active: e.target.checked })} />
              Live
            </label>
            <div className="flex gap-1">
              <button type="button" aria-label={`Move ${b.label} up`} disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-2 hover:bg-gray-100 disabled:opacity-30">
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" aria-label={`Move ${b.label} down`} disabled={i === banners.length - 1} onClick={() => move(i, 1)} className="rounded p-2 hover:bg-gray-100 disabled:opacity-30">
                <ArrowDown className="h-4 w-4" />
              </button>
              <button type="button" aria-label={`Delete ${b.label}`} onClick={() => remove(b)} className="rounded p-2 text-red-600 hover:bg-red-50">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <AddBanner busy={busy} onAdd={add} onError={(text) => setMsg({ ok: false, text })} />
      <div className="mt-3">
        <Status msg={msg} />
      </div>
    </section>
  );
}

function AddBanner({
  busy,
  onAdd,
  onError,
}: {
  busy: boolean;
  onAdd: (i: { label: string; route: HomeDestination; phone: File; desktop: File | null }) => Promise<boolean>;
  onError: (text: string) => void;
}) {
  const [label, setLabel] = useState("");
  const [route, setRoute] = useState<HomeDestination>("book");
  const [phone, setPhone] = useState<File | null>(null);
  const [desktop, setDesktop] = useState<File | null>(null);
  const [formKey, setFormKey] = useState(0);

  async function submit() {
    if (!label.trim()) return onError("Give the banner a label (read aloud by screen readers).");
    if (!phone) return onError("Choose the phone image (9:5, e.g. 1080×600).");
    const bad = checkHomeMedia(phone) ?? (desktop ? checkHomeMedia(desktop) : null);
    if (bad) return onError(bad);
    if (await onAdd({ label: label.trim(), route, phone, desktop })) {
      setLabel("");
      setPhone(null);
      setDesktop(null);
      setFormKey((k) => k + 1);
    }
  }

  return (
    <div key={formKey} className="mt-6 rounded-xl bg-gray-50 p-4">
      <h3 className="text-sm font-semibold text-gray-900">Add a banner</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-gray-700">
          Label
          <input className={field} value={label} maxLength={120} onChange={(e) => setLabel(e.target.value)} />
        </label>
        <label className="block text-sm text-gray-700" htmlFor="new-banner-dest">
          Opens
          <DestinationSelect id="new-banner-dest" value={route} onChange={setRoute} />
        </label>
        <label className="block text-sm text-gray-700">
          Phone image (9:5, required)
          <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-sm" onChange={(e) => setPhone(e.target.files?.[0] ?? null)} />
        </label>
        <label className="block text-sm text-gray-700">
          Desktop image (3:1, optional)
          <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-sm" onChange={(e) => setDesktop(e.target.files?.[0] ?? null)} />
        </label>
      </div>
      <button type="button" className={`${primaryBtn} mt-4`} disabled={busy} onClick={submit}>
        {busy ? "Uploading…" : "Add banner"}
      </button>
    </div>
  );
}
