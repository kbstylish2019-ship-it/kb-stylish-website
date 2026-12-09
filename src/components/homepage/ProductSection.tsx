'use client';

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import MarketplaceProductCard from "./MarketplaceProductCard";
import type { TrendingProduct } from "@/lib/apiClient";

interface ProductSectionProps {
  title: string;
  subtitle?: string;
  products: TrendingProduct[];
  viewAllLink: string;
  /** Optional tint class for the section card (kept for the existing call sites). */
  bgColor?: string;
}

/**
 * Featured / trending product grid: 2 columns on phones, 3 on tablets, 4-5 on desktop (DESIGN-SYSTEM.md).
 * Item count follows the column count so rows are always full: 6 on phones/tablets (3x2 / 2x3), 8 at lg (2x4),
 * 10 at xl (2x5).
 */
export default function ProductSection({
  title,
  subtitle,
  products,
  viewAllLink,
  bgColor = "bg-white",
}: ProductSectionProps) {
  if (!products || products.length === 0) {
    return null;
  }

  return (
    <div className={`${bgColor} rounded-2xl border border-border/60 p-3 shadow-sm md:p-5`}>
      <div className="mb-3 flex items-end justify-between gap-3 md:mb-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-brand-blue md:text-xl">{title}</h2>
          {subtitle && <p className="truncate text-xs text-muted-foreground md:text-sm">{subtitle}</p>}
        </div>
        <Link
          href={viewAllLink}
          className="-mr-2 flex min-h-11 shrink-0 items-center gap-0.5 rounded-lg px-2 text-sm font-semibold text-brand-blue hover:underline"
        >
          See all <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 lg:gap-4 xl:grid-cols-5">
        {products.slice(0, 10).map((product, i) => (
          <div key={product.product_id} className={i >= 8 ? "hidden xl:block" : i >= 6 ? "hidden lg:block" : undefined}>
            <MarketplaceProductCard
              id={product.product_id}
              name={product.name}
              slug={product.slug}
              price={product.min_price}
              originalPrice={(product as TrendingProduct & { compare_at_price?: number }).compare_at_price}
              imageUrl={product.image_url}
              rating={product.average_rating || undefined}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
