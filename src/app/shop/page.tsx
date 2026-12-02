import { Suspense } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { fetchProducts, getProductCategories } from "@/lib/apiClient";
import type { ProductFilters, ProductSort, CategoryFilterItem } from "@/lib/apiClient";
import { ChevronRight, PackageSearch, X, WifiOff } from "lucide-react";
import SortDropdown from "@/components/shop/SortDropdown";
import RetryButton from "@/components/shop/RetryButton";
import MobileFilters from "@/components/shop/MobileFilters";
import { Skeleton } from "@/components/ui/skeleton";

import ErrorBoundary from "@/components/ui/ErrorBoundary";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shop",
  description: "Browse hair, beauty and style products from verified sellers on KB Stylish.",
};

const MarketplaceProductGrid = dynamic(
  () => import("@/components/shop/MarketplaceProductGrid"),
  {
    loading: () => <Skeleton className="h-96" />,
    ssr: true,
  }
);

// Dynamically import the filter sidebar to reduce initial bundle size
const FilterSidebar = dynamic(() => import("@/components/shop/FilterSidebar"), {
  loading: () => <Skeleton className="h-96 bg-white" />,
});

interface ShopPageProps {
  searchParams: Promise<{
    q?: string; // canonical search param (header search goes to /shop?q=)
    search?: string; // legacy alias, still honoured
    categories?: string;
    category?: string;
    brand?: string;
    minPrice?: string;
    maxPrice?: string;
    sort?: string;
    cursor?: string;
    limit?: string;
  }>;
}

// Map URL sort parameters to API sort format
function mapSortParam(sortParam?: string): ProductSort {
  switch (sortParam) {
    case "newest":
      return { field: "created_at", order: "desc" };
    case "name_asc":
      return { field: "name", order: "asc" };
    case "name_desc":
      return { field: "name", order: "desc" };
    case "price_low":
      return { field: "price", order: "asc" };
    case "price_high":
      return { field: "price", order: "desc" };
    case "best-selling":
      return { field: "created_at", order: "desc" }; // Fallback to newest
    case "trending":
      return { field: "created_at", order: "desc" }; // Fallback to newest
    default:
      return { field: "name", order: "asc" };
  }
}

// Parse URL parameters into API filter format
function parseFilters(searchParams: Record<string, string | undefined>): ProductFilters {
  const filters: ProductFilters = {};

  const term = (searchParams.q ?? searchParams.search)?.trim();
  if (term) {
    filters.search = term;
  }

  // Support both 'categories' (comma-separated) and 'category' (single)
  if (searchParams.categories) {
    filters.categories = searchParams.categories.split(",").filter(Boolean);
  } else if (searchParams.category) {
    filters.categories = [searchParams.category];
  }

  if (searchParams.minPrice) {
    const minPrice = Number(searchParams.minPrice);
    if (!isNaN(minPrice) && minPrice > 0) {
      filters.minPrice = minPrice;
    }
  }

  if (searchParams.maxPrice) {
    const maxPrice = Number(searchParams.maxPrice);
    if (!isNaN(maxPrice) && maxPrice > 0) {
      filters.maxPrice = maxPrice;
    }
  }

  return filters;
}

