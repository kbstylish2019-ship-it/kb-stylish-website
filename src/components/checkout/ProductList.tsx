"use client";
import React from "react";
import Image from "next/image";
import { Trash2, Minus, Plus } from "lucide-react";
import type { CartProductItem } from "@/lib/types";
import { formatNPR } from "@/lib/utils";

/**
 * Checkout product lines. Same row structure as the cart page (QA S-02, 2 Dec 2026): name/variant on top, then
 * [stepper + Remove] on the left and the single line total on the right, wrapping instead of overlapping on a 360px
 * phone. All buttons are 44px tap targets; the old steppers were 32px with Remove right next to them.
 */
export default function ProductList({
  items,
  onQtyChange,
  onRemove,
}: {
  items: CartProductItem[];
  onQtyChange: (id: string, qty: number, variant?: string) => void;
  onRemove: (id: string, variant?: string) => void;
}) {
  if (items.length === 0) {
    return (
      <section aria-labelledby="your-products" className="rounded-xl border border-border bg-white p-4 shadow-sm">
        <h2 id="your-products" className="mb-2 text-lg font-semibold tracking-tight text-foreground">
          Your products
        </h2>
        <p className="text-sm text-muted-foreground">Your bag is empty.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="your-products" className="rounded-xl border border-border bg-white p-4 shadow-sm md:p-5">
      <h2 id="your-products" className="mb-1 text-lg font-semibold tracking-tight text-foreground">
        Your products
      </h2>
      <ul className="divide-y divide-border">
        {items.map((it, index) => (
          <li key={`${it.id}-${it.variantId || it.variant || ''}-${index}`} className="flex gap-3 py-3">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/40">
              {it.imageUrl ? (
                <Image src={it.imageUrl} alt={it.name} fill className="object-contain p-1" sizes="80px" />
              ) : (
                <div className="flex size-full items-center justify-center text-xs text-muted-foreground">No image</div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="line-clamp-2 text-sm font-medium leading-snug text-foreground">{it.name}</div>

              {it.variantData && Object.keys(it.variantData).filter((k) => k !== 'colorHex' && it.variantData![k]).length > 0 ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {it.variantData.color && (
                    <span
                      key={`color-${it.id}-${it.variant || ''}`}
                      className="inline-flex items-center gap-1.5 rounded border border-border bg-muted px-2 py-0.5 text-xs text-foreground/80"
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-border shadow-sm"
                        style={{ backgroundColor: it.variantData.colorHex || '#666' }}
                      />
                      {it.variantData.color}
                    </span>
                  )}
                  {Object.entries(it.variantData)
                    .filter(([key, value]) => key !== 'color' && key !== 'colorHex' && value)
                    .map(([key, value]) => (
                      <span
                        key={`${key}-${it.id}-${it.variant || ''}-${value}`}
                        className="inline-flex items-center rounded border border-border bg-muted px-2 py-0.5 text-xs font-medium text-foreground/80"
                      >
                        {value}
                      </span>
                    ))}
                </div>
              ) : it.variant ? (
                <div className="mt-1 text-xs text-muted-foreground">{it.variant}</div>
              ) : null}

              {it.quantity > 1 && (
                <div className="mt-0.5 text-xs tabular-nums text-muted-foreground">{formatNPR(it.price)} each</div>
              )}

              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <div className="flex items-center gap-1">
                  <div className="inline-flex items-center rounded-[10px] border border-input">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${it.name}`}
                      data-testid={`dec-${it.id}`}
                      className="flex h-11 w-11 items-center justify-center text-foreground hover:bg-muted disabled:opacity-40"
                      onClick={() => onQtyChange(it.id, Math.max(1, it.quantity - 1), it.variant)}
                      disabled={it.quantity <= 1}
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      aria-label={`Quantity of ${it.name}`}
                      data-testid={`qty-${it.id}`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={it.quantity}
                      onChange={(e) => onQtyChange(it.id, Math.max(1, Number(e.target.value)), it.variant)}
                      className="h-11 w-12 border-x border-input bg-transparent text-center text-base font-semibold tabular-nums text-foreground md:text-sm"
                    />
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${it.name}`}
                      data-testid={`inc-${it.id}`}
                      className="flex h-11 w-11 items-center justify-center text-foreground hover:bg-muted"
                      onClick={() => onQtyChange(it.id, it.quantity + 1, it.variant)}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(it.id, it.variant)}
                    aria-label={`Remove ${it.name}`}
                    className="flex h-11 items-center gap-1 rounded-[10px] px-2 text-sm text-muted-foreground hover:bg-red-50 hover:text-sale"
                  >
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                </div>
                <div className="price text-base text-primary">{formatNPR(it.price * it.quantity)}</div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
