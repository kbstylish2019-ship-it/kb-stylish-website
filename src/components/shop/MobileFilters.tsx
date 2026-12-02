"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import FilterSidebar from "@/components/shop/FilterSidebar";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type FilterSidebarProps = React.ComponentProps<typeof FilterSidebar>;

/**
 * Phone filter drawer (QA W-09, 2026-11-30): at 390px the shop sidebar was `hidden lg:block` with no replacement, so the
 * 9 categories and the price range were unreachable. This is a "Filters" button (with an active-count badge) that opens
 * a bottom sheet holding the same categories + price controls; applying closes the sheet.
 */
export default function MobileFilters({
  availableCategories,
  currentFilters,
  activeCount = 0,
}: Pick<FilterSidebarProps, "availableCategories" | "currentFilters"> & { activeCount?: number }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="relative inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-input bg-white px-4 text-sm font-semibold text-foreground hover:bg-muted"
          aria-label={activeCount > 0 ? `Filters, ${activeCount} active` : "Filters"}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filters
          {activeCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-sale px-1 text-[11px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className="h-[88dvh]" aria-describedby="filters-desc">
        <SheetHeader>
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription id="filters-desc" className="sr-only">
            Filter products by category and price
          </SheetDescription>
        </SheetHeader>
        <FilterSidebar
          variant="sheet"
          availableCategories={availableCategories}
          currentFilters={currentFilters}
          onApplied={() => setOpen(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
