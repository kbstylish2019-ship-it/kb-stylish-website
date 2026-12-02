import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * GET /api/products/[slug]/default-variant
 * Returns the default variant ID for a product (first available variant with stock)
 * Used by MarketplaceProductCard for quick add-to-cart functionality
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const cookieStore = await cookies();
    
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // Ignore - called from Server Component
            }
          },
        },
      }
    );

    // 2026-11-30 (QA W-08): read through the SAME RPC the product page uses
    // (apiClient.fetchProductBySlug -> get_product_with_variants, SECURITY DEFINER,
    // granted to anon). The previous direct `.from('products').eq('status','active')`
    // returned 404 "Product not found" for every real product on production, so the
    // card's ADD button always fell through to a redirect. The RPC filters on
    // is_active itself, so no `status` column is involved.
    const { data, error } = await supabase
      .rpc('get_product_with_variants', { product_slug: slug })
      .single<{
        product: any;
        variants: any[] | null;
        inventory: Record<string, any> | null;
      }>();

    if (error || !data || !data.product) {
      // An RPC error is not the same as "no such product" - say which, so a
      // broken lookup is never mistaken for a legitimately missing product.
      if (error) {
        console.error('default-variant RPC error:', error);
        return NextResponse.json({ error: 'Failed to fetch variants' }, { status: 500 });
      }
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const product = data.product;
    const variants = data.variants || [];
    const inventory = data.inventory || {};
    const stockOf = (v: any): number => Number(inventory[v.id]?.quantity_available) || 0;

    // Prefer the first variant that has stock, else the first variant (RPC orders by price).
    const defaultVariant = variants.find((v: any) => stockOf(v) > 0) ?? variants[0];

    if (!defaultVariant) {
      return NextResponse.json(
        { error: 'No variants available for this product' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      variantId: defaultVariant.id,
      productId: product.id,
      productName: product.name,
      price: defaultVariant.price || product.price,
      sku: defaultVariant.sku,
      attributes: defaultVariant.attributes,
      stock: stockOf(defaultVariant),
    });
  } catch (error) {
    console.error('Default variant API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
