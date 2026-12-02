"use client";
import React, { useState, useMemo, useRef, useEffect } from "react";
import toast from 'react-hot-toast';
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ProductDetail, ProductVariant } from "@/lib/types";
import {
  ChevronRight,
  Star,
  Share2,
  Truck,
  ShieldCheck,
  RotateCcw,
  Minus,
  Plus,
  ShoppingCart,
  Check,
  Store,
  Zap,
  Banknote,
} from "lucide-react";
import { useDecoupledCartStore } from "@/lib/store/decoupledCartStore";
import { DELIVERY_ETA, DELIVERY_POLICY, DELIVERY_SHORT } from "@/lib/constants/delivery";
import { cn } from "@/lib/utils";

type ProductSelection = { [key: string]: string | undefined };

function findVariant(variants: ProductVariant[], selection: ProductSelection) {
  return variants.find((v) =>
    Object.entries(selection).every(([k, val]) => val && v.options[k] === val)
  );
}

const formatPrice = (amount: number) => `Rs. ${amount.toLocaleString('en-NP')}`;

/**
 * Product page (2 Dec 2026 redesign): swipeable gallery, price block, 44px variant chips + qty stepper, the delivery
 * line from the single delivery constant, and a STICKY Add-to-cart / Buy-now bar on phones (the page has no bottom nav
 * here - BottomNav hides on /product - so the bar owns the bottom edge).
 *
 * Behaviour changes worth knowing:
 *  - The wishlist heart is gone (QA W-14): it only toggled local state, never saved anything.
 *  - Options with a single value (and single-variant products) are pre-selected.
 *  - If the customer taps Add/Buy before choosing every option, we say which option is missing and scroll to it. It
 *    used to silently add variant[0] while the page still said "Select", i.e. the customer could buy the wrong size.
 *  - The made-up "4.8 Seller Rating" is no longer shown (it was a hardcoded constant, not data).
 */
