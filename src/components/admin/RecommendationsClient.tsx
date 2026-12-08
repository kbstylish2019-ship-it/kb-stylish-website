'use client';

/**
 * Admin › Curation › "Complete the Look" recommendations.
 *
 * Rebuilt 2 Dec 2026 (build A, item 8). The old screen opened on a bare search box, showed nothing until you typed two
 * letters, had no way to see which products already had suggestions, could not reorder, and showed "Loading..." or
 * "No recommendations yet" in the same grey text whether the lookup worked or failed. Now:
 *   - the page opens on a list of products that already have suggestions (the work most admins come back to),
 *   - one search box finds any other product,
 *   - the chosen product shows its suggestions in order with ↑/↓ to reorder and Remove,
 *   - "Add a product" searches inline and marks products that are already suggested,
 *   - a failed lookup says so instead of showing an empty list.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronLeft, ImageOff, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { crm } from '@/components/admin/crm/ui';
import { cn } from '@/lib/utils';

interface Product {
  id: string;
  name: string;
  slug: string;
  image?: string | null;
}

interface Recommendation {
  id: string;
  recommended_product_id: string;
  product_name: string;
  image?: string | null;
  display_order: number;
}

interface SourceSummary {
  product: Product;
  count: number;
}

type ImageRow = { image_url: string | null; sort_order: number | null };

function firstImage(images: unknown): string | null {
  if (!Array.isArray(images) || images.length === 0) return null;
  const sorted = [...(images as ImageRow[])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return sorted[0]?.image_url ?? null;
}

function one<T>(v: T | T[] | null | undefined): T | null {
  if (Array.isArray(v)) return v[0] ?? null;
  return v ?? null;
}

function Thumb({ src, alt }: { src?: string | null; alt: string }) {
  if (!src) {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-400" aria-hidden>
        <ImageOff className="h-4 w-4" />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="h-11 w-11 shrink-0 rounded-lg bg-gray-100 object-cover" loading="lazy" />;
}

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const PRODUCT_SELECT = 'id, name, slug, product_images(image_url, sort_order)';

export default function RecommendationsClient() {
  const supabase = useMemo(() => createClient(), []);

  // Overview: products that already have suggestions
  const [sources, setSources] = useState<SourceSummary[]>([]);
  const [sourcesState, setSourcesState] = useState<'loading' | 'ok' | 'error'>('loading');

  // Finding a product
  const [findQuery, setFindQuery] = useState('');
  const debouncedFind = useDebounced(findQuery.trim(), 250);
  const [findResults, setFindResults] = useState<Product[]>([]);
  const [findState, setFindState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');

  // Selected product + its suggestions
  const [selected, setSelected] = useState<Product | null>(null);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [recsState, setRecsState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [busy, setBusy] = useState<string | null>(null);
  const [orderDirty, setOrderDirty] = useState(false);

  // Adding
  const [addOpen, setAddOpen] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const debouncedAdd = useDebounced(addQuery.trim(), 250);
  const [addResults, setAddResults] = useState<Product[]>([]);
  const [addState, setAddState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');

  const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = useCallback((tone: 'ok' | 'error', text: string) => {
    setToast({ tone, text });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), tone === 'ok' ? 3000 : 6000);
  }, []);

  const loadSources = useCallback(async () => {
    setSourcesState('loading');
    const { data, error } = await supabase
      .from('product_recommendations')
      .select('source_product_id, source:products!source_product_id(id, name, slug, product_images(image_url, sort_order))')
      .limit(1000);
    if (error) {
      console.error('[recommendations] load sources', error);
      setSourcesState('error');
      return;
    }
    const map = new Map<string, SourceSummary>();
    for (const row of data ?? []) {
      const p = one((row as { source: unknown }).source) as (Product & { product_images?: unknown }) | null;
      if (!p) continue;
      const existing = map.get(p.id);
      if (existing) existing.count += 1;
      else map.set(p.id, { product: { id: p.id, name: p.name, slug: p.slug, image: firstImage(p.product_images) }, count: 1 });
    }
    setSources([...map.values()].sort((a, b) => a.product.name.localeCompare(b.product.name)));
    setSourcesState('ok');
  }, [supabase]);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  const searchProducts = useCallback(
    async (q: string, excludeId?: string): Promise<Product[] | null> => {
      let query = supabase.from('products').select(PRODUCT_SELECT).ilike('name', `%${q}%`).eq('is_active', true).limit(12);
      if (excludeId) query = query.neq('id', excludeId);
      const { data, error } = await query;
      if (error) {
        console.error('[recommendations] search', error);
        return null;
      }
      return (data ?? []).map((p: Record<string, unknown>) => ({
        id: p.id as string,
        name: p.name as string,
        slug: p.slug as string,
        image: firstImage(p.product_images),
      }));
    },
    [supabase]
  );

  useEffect(() => {
    let live = true;
    if (debouncedFind.length < 2) {
      setFindResults([]);
      setFindState('idle');
      return;
    }
    setFindState('loading');
    void searchProducts(debouncedFind).then((r) => {
      if (!live) return;
      if (r === null) setFindState('error');
      else {
        setFindResults(r);
        setFindState('ok');
      }
    });
    return () => {
      live = false;
    };
  }, [debouncedFind, searchProducts]);

  useEffect(() => {
    let live = true;
    if (!selected || debouncedAdd.length < 2) {
      setAddResults([]);
      setAddState('idle');
      return;
    }
    setAddState('loading');
    void searchProducts(debouncedAdd, selected.id).then((r) => {
      if (!live) return;
      if (r === null) setAddState('error');
      else {
        setAddResults(r);
        setAddState('ok');
      }
    });
    return () => {
      live = false;
    };
  }, [debouncedAdd, selected, searchProducts]);

  const loadRecs = useCallback(
    async (product: Product) => {
      setRecsState('loading');
      const { data, error } = await supabase
        .from('product_recommendations')
        .select('id, recommended_product_id, display_order, recommended_product:products!recommended_product_id(name, product_images(image_url, sort_order))')
        .eq('source_product_id', product.id)
        .order('display_order')
        .order('created_at');
      if (error) {
        console.error('[recommendations] load', error);
        setRecsState('error');
        return;
      }
      setRecs(
        (data ?? []).map((r) => {
          const p = one((r as { recommended_product: unknown }).recommended_product) as { name?: string; product_images?: unknown } | null;
          return {
            id: r.id as string,
            recommended_product_id: r.recommended_product_id as string,
            product_name: p?.name ?? 'Product no longer available',
            image: firstImage(p?.product_images),
            display_order: r.display_order as number,
          };
        })
      );
      setOrderDirty(false);
      setRecsState('ok');
    },
    [supabase]
  );

  const choose = (product: Product) => {
    setSelected(product);
    setFindQuery('');
    setFindResults([]);
    setAddQuery('');
    setAddOpen(false);
    setRecs([]);
    void loadRecs(product);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const back = () => {
    setSelected(null);
    setRecs([]);
    setAddOpen(false);
    setAddQuery('');
    void loadSources();
  };

  const add = async (product: Product) => {
    if (!selected) return;
    setBusy(product.id);
    try {
      const res = await fetch('/api/admin/curation/add-recommendation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_product_id: selected.id,
          recommended_product_id: product.id,
          display_order: recs.length,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        say('error', data.error || 'Could not add this product. Please try again.');
      } else {
        say('ok', `Added “${product.name}”`);
        await loadRecs(selected);
      }
    } catch {
      say('error', 'No internet connection. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (rec: Recommendation) => {
    if (!selected) return;
    setBusy(rec.id);
    try {
      const res = await fetch('/api/admin/curation/remove-recommendation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recommendation_id: rec.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        say('error', data.error || 'Could not remove this product. Please try again.');
      } else {
        setRecs((prev) => prev.filter((r) => r.id !== rec.id));
        say('ok', `Removed “${rec.product_name}”`);
      }
    } catch {
      say('error', 'No internet connection. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const move = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= recs.length) return;
    setRecs((prev) => {
      const next = [...prev];
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
    setOrderDirty(true);
  };

  const saveOrder = async () => {
    if (!selected) return;
    setBusy('order');
    try {
      const res = await fetch('/api/admin/curation/reorder-recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source_product_id: selected.id, ordered_ids: recs.map((r) => r.id) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        say('error', data.error || 'Could not save the new order.');
      } else {
        setOrderDirty(false);
        say('ok', 'Order saved');
      }
    } catch {
      say('error', 'No internet connection. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const alreadyAdded = useMemo(() => new Set(recs.map((r) => r.recommended_product_id)), [recs]);

  // ----- render pieces -----

  const toastEl = toast && (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg',
        toast.tone === 'ok' ? 'bg-[var(--kb-brand)] text-white' : 'bg-[#E53935] text-white'
      )}
    >
      <span className="flex-1">{toast.text}</span>
      <button type="button" onClick={() => setToast(null)} aria-label="Dismiss" className="-m-1 p-1">
        <X className="h-4 w-4" />
      </button>
    </div>
  );

  if (!selected) {
    return (
      <div className="space-y-4">
        <div className={crm.card}>
          <label htmlFor="rec-find" className="text-sm font-semibold text-[#111827]">
            Which product do you want to set suggestions for?
          </label>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
            <input
              id="rec-find"
              type="search"
              autoComplete="off"
              placeholder="Type a product name, e.g. shampoo"
              value={findQuery}
              onChange={(e) => setFindQuery(e.target.value)}
              className={cn(crm.input, 'pl-9')}
            />
          </div>
          {findState === 'loading' && <p className={cn(crm.muted, 'mt-3')}>Searching…</p>}
          {findState === 'error' && <p className="mt-3 text-sm text-[#E53935]">Search failed. Please check your connection and try again.</p>}
          {findState === 'ok' && findResults.length === 0 && (
            <p className={cn(crm.muted, 'mt-3')}>No active product matches “{debouncedFind}”.</p>
          )}
          {findResults.length > 0 && (
            <ul className="mt-3 divide-y divide-gray-100 rounded-lg border border-gray-200">
              {findResults.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => choose(p)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-gray-50">
                    <Thumb src={p.image} alt="" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#111827]">{p.name}</span>
                    <span className="shrink-0 text-xs font-semibold text-[var(--kb-brand-blue)]">Open</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={crm.card}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={crm.h2}>Products with suggestions</h2>
            {sourcesState === 'ok' && <span className={crm.muted}>{sources.length}</span>}
          </div>
          {sourcesState === 'loading' && (
            <p className={cn(crm.muted, 'mt-3 flex items-center gap-2')}>
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </p>
          )}
          {sourcesState === 'error' && (
            <div className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">
              We couldn&apos;t load this list. This is a problem on our side, not an empty list.{' '}
              <button type="button" onClick={() => void loadSources()} className="font-semibold underline">
                Try again
              </button>
            </div>
          )}
          {sourcesState === 'ok' && sources.length === 0 && (
            <div className="mt-3 rounded-lg border border-dashed border-gray-300 p-4 text-sm text-[#6B7280]">
              No product has suggestions yet. Search for a product above to add the first ones — they appear on that
              product&apos;s page under &ldquo;Complete the Look&rdquo;.
            </div>
          )}
          {sourcesState === 'ok' && sources.length > 0 && (
            <ul className="mt-3 divide-y divide-gray-100">
              {sources.map((s) => (
                <li key={s.product.id}>
                  <button type="button" onClick={() => choose(s.product)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:bg-gray-50">
                    <Thumb src={s.product.image} alt="" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#111827]">{s.product.name}</span>
                    <span className="shrink-0 rounded-full bg-[var(--kb-brand)]/5 px-2.5 py-0.5 text-xs font-semibold text-[var(--kb-brand)]">
                      {s.count} {s.count === 1 ? 'suggestion' : 'suggestions'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {toastEl}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button type="button" onClick={back} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--kb-brand-blue)]">
        <ChevronLeft className="h-4 w-4" /> All products
      </button>

      <div className={cn(crm.card, 'flex items-center gap-3')}>
        <Thumb src={selected.image} alt="" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-[#6B7280]">Suggestions for</p>
          <p className="truncate text-base font-semibold text-[#111827]">{selected.name}</p>
        </div>
        <a
          href={`/product/${selected.slug}`}
          target="_blank"
          rel="noreferrer"
          className="hidden shrink-0 text-sm font-semibold text-[var(--kb-brand-blue)] underline sm:inline"
        >
          View page
        </a>
      </div>

      <div className={crm.card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={crm.h2}>
            Shown under &ldquo;Complete the Look&rdquo;{recsState === 'ok' ? ` (${recs.length})` : ''}
          </h2>
          {orderDirty && (
            <button type="button" onClick={() => void saveOrder()} disabled={busy === 'order'} className={crm.btnPrimary}>
              {busy === 'order' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Save order
            </button>
          )}
        </div>
        {orderDirty && <p className="mt-1 text-xs text-amber-700">You changed the order. Tap “Save order” to keep it.</p>}

        {recsState === 'loading' && (
          <p className={cn(crm.muted, 'mt-3 flex items-center gap-2')}>
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </p>
        )}
        {recsState === 'error' && (
          <div className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">
            We couldn&apos;t load the suggestions for this product.{' '}
            <button type="button" onClick={() => void loadRecs(selected)} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}
        {recsState === 'ok' && recs.length === 0 && (
          <div className="mt-3 rounded-lg border border-dashed border-gray-300 p-4 text-sm text-[#6B7280]">
            Nothing suggested yet. Add 2–4 products that go well with this one.
          </div>
        )}
        {recsState === 'ok' && recs.length > 0 && (
          <ol className="mt-3 space-y-2">
            {recs.map((rec, i) => (
              <li key={rec.id} className="flex items-center gap-2 rounded-lg border border-gray-200 p-2">
                <span className="w-5 shrink-0 text-center text-xs font-semibold text-[#6B7280]">{i + 1}</span>
                <Thumb src={rec.image} alt="" />
                <span className="min-w-0 flex-1 truncate text-sm text-[#111827]">{rec.product_name}</span>
                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    disabled={i === 0 || !!busy}
                    aria-label={`Move ${rec.product_name} up`}
                    className="inline-flex h-11 w-9 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={i === recs.length - 1 || !!busy}
                    aria-label={`Move ${rec.product_name} down`}
                    className="inline-flex h-11 w-9 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(rec)}
                    disabled={!!busy || orderDirty}
                    title={orderDirty ? 'Save the order first' : undefined}
                    aria-label={`Remove ${rec.product_name}`}
                    className="inline-flex h-11 w-10 items-center justify-center rounded-lg text-[#E53935] hover:bg-red-50 disabled:opacity-30"
                  >
                    {busy === rec.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}

        {!addOpen ? (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            disabled={recsState !== 'ok' || orderDirty}
            className={cn(crm.btnPrimary, 'mt-4 w-full sm:w-auto')}
          >
            <Plus className="h-4 w-4" /> Add a product
          </button>
        ) : (
          <div className="mt-4 rounded-lg border border-[var(--kb-brand-blue)]/30 bg-blue-50/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="rec-add" className="text-sm font-semibold text-[#111827]">
                Add a product
              </label>
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  setAddQuery('');
                }}
                className="min-h-11 px-2 text-sm font-semibold text-[#6B7280]"
              >
                Done
              </button>
            </div>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
              <input
                id="rec-add"
                type="search"
                autoFocus
                autoComplete="off"
                placeholder="Search products to suggest"
                value={addQuery}
                onChange={(e) => setAddQuery(e.target.value)}
                className={cn(crm.input, 'pl-9')}
              />
            </div>
            {addState === 'idle' && <p className={cn(crm.muted, 'mt-2')}>Type at least 2 letters.</p>}
            {addState === 'loading' && <p className={cn(crm.muted, 'mt-2')}>Searching…</p>}
            {addState === 'error' && <p className="mt-2 text-sm text-[#E53935]">Search failed. Please try again.</p>}
            {addState === 'ok' && addResults.length === 0 && <p className={cn(crm.muted, 'mt-2')}>No active product matches “{debouncedAdd}”.</p>}
            {addResults.length > 0 && (
              <ul className="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
                {addResults.map((p) => {
                  const added = alreadyAdded.has(p.id);
                  return (
                    <li key={p.id} className="flex min-h-14 items-center gap-3 px-3 py-2">
                      <Thumb src={p.image} alt="" />
                      <span className="min-w-0 flex-1 truncate text-sm text-[#111827]">{p.name}</span>
                      {added ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700">
                          <Check className="h-4 w-4" /> Added
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void add(p)}
                          disabled={!!busy}
                          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-[10px] border border-[var(--kb-brand)] px-3 text-sm font-semibold text-[var(--kb-brand)] hover:bg-[var(--kb-brand)]/5 disabled:opacity-50"
                        >
                          {busy === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                          Add
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
      {toastEl}
    </div>
  );
}
