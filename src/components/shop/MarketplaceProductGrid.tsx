'use client';

import MarketplaceProductCard from "@/components/homepage/MarketplaceProductCard";
import type { Product } from "@/lib/types";

interface MarketplaceProductGridProps {
  products: Product[];
}

/** Dense grid: 2 columns on phones, 3 on tablets, 4-5 on desktop (DESIGN-SYSTEM.md / Daraz). */
export default function MarketplaceProductGrid({ products }: MarketplaceProductGridProps) {
  if (!products?.length) {
    return null;
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 lg:gap-4 xl:grid-cols-5">
      {products.map((product, i) => {
        // Combo products carry combo_savings_cents; regular products carry compareAtPrice (variants.compare_at_price).
        const isCombo = product.badge === 'COMBO';
        const comboSavings = (product as any).combo_savings_cents;
        const originalPrice = isCombo && comboSavings
          ? product.price + (comboSavings / 100)
          : product.compareAtPrice;

        return (
          <MarketplaceProductCard
            key={product.id}
            id={product.id}
            name={product.name}
            slug={product.slug || product.id}
            price={product.price}
            originalPrice={originalPrice}
            imageUrl={product.imageUrl}
            badge={product.badge}
            rating={product.rating}
            reviewCount={product.reviewCount}
            outOfStock={(product as any).inStock === false}
            priority={i < 4}
          />
        );
      })}
    </div>
  );
}