const titleCase = (slug: string) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const params = await searchParams;

  // Parse URL parameters
  const filters = parseFilters(params);
  const sort = mapSortParam(params.sort);
  const cursor = params.cursor;
  const limit = params.limit ? parseInt(params.limit) : 24;

  // Fetch products server-side with filters applied
  let products: any[] = [];
  let totalCount = 0;
  let hasMore = false;
  let nextCursor: string | undefined;
  let categories: CategoryFilterItem[] = [];
  let fetchError: string | null = null;

  try {
    // Perf (2 Dec 2026, build E): products and the filter-sidebar categories are independent, they used to run
    // back to back (two sequential DB round trips on every shop view). Same failure behaviour: either
    // rejecting lands in the catch below.
    const [productResult, categoryResult] = await Promise.all([
      fetchProducts({
        filters,
        sort,
        pagination: { cursor, limit },
      }),
      // Available categories for filter sidebar
      getProductCategories(),
    ]);

    products = productResult.data;
    totalCount = productResult.totalCount;
    hasMore = productResult.hasMore;
    nextCursor = productResult.nextCursor;
    categories = categoryResult;
  } catch (error) {
    console.error('Error loading shop data:', error);
    fetchError = 'Failed to load products. Please try again later.';
    products = [];
    categories = [];
  }

  // Helper to build URLs for removing a specific filter
  function buildUrl(remover: (u: URLSearchParams) => void) {
    const usp = new URLSearchParams(params as any);
    remover(usp);
    usp.delete('cursor');
    for (const key of ['q', 'search', 'categories', 'category', 'brand', 'minPrice', 'maxPrice']) {
      if (!usp.get(key)) usp.delete(key);
    }
    if (!usp.get('sort') || usp.get('sort') === 'popularity') usp.delete('sort');
    const qs = usp.toString();
    return `/shop${qs ? `?${qs}` : ''}`;
  }

  const hasActiveFilters = Boolean(
    (filters.categories && filters.categories.length) ||
    filters.search || params.minPrice || params.maxPrice || params.brand
  );

  const activeFilterCount =
    (filters.categories?.length || 0) +
    (filters.search ? 1 : 0) +
    (params.minPrice ? 1 : 0) +
    (params.maxPrice ? 1 : 0) +
    (params.brand ? 1 : 0);

  // QA W-15 (2026-11-30): an unknown category slug used to show every product under a made-up heading. Resolve the
  // heading from the real category list; a slug that is not in it is reported as such (fetchProducts also returns
  // nothing for it), never invented from the URL.
  const requestedCategories = filters.categories || [];
  const knownCategory = (slug: string) => categories.find((c) => c.slug === slug);
  const unknownCategory =
    !fetchError && categories.length > 0 && requestedCategories.some((slug) => !knownCategory(slug));

  const getPageTitle = () => {
    if (requestedCategories.length === 1) {
      const known = knownCategory(requestedCategories[0]);
      if (known) return known.name;
      if (!fetchError && categories.length > 0) return "Category not found";
      return titleCase(requestedCategories[0]);
    }
    if (requestedCategories.length > 1) return "Selected categories";
    if (params.brand) return titleCase(params.brand);
    if (filters.search) return `Search: "${filters.search}"`;
    return 'All Products';
  };

  const pageTitle = getPageTitle();

  const filterProps = {
    availableCategories: categories,
    currentFilters: {
      search: filters.search || "",
      selectedCategories: requestedCategories,
      minPrice: params.minPrice || "",
      maxPrice: params.maxPrice || "",
      sort: params.sort || "popularity",
    },
  };

  const chipClass =
    "inline-flex min-h-9 items-center gap-1 rounded-full bg-secondary px-3 text-sm font-medium text-primary transition-colors hover:bg-secondary/70";

  return (
    <main className="min-h-screen bg-background">
      {/* Breadcrumb */}
      <div className="border-b border-border bg-white">
        <div className="mx-auto max-w-7xl px-3 py-2 sm:px-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Link href="/" className="inline-flex min-h-9 items-center hover:text-primary">Home</Link>
            <ChevronRight className="h-4 w-4" />
            <span className="truncate font-medium text-foreground">{pageTitle}</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 md:py-6">
        <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
          {/* Filter sidebar (desktop). Phones get the Filters drawer button below. */}
          <aside className="hidden lg:block" aria-label="Filters">
            <ErrorBoundary
              fallback={
                <div className="rounded-xl bg-white p-4 shadow-sm">
                  <p className="text-sm text-muted-foreground">Filters unavailable</p>
                </div>
              }
            >
              <Suspense fallback={<Skeleton className="h-96 bg-white" />}>
                <FilterSidebar {...filterProps} />
              </Suspense>
            </ErrorBoundary>
          </aside>

          {/* Main Content */}
          <section className="min-w-0">
            <div className="mb-3 rounded-xl border border-border bg-white p-3 shadow-sm md:p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h1 className="truncate text-xl font-bold text-foreground">{pageTitle}</h1>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {fetchError
                      ? 'Error loading products'
                      : unknownCategory
                        ? "We couldn't find that category"
                        : `${totalCount} ${totalCount === 1 ? 'product' : 'products'} found`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* Phone / tablet filter drawer (QA W-09) */}
                  <div className="lg:hidden">
                    <Suspense fallback={null}>
                      <MobileFilters {...filterProps} activeCount={activeFilterCount} />
                    </Suspense>
                  </div>
                  <SortDropdown currentSort={params.sort || "popularity"} />
                </div>
              </div>

              {/* Active filters */}
              {hasActiveFilters && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <span className="text-sm text-muted-foreground">Active filters:</span>

                  {filters.search && (
                    <Link
                      href={buildUrl(u => { u.delete('q'); u.delete('search'); })}
                      className={chipClass}
                      aria-label={`Remove search filter ${filters.search}`}
                    >
                      Search: &quot;{filters.search}&quot;
                      <X className="h-3.5 w-3.5" />
                    </Link>
                  )}

                  {requestedCategories.map(cat => (
                    <Link
                      key={`chip-${cat}`}
                      href={buildUrl(u => {
                        u.delete('category');
                        const list = (u.get('categories') || '')
                          .split(',')
                          .filter(Boolean)
                          .filter(c => c !== cat);
                        if (list.length) u.set('categories', list.join(','));
                        else u.delete('categories');
                      })}
                      className={`${chipClass} capitalize`}
                      aria-label={`Remove category filter ${cat}`}
                    >
                      {knownCategory(cat)?.name || cat.replace(/-/g, ' ')}
                      <X className="h-3.5 w-3.5" />
                    </Link>
                  ))}

                  {params.brand && (
                    <Link href={buildUrl(u => u.delete('brand'))} className={`${chipClass} capitalize`}>
                      Brand: {params.brand.replace(/-/g, ' ')}
                      <X className="h-3.5 w-3.5" />
                    </Link>
                  )}

                  {params.minPrice && (
                    <Link href={buildUrl(u => u.delete('minPrice'))} className={chipClass}>
                      Min: Rs. {params.minPrice}
                      <X className="h-3.5 w-3.5" />
                    </Link>
                  )}

                  {params.maxPrice && (
                    <Link href={buildUrl(u => u.delete('maxPrice'))} className={chipClass}>
                      Max: Rs. {params.maxPrice}
                      <X className="h-3.5 w-3.5" />
                    </Link>
                  )}

                  <Link href="/shop" className="ml-auto inline-flex min-h-9 items-center text-sm font-medium text-sale hover:underline">
                    Clear all
                  </Link>
                </div>
              )}
            </div>

            {/* Products grid / states */}
            {fetchError ? (
              <div className="rounded-xl border border-border bg-white px-4 py-12 text-center shadow-sm">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
                  <WifiOff className="h-8 w-8 text-sale" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">Connection error</h2>
                <p className="mt-1 text-sm text-muted-foreground">{fetchError}</p>
                <RetryButton />
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-xl border border-border bg-white px-4 py-12 text-center shadow-sm">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                  <PackageSearch className="h-8 w-8 text-muted-foreground" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {unknownCategory ? "We couldn't find that category" : 'No products found'}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {unknownCategory
                    ? 'That category does not exist (or has been renamed). Browse everything instead.'
                    : hasActiveFilters
                      ? 'Try adjusting your filters or search terms.'
                      : 'Products will appear here once they are added.'}
                </p>
                {hasActiveFilters && (
                  <Link
                    href="/shop"
                    className="mt-4 inline-flex min-h-11 items-center rounded-[10px] bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    {unknownCategory ? 'Browse all products' : 'Clear filters'}
                  </Link>
                )}
              </div>
            ) : (
              <ErrorBoundary
                fallback={
                  <div className="rounded-xl bg-white py-12 text-center shadow-sm">
                    <h2 className="text-lg font-semibold text-foreground">Couldn&apos;t load products</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Please refresh the page.</p>
                  </div>
                }
              >
                <MarketplaceProductGrid products={products} />
              </ErrorBoundary>
            )}

            {/* Load More */}
            {hasMore && !fetchError && (
              <div className="mt-6 text-center">
                <Link
                  href={`/shop?${new URLSearchParams({
                    ...params,
                    cursor: nextCursor || "",
                  }).toString()}`}
                  className="inline-flex min-h-12 items-center rounded-[10px] bg-primary px-8 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Load more products
                </Link>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
