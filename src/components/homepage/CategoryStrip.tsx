'use client';

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Sparkles, 
  Scissors, 
  Droplets, 
  Armchair, 
  Gift, 
  Star, 
  Leaf, 
  Palette,
  Brush,
  Wrench,
  ShieldCheck,
  Sofa,
  Package,
  LayoutGrid,
  type LucideIcon
} from "lucide-react";

// Map category slugs to icons and colors (fallback when no image)
const categoryConfig: Record<string, { icon: LucideIcon; color: string }> = {
  'skincare': { icon: Droplets, color: "bg-pink-100 text-pink-600" },
  'facial-kits': { icon: Sparkles, color: "bg-purple-100 text-purple-600" },
  'hair-care': { icon: Scissors, color: "bg-blue-100 text-blue-600" },
  'hair-styling': { icon: Brush, color: "bg-indigo-100 text-indigo-600" },
  'nail-manicure': { icon: Palette, color: "bg-rose-100 text-rose-600" },
  'salon-tools-equipments': { icon: Wrench, color: "bg-orange-100 text-orange-600" },
  'salon-furniture': { icon: Armchair, color: "bg-amber-100 text-amber-600" },
  'salon-consumables': { icon: Package, color: "bg-teal-100 text-teal-600" },
  'salon-hygiene-safety': { icon: ShieldCheck, color: "bg-green-100 text-green-600" },
  'beauty-spa-equipment': { icon: Sofa, color: "bg-cyan-100 text-cyan-600" },
  'ethnic': { icon: Leaf, color: "bg-emerald-100 text-emerald-600" },
  'formal': { icon: Gift, color: "bg-violet-100 text-violet-600" },
  'streetwear': { icon: Star, color: "bg-yellow-100 text-yellow-600" },
  'activewear': { icon: Star, color: "bg-lime-100 text-lime-600" },
  'peels': { icon: Sparkles, color: "bg-fuchsia-100 text-fuchsia-600" },
};

// Default config for unknown categories
const defaultConfig = { icon: Star, color: "bg-gray-100 text-ink-muted" };

interface Category {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  image_url?: string | null;
}

// Fallback categories if API fails
const fallbackCategories: Category[] = [
  { id: '1', name: "Skincare", slug: "skincare", sort_order: 1 },
  { id: '2', name: "Hair Care", slug: "hair-care", sort_order: 2 },
  { id: '3', name: "Hair Styling", slug: "hair-styling", sort_order: 3 },
  { id: '4', name: "Nail & Manicure", slug: "nail-manicure", sort_order: 4 },
  { id: '5', name: "Salon Tools", slug: "salon-tools-equipments", sort_order: 5 },
  { id: '6', name: "Salon Furniture", slug: "salon-furniture", sort_order: 6 },
  { id: '7', name: "Consumables", slug: "salon-consumables", sort_order: 7 },
  { id: '8', name: "Hygiene & Safety", slug: "salon-hygiene-safety", sort_order: 8 },
];

export default function CategoryStrip() {
  const [categories, setCategories] = useState<Category[]>(fallbackCategories);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchCategories() {
      try {
        const response = await fetch('/api/categories');
        if (response.ok) {
          const data = await response.json();
          if (data.categories && data.categories.length > 0) {
            setCategories(data.categories);
          }
        }
      } catch (error) {
        console.error('Failed to fetch categories:', error);
        // Keep fallback categories
      } finally {
        setIsLoading(false);
      }
    }

    fetchCategories();
  }, []);

  if (isLoading) {
    return (
      <div className="flex gap-4 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex w-[76px] shrink-0 flex-col items-center gap-2 sm:w-[96px]">
            <Skeleton className="h-16 w-16 rounded-full sm:h-20 sm:w-20" />
            <Skeleton className="h-3 w-14" />
          </div>
        ))}
      </div>
    );
  }

  // Category rail (Daraz pattern): one swipeable row of round icons; 64px circles on phones, 80px from sm up.
  // The whole tile (circle + label) is the link, so the tap target is well over 44px.
  const tile = "group flex min-h-11 w-[76px] shrink-0 flex-col items-center gap-1.5 rounded-xl sm:w-[96px]";
  const circle =
    "flex h-16 w-16 items-center justify-center overflow-hidden rounded-full transition-transform group-hover:scale-105 sm:h-20 sm:w-20";

  return (
    <nav aria-label="Shop by category">
      <ul className="snap-rail rail-fade gap-1 pb-1 sm:gap-3">
        <li>
          <Link href="/shop" className={tile}>
            <span className={`${circle} bg-primary text-white`}>
              <LayoutGrid className="h-7 w-7 sm:h-8 sm:w-8" />
            </span>
            <span className="text-center text-xs font-medium leading-tight text-foreground sm:text-sm">All</span>
          </Link>
        </li>
        {categories.slice(0, 12).map((cat) => {
          const config = categoryConfig[cat.slug] || defaultConfig;
          const IconComponent = config.icon;
          const hasImage = cat.image_url && !cat.image_url.includes('unsplash'); // Skip placeholder unsplash images

          return (
            <li key={cat.id}>
              <Link href={`/shop?category=${cat.slug}`} className={tile}>
                {hasImage ? (
                  <span className={`${circle} border-2 border-brand-blue/70 group-hover:border-brand-blue`}>
                    <Image src={cat.image_url!} alt="" width={80} height={80} className="h-full w-full scale-[1.18] object-cover" />
                  </span>
                ) : (
                  <span className={`${circle} ${config.color}`}>
                    <IconComponent className="h-7 w-7 sm:h-8 sm:w-8" />
                  </span>
                )}
                <span className="line-clamp-2 text-center text-xs font-medium leading-tight text-foreground sm:text-sm">
                  {cat.name}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
