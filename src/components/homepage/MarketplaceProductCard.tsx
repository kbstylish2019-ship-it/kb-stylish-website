'use client';

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, Check, Loader2, Star, ImageOff } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useDecoupledCartStore } from "@/lib/store/decoupledCartStore";
import { cn } from "@/lib/utils";

interface MarketplaceProductCardProps {
  id: string;
  name: string;
  slug: string;
  price: number;
  /** Strike-through price. Only rendered (with "% off") when it is above `price`. */
  originalPrice?: number | null;
  imageUrl?: string | null;
  badge?: string | null;
  rating?: number;
  reviewCount?: number;
  soldCount?: number;
  variantId?: string; // Optional variant ID for direct add to cart
  outOfStock?: boolean;
  /** Pass true for the first row of cards above the fold so their images load eagerly. */
  priority?: boolean;
}

const formatPrice = (amount: number) => `Rs. ${amount.toLocaleString('en-NP')}`;

/**
 * Product card (2 Dec 2026 redesign): square image, name clamped to 2 lines, bold tabular price,
 * strike-through + "% off" when a compare price exists, rating when present, 44px+ ADD button.
 *
 * The old wishlist heart was removed (QA W-14): it only toggled local state that was never saved, was invisible on
 * touch (opacity-0 until hover) and 32px. A control that does nothing is worse than none; bring it back when there
 * is a wishlist API behind it.
 */
export default function MarketplaceProductCard({
  id,
  name,
  slug,
  price,
  originalPrice,
  imageUrl,
  badge,
  rating,
  reviewCount,
  soldCount,
  variantId,
  outOfStock,
  priority,
}: MarketplaceProductCardProps) {
  const router = useRouter();
  const [imageError, setImageError] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const addProductItem = useDecoupledCartStore((state) => state.addProductItem);

  const hasDiscount = !!originalPrice && originalPrice > price;
  const discount = hasDiscount ? Math.round(((originalPrice! - price) / originalPrice!) * 100) : 0;
  const isOut = outOfStock || badge === 'Out of Stock';
  // "Out of Stock" is conveyed by the overlay + disabled button, so don't also print it as a corner badge.
  const cornerBadge = !hasDiscount && badge && badge !== 'Out of Stock' ? badge : null;

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isAdding || justAdded || isOut) return;
    setIsAdding(true);

    try {
      // If we have a variantId, use it directly; otherwise fetch the default variant for this product.
      let targetVariantId = variantId;

      if (!targetVariantId) {
        const response = await fetch(`/api/products/${slug}/default-variant`);
        if (response.ok) {
          const data = await response.json();
          targetVariantId = data.variantId;
        }
      }

      if (!targetVariantId) {
        // No default variant (e.g. the customer must pick a size/shade): send them to the product page.
        router.push(`/product/${slug}`);
        return;
      }

      const success = await addProductItem(targetVariantId, 1, {
        product_id: id,
        product_name: name,
        price: price,
        image_url: imageUrl || undefined,
      });

      if (success) {
        setJustAdded(true);
        toast.success('Added to cart');
        setTimeout(() => setJustAdded(false), 2000);
      } else {
        toast.error("Couldn't add this item. Please try again.");
      }
    } catch (error) {
      console.error('Failed to add to cart:', error);
      toast.error("Couldn't add this item. Please try again.");
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-white transition-shadow hover:shadow-lg">
      {/* Image: 1:1 */}
      <Link href={`/product/${slug}`} className="relative block aspect-square bg-muted/40" aria-label={name}>
        {hasDiscount && discount > 0 && (
          <span className="absolute left-2 top-2 z-10 rounded-md bg-sale px-1.5 py-0.5 text-[11px] font-bold text-white">
            -{discount}%
          </span>
        )}
        {cornerBadge && (
          <span className="absolute left-2 top-2 z-10 rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">
            {cornerBadge}
          </span>
        )}

        {imageUrl && !imageError ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            priority={priority}
            className={cn(
              "object-contain p-2 transition-transform duration-300 group-hover:scale-105",
              isOut && "opacity-50"
            )}
            onError={() => setImageError(true)}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
            <ImageOff className="h-10 w-10" />
          </div>
        )}

        {isOut && (
          <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-xs font-semibold text-white">
            Out of stock
          </span>
        )}
      </Link>

      {/* Info */}
      <div className="flex flex-1 flex-col p-2.5 md:p-3">
        <Link href={`/product/${slug}`}>
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-5 text-foreground transition-colors hover:text-brand-blue">
            {name}
          </h3>
        </Link>

        {(rating || soldCount) ? (
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            {rating ? (
              <span className="flex items-center gap-0.5">
                <Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden="true" />
                <span className="font-medium text-foreground">{rating.toFixed(1)}</span>
                {reviewCount ? <span>({reviewCount})</span> : null}
              </span>
            ) : null}
            {soldCount ? <span>{soldCount}+ sold</span> : null}
          </div>
        ) : null}

        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="price text-base text-primary md:text-lg">{formatPrice(price)}</span>
          {hasDiscount && (
            <>
              <span className="text-xs tabular-nums text-muted-foreground line-through">{formatPrice(originalPrice!)}</span>
              <span className="text-xs font-semibold text-sale">{discount}% off</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isAdding || isOut}
          aria-label={isOut ? `${name} is out of stock` : `Add ${name} to cart`}
          className={cn(
            "mt-auto flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-2 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50",
            "mt-3",
            justAdded
              ? "border-emerald-600 bg-emerald-600 text-white"
              : "border-brand-blue bg-brand-blue text-white hover:border-brand-blue-dark hover:bg-brand-blue-dark"
          )}
        >
          {isAdding ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Adding...
            </>
          ) : justAdded ? (
            <>
              <Check className="h-4 w-4" />
              Added
            </>
          ) : (
            <>
              <ShoppingCart className="h-4 w-4" />
              {isOut ? 'Sold out' : 'ADD'}
            </>
          )}
        </button>
      </div>
    </article>
  );
}