export default function ProductDetailClient({ product }: { product: ProductDetail }) {
  const router = useRouter();
  const optionsRef = useRef<HTMLDivElement>(null);

  const initial = useMemo<ProductSelection>(() => {
    const sel: ProductSelection = Object.fromEntries(product.options.map((o) => [o.name, undefined]));
    for (const o of product.options) {
      if (o.values.length === 1) sel[o.name] = o.values[0];
    }
    return sel;
  }, [product.options]);

  const [selection, setSelection] = useState<ProductSelection>(initial);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const touchX = useRef<number | null>(null);

  const addProductItem = useDecoupledCartStore((state) => state.addProductItem);

  const selectedVariant = useMemo(
    () => findVariant(product.variants, selection),
    [product.variants, selection]
  );

  const missingOption = product.options.find((o) => !selection[o.name]);
  const needsSelection = product.options.length > 0 && (!!missingOption || !selectedVariant);

  const currentPrice = selectedVariant?.price ?? product.price;
  const currentStock = selectedVariant?.stock ?? 0;
  const isInStock = product.stockStatus !== 'out_of_stock' && (needsSelection ? true : currentStock > 0);
  const maxQty = Math.max(1, Math.min(needsSelection ? 10 : currentStock, 10));

  const hasCompare = !!product.compareAtPrice && product.compareAtPrice > currentPrice;
  const discount = hasCompare
    ? Math.round(((product.compareAtPrice! - currentPrice) / product.compareAtPrice!) * 100)
    : 0;

  // Keep quantity inside the stock of the newly chosen variant.
  useEffect(() => {
    setQuantity((q) => Math.min(q, maxQty));
  }, [maxQty]);

  const handleQuantityChange = (delta: number) => {
    const next = quantity + delta;
    if (next >= 1 && next <= maxQty) setQuantity(next);
  };

  const promptSelection = () => {
    toast.error(`Please select ${missingOption ? missingOption.name.toLowerCase() : 'an option'} first`);
    optionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied');
      }
    } catch {
      /* user dismissed the share sheet */
    }
  };

  const addToCart = async (): Promise<boolean> => {
    const variantId = selectedVariant?.id || product.variants[0]?.id || product.id;
    return addProductItem(variantId, quantity, {
      product_id: product.id,
      product_name: product.name,
      price: currentPrice,
      image_url: product.images[0]?.url,
    });
  };

  const handleAddToCart = async () => {
    if (needsSelection && !selectedVariant) return promptSelection();
    if (!isInStock) return;

    setIsAddingToCart(true);
    try {
      const success = await addToCart();
      if (success) {
        setAddedToCart(true);
        toast.success('Added to cart');
        setTimeout(() => setAddedToCart(false), 2000);
      } else {
        // addProductItem returns false on a handled failure (stock, network, auth).
        // Previously nothing happened at all: the button simply reset, so the
        // customer had no way to tell the item had not been added.
        toast.error('Could not add this to your cart. Please check your connection and try again.');
      }
    } catch (error) {
      console.error('Failed to add to cart:', error);
      toast.error('Something went wrong. Please try again, or call us on 9801227448.');
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleBuyNow = async () => {
    if (needsSelection && !selectedVariant) return promptSelection();
    if (!isInStock) return;

    setIsBuyingNow(true);
    try {
      const success = await addToCart();
      if (success) {
        router.push('/checkout');
      } else {
        toast.error('Could not start checkout. Please check your connection and try again.');
      }
    } catch (error) {
      console.error('Failed to buy now:', error);
      toast.error('Something went wrong. Please try again, or call us on 9801227448.');
    } finally {
      setIsBuyingNow(false);
    }
  };

  const images = product.images;
  const swipe = (dx: number) => {
    if (Math.abs(dx) < 40 || images.length < 2) return;
    setSelectedImage((i) => (dx < 0 ? Math.min(i + 1, images.length - 1) : Math.max(i - 1, 0)));
  };

  const stockLine = needsSelection ? (
    <span className="text-sm text-muted-foreground">Choose options to see availability</span>
  ) : isInStock ? (
    currentStock <= 5 ? (
      <span className="flex items-center gap-1.5 text-sm font-medium text-amber-700">
        <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-amber-500" />
        Only {currentStock} left
      </span>
    ) : (
      <span className="flex items-center gap-1 text-sm font-medium text-emerald-700">
        <Check className="h-4 w-4" />
        In stock
      </span>
    )
  ) : (
    <span className="text-sm font-semibold text-sale">Out of stock</span>
  );

  const addDisabled = isAddingToCart || (!needsSelection && !isInStock);
  const buyDisabled = isBuyingNow || (!needsSelection && !isInStock);

  const addButton = (
    <button
      type="button"
      onClick={handleAddToCart}
      disabled={addDisabled}
      className={cn(
        "flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[10px] border-2 text-base font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50",
        addedToCart
          ? "border-emerald-600 bg-emerald-600 text-white"
          : "border-primary bg-white text-primary hover:bg-secondary"
      )}
    >
      {addedToCart ? (
        <>
          <Check className="h-5 w-5" /> Added
        </>
      ) : isAddingToCart ? (
        'Adding...'
      ) : (
        <>
          <ShoppingCart className="h-5 w-5" /> Add to cart
        </>
      )}
    </button>
  );

  const buyButton = (
    <button
      type="button"
      onClick={handleBuyNow}
      disabled={buyDisabled}
      className={cn(
        "flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-primary text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
      )}
    >
      {isBuyingNow ? (
        'Processing...'
      ) : (
        <>
          <Zap className="h-5 w-5" /> Buy now
        </>
      )}
    </button>
  );

  return (
    // pb-24 on phones: room for the sticky bar so it never covers the description / footer links.
    <div className="min-h-screen bg-background pb-24 md:pb-0">
      {/* Breadcrumb */}
      <div className="border-b border-border bg-white">
        <div className="mx-auto max-w-7xl px-3 py-2 sm:px-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 overflow-hidden text-sm text-muted-foreground">
            <Link href="/" className="inline-flex min-h-9 shrink-0 items-center hover:text-primary">Home</Link>
            <ChevronRight className="h-4 w-4 shrink-0" />
            <Link href="/shop" className="inline-flex min-h-9 shrink-0 items-center hover:text-primary">Shop</Link>
            <ChevronRight className="h-4 w-4 shrink-0" />
            <span className="truncate font-medium text-foreground">{product.name}</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-0 py-0 sm:px-4 md:py-6">
        <div className="overflow-hidden bg-white md:rounded-xl md:border md:border-border md:shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-2">
            {/* Gallery */}
            <div className="border-b border-border p-3 md:p-6 lg:border-b-0 lg:border-r">
              <div
                className="relative aspect-square overflow-hidden rounded-xl bg-muted/40"
                onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
                onTouchEnd={(e) => {
                  if (touchX.current !== null) swipe(e.changedTouches[0].clientX - touchX.current);
                  touchX.current = null;
                }}
              >
                {discount > 0 && (
                  <span className="absolute left-3 top-3 z-10 rounded-md bg-sale px-2.5 py-1 text-sm font-bold text-white">
                    -{discount}%
                  </span>
                )}
                {images[selectedImage] && (
                  <Image
                    src={images[selectedImage].url}
                    alt={images[selectedImage].alt}
                    fill
                    className="object-contain p-4 md:p-8"
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    priority
                  />
                )}
                {images.length > 1 && (
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white">
                    {selectedImage + 1} / {images.length}
                  </span>
                )}
              </div>

              {images.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-hide" role="tablist" aria-label="Product images">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={selectedImage === idx}
                      aria-label={`View image ${idx + 1}`}
                      onClick={() => setSelectedImage(idx)}
                      className={cn(
                        "h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white transition-colors",
                        selectedImage === idx ? "border-primary" : "border-border hover:border-muted-foreground/50"
                      )}
                    >
                      <Image src={img.url} alt="" width={64} height={64} className="h-full w-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Info */}
            <div className="p-4 md:p-6">
              {product.badges && product.badges.length > 0 && (
                <div className="mb-2 flex gap-2">
                  {product.badges.map((badge) => (
                    <span key={badge} className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-white">
                      {badge}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-start justify-between gap-3">
                <h1 className="text-xl font-bold leading-tight text-foreground lg:text-2xl">{product.name}</h1>
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share this product"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
                >
                  <Share2 className="h-5 w-5" />
                </button>
              </div>

              {/* Rating */}
              <div className="mt-2 flex items-center gap-2 text-sm">
                {product.reviewCount > 0 ? (
                  <>
                    <span className="flex items-center gap-0.5" aria-hidden="true">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={cn("h-4 w-4", i < Math.round(product.avgRating) ? "fill-gold text-gold" : "text-gray-300")}
                        />
                      ))}
                    </span>
                    <span className="font-semibold text-foreground">{product.avgRating.toFixed(1)}</span>
                    <span className="text-muted-foreground">({product.reviewCount} {product.reviewCount === 1 ? 'review' : 'reviews'})</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">No reviews yet</span>
                )}
              </div>

              {/* Price block */}
              <div className="mt-4 rounded-xl bg-secondary/60 p-4">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="price text-3xl text-primary">{formatPrice(currentPrice)}</span>
                  {hasCompare && (
                    <>
                      <span className="text-lg tabular-nums text-muted-foreground line-through">
                        {formatPrice(product.compareAtPrice!)}
                      </span>
                      <span className="rounded-md bg-sale px-2 py-0.5 text-sm font-bold text-white">-{discount}%</span>
                    </>
                  )}
                </div>
                {hasCompare && (
                  <p className="mt-1 text-sm font-medium text-emerald-700">
                    You save {formatPrice(product.compareAtPrice! - currentPrice)}
                  </p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">Inclusive of all taxes</p>
              </div>

              {/* Delivery line - from the single delivery constant (QA W-23 / S-05) */}
              <div className="mt-3 flex items-start gap-3 rounded-xl border border-border p-3 text-sm">
                <Truck className="mt-0.5 h-5 w-5 shrink-0 text-brand-blue" />
                <div>
                  <p className="font-semibold text-foreground">{DELIVERY_SHORT}</p>
                  <p className="text-muted-foreground">{DELIVERY_ETA}. Outside the Valley we call you with the delivery charge before dispatch.</p>
                </div>
              </div>

              {/* Seller */}
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-border p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                  <Store className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Sold by</p>
                  <p className="truncate text-sm font-semibold text-foreground">{product.vendor.name}</p>
                </div>
                <Link
                  href={`/vendor/${product.vendor.id}`}
                  className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand-blue hover:underline"
                >
                  Visit store
                </Link>
              </div>

              {/* Options */}
              {product.options.length > 0 && (
                <div ref={optionsRef} className="mt-5 space-y-4">
                  {product.options.map((option) => (
                    <fieldset key={option.id}>
                      <legend className="mb-2 text-sm font-semibold text-foreground">
                        {option.name}:{' '}
                        <span className={cn("font-medium", selection[option.name] ? "text-brand-blue" : "text-muted-foreground")}>
                          {selection[option.name] || 'Select'}
                        </span>
                      </legend>
                      <div className="flex flex-wrap gap-2">
                        {option.values.map((value) => {
                          const isSelected = selection[option.name] === value;
                          const variantsWithValue = product.variants.filter((v) => v.options[option.name] === value);
                          const hasStock = variantsWithValue.some((v) => (v.stock || 0) > 0);
                          const isUnavailable = variantsWithValue.length > 0 && !hasStock;

                          return (
                            <button
                              key={value}
                              type="button"
                              onClick={() => !isUnavailable && setSelection((prev) => ({ ...prev, [option.name]: value }))}
                              disabled={isUnavailable}
                              aria-pressed={isSelected}
                              title={isUnavailable ? 'Out of stock' : undefined}
                              className={cn(
                                "min-h-11 min-w-11 rounded-full border-2 px-4 text-sm font-medium transition-colors",
                                isUnavailable
                                  ? "cursor-not-allowed border-border bg-muted text-muted-foreground line-through"
                                  : isSelected
                                    ? "border-primary bg-secondary text-primary"
                                    : "border-border text-foreground hover:border-primary/50"
                              )}
                            >
                              {value}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}
                </div>
              )}

              {/* Quantity */}
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <div>
                  <span id="qty-label" className="mb-2 block text-sm font-semibold text-foreground">Quantity</span>
                  <div role="group" aria-labelledby="qty-label" className="flex items-center rounded-[10px] border border-input">
                    <button
                      type="button"
                      onClick={() => handleQuantityChange(-1)}
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="flex h-11 w-11 items-center justify-center hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-12 text-center font-semibold tabular-nums" aria-live="polite">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => handleQuantityChange(1)}
                      disabled={quantity >= maxQty}
                      aria-label="Increase quantity"
                      className="flex h-11 w-11 items-center justify-center hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-col gap-0.5 self-end pb-1.5">
                  {stockLine}
                  {selectedVariant?.sku && <span className="text-xs text-muted-foreground">SKU: {selectedVariant.sku}</span>}
                </div>
              </div>

              {/* Desktop / tablet actions (phones use the sticky bar below) */}
              <div className="mt-6 hidden gap-3 md:flex">
                {addButton}
                {buyButton}
              </div>

              {/* Trust row */}
              <ul className="mt-6 grid grid-cols-3 gap-2 text-center">
                {[
                  { icon: Banknote, title: 'Cash on delivery', sub: 'Pay when it arrives' },
                  { icon: ShieldCheck, title: 'Genuine product', sub: '100% authentic' },
                  { icon: RotateCcw, title: 'Easy returns', sub: `${product.returns?.days || 7}-day policy` },
                ].map((t) => (
                  <li key={t.title} className="rounded-xl bg-muted/60 p-2.5">
                    <t.icon className="mx-auto mb-1 h-6 w-6 text-brand-blue" />
                    <p className="text-xs font-semibold leading-tight text-foreground">{t.title}</p>
                    <p className="text-[11px] leading-tight text-muted-foreground">{t.sub}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Description */}
          <div className="border-t border-border p-4 md:p-6">
            <h2 className="mb-3 text-lg font-bold text-foreground">Product description</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/80">{product.description}</p>
          </div>

          {/* Shipping & returns */}
          <div className="border-t border-border bg-muted/40 p-4 md:p-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <h3 className="mb-2 font-semibold text-foreground">Delivery</h3>
                <ul className="space-y-1 text-sm text-foreground/80">
                  <li>• {DELIVERY_POLICY}</li>
                  <li>• {DELIVERY_ETA}</li>
                  {product.shipping?.codAvailable && <li>• Cash on delivery available</li>}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 font-semibold text-foreground">Returns</h3>
                <ul className="space-y-1 text-sm text-foreground/80">
                  <li>• {product.returns?.days || 7}-day easy return</li>
                  <li>• {product.returns?.summary || 'Return unused items with original packaging'}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Phone: sticky Add-to-cart / Buy-now bar */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_14px_rgba(0,0,0,0.08)] md:hidden"
        role="region"
        aria-label="Purchase actions"
      >
        <div className="mx-auto flex max-w-md gap-2">
          {addButton}
          {buyButton}
        </div>
      </div>
    </div>
  );
}
