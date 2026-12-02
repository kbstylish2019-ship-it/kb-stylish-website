"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronDown, ChevronUp, ChevronRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  parent_id: string | null;
}

interface CurrentFilters {
  search: string;
  selectedCategories: string[];
  minPrice: string;
  maxPrice: string;
  sort: string;
}

interface FilterSidebarProps {
  availableCategories: CategoryItem[];
  currentFilters: CurrentFilters;
  /**
   * "sidebar" (desktop, card with its own Apply button) or "sheet" (inside the phone filter drawer: no card chrome,
   * sticky footer with Clear / Apply, closes the drawer when applied - QA W-09).
   */
  variant?: "sidebar" | "sheet";
  onApplied?: () => void;
}

const PRICE_RANGES = [
  { label: "Under Rs. 500", min: "", max: "500" },
  { label: "Rs. 500 - 1,000", min: "500", max: "1000" },
  { label: "Rs. 1,000 - 2,000", min: "1000", max: "2000" },
  { label: "Rs. 2,000 & up", min: "2000", max: "" },
];

const fieldClass =
  "min-h-11 w-full rounded-[10px] border border-input bg-white px-3 text-base focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25 md:text-sm";

export default function FilterSidebar({
  availableCategories,
  currentFilters,
  variant = "sidebar",
  onApplied,
}: FilterSidebarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isSheet = variant === "sheet";

  // Local state for form inputs
  const [filters, setFilters] = useState<CurrentFilters>(currentFilters);

  // Collapsible sections
  const [openSections, setOpenSections] = useState({ category: true, price: true });

  // Track expanded parent categories
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const toggleSection = (section: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const toggleCategoryExpand = (categoryId: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  };

  // Build category hierarchy
  const rootCategories = availableCategories.filter((cat) => !cat.parent_id);
  const getChildren = (parentId: string) => availableCategories.filter((cat) => cat.parent_id === parentId);

  const handleApplyFilters = () => {
    const params = new URLSearchParams();

    // `q` is the canonical search param (header search -> /shop?q=); older links used `search` and still work.
    if (filters.search.trim()) params.set("q", filters.search.trim());
    if (filters.selectedCategories.length > 0) params.set("categories", filters.selectedCategories.join(","));
    if (filters.minPrice.trim()) params.set("minPrice", filters.minPrice.trim());
    if (filters.maxPrice.trim()) params.set("maxPrice", filters.maxPrice.trim());
    // Keep the chosen sort - applying filters used to silently reset it.
    if (filters.sort && filters.sort !== "popularity") params.set("sort", filters.sort);

    startTransition(() => {
      const qs = params.toString();
      router.push(qs ? `/shop?${qs}` : "/shop");
      onApplied?.();
    });
  };

  const handleClearFilters = () => {
    setFilters({ search: "", selectedCategories: [], minPrice: "", maxPrice: "", sort: "popularity" });
    startTransition(() => {
      router.push("/shop");
      onApplied?.();
    });
  };

  const onToggleCategory = (slug: string, checked: boolean) =>
    setFilters((f) => ({
      ...f,
      selectedCategories: checked
        ? [...new Set([...f.selectedCategories, slug])]
        : f.selectedCategories.filter((x) => x !== slug),
    }));

  const hasFilters = filters.search || filters.selectedCategories.length > 0 || filters.minPrice || filters.maxPrice;

  // Render a category item with optional children
  const renderCategory = (cat: CategoryItem, isChild: boolean = false) => {
    const children = getChildren(cat.id);
    const hasChildren = children.length > 0;
    const isExpanded = expandedCategories.has(cat.id);
    const isChecked = filters.selectedCategories.includes(cat.slug);

    return (
      <div key={cat.id} className={isChild ? "ml-4" : ""}>
        <div className="flex items-center">
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggleCategoryExpand(cat.id)}
              className="flex h-11 w-9 shrink-0 items-center justify-center rounded transition-colors hover:bg-muted"
              aria-label={`${isExpanded ? "Collapse" : "Expand"} ${cat.name}`}
              aria-expanded={isExpanded}
            >
              <ChevronRight className={cn("h-4 w-4 text-muted-foreground transition-transform", isExpanded && "rotate-90")} />
            </button>
          ) : (
            <span className="w-9 shrink-0" aria-hidden="true" />
          )}
          <label className="group flex min-h-11 flex-1 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={(e) => onToggleCategory(cat.slug, e.target.checked)}
              className="h-5 w-5 rounded border-input accent-primary"
            />
            <span className={cn("text-sm", isChecked ? "font-semibold text-primary" : "text-foreground/80 group-hover:text-foreground")}>
              {cat.name}
            </span>
          </label>
        </div>

        {hasChildren && isExpanded && (
          <div className="ml-4 border-l border-border">{children.map((child) => renderCategory(child, true))}</div>
        )}
      </div>
    );
  };

  const sectionButton = "flex min-h-12 w-full items-center justify-between px-4 text-left hover:bg-muted/60";

  const actions = (
    <div className={cn("flex gap-2", isSheet ? "" : "p-4")}>
      {isSheet && (
        <button
          type="button"
          onClick={handleClearFilters}
          disabled={isPending}
          className="min-h-12 flex-1 rounded-[10px] border border-border bg-white text-sm font-semibold text-foreground hover:bg-muted"
        >
          Clear all
        </button>
      )}
      <button
        type="button"
        onClick={handleApplyFilters}
        disabled={isPending}
        className="min-h-12 flex-[2] rounded-[10px] bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Applying..." : "Apply filters"}
      </button>
    </div>
  );

  return (
    <div className={cn(isSheet ? "flex h-full min-h-0 flex-col" : "overflow-hidden rounded-xl border border-border bg-white shadow-sm")}>
      {/* Header (desktop card only; the sheet has its own title) */}
      {!isSheet && (
        <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3">
          <h2 className="font-semibold text-foreground">Filters</h2>
          {hasFilters && (
            <button type="button" onClick={handleClearFilters} className="min-h-11 text-sm font-medium text-sale hover:underline">
              Clear all
            </button>
          )}
        </div>
      )}

      <div className={cn(isSheet && "min-h-0 flex-1 overflow-y-auto")}>
        {/* Search */}
        <div className="border-b border-border p-4">
          <label htmlFor={`filter-search-${variant}`} className="sr-only">
            Search products
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id={`filter-search-${variant}`}
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Search products..."
              className={cn(fieldClass, "pl-10")}
            />
          </div>
        </div>

        {/* Categories */}
        <div className="border-b border-border">
          <button type="button" onClick={() => toggleSection("category")} className={sectionButton} aria-expanded={openSections.category}>
            <span className="font-semibold text-foreground">Categories</span>
            {openSections.category ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>
          {openSections.category && (
            <div className={cn("px-2 pb-3", !isSheet && "max-h-[400px] overflow-y-auto")}>
              {rootCategories.length > 0 ? (
                rootCategories.map((cat) => renderCategory(cat))
              ) : (
                <p className="px-2 py-2 text-sm text-muted-foreground">No categories available</p>
              )}
            </div>
          )}
        </div>

        {/* Price */}
        <div className="border-b border-border">
          <button type="button" onClick={() => toggleSection("price")} className={sectionButton} aria-expanded={openSections.price}>
            <span className="font-semibold text-foreground">Price range</span>
            {openSections.price ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>
          {openSections.price && (
            <div className="px-4 pb-4">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label htmlFor={`min-${variant}`} className="mb-1 block text-xs text-muted-foreground">
                    Min (Rs.)
                  </label>
                  <input
                    id={`min-${variant}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={filters.minPrice}
                    onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                    placeholder="0"
                    className={fieldClass}
                  />
                </div>
                <span className="pb-3 text-muted-foreground">–</span>
                <div className="flex-1">
                  <label htmlFor={`max-${variant}`} className="mb-1 block text-xs text-muted-foreground">
                    Max (Rs.)
                  </label>
                  <input
                    id={`max-${variant}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={filters.maxPrice}
                    onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                    placeholder="50000"
                    className={fieldClass}
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {PRICE_RANGES.map((range) => {
                  const active = filters.minPrice === range.min && filters.maxPrice === range.max;
                  return (
                    <button
                      key={range.label}
                      type="button"
                      onClick={() => setFilters((f) => ({ ...f, minPrice: range.min, maxPrice: range.max }))}
                      aria-pressed={active}
                      className={cn(
                        "min-h-11 rounded-full border px-4 text-sm transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input text-foreground/80 hover:border-primary hover:text-primary"
                      )}
                    >
                      {range.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {isSheet ? (
        <div className="border-t border-border bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{actions}</div>
      ) : (
        actions
      )}
    </div>
  );
}
