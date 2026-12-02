import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * POST /api/admin/curation/reorder-recommendations
 * Body: { source_product_id: string, ordered_ids: string[] }  (recommendation row ids, first = shown first)
 *
 * Added 2 Dec 2026 (build A, item 8): the recommendations screen had add/remove only, so the order shoppers saw was
 * whatever order rows happened to be inserted in. RLS policy `recommendations_admin_write` already lets an admin
 * UPDATE product_recommendations, so this needs no migration. Each update is scoped by source_product_id as well as
 * id, so a stale or forged id list cannot move another product's rows.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const source = body?.source_product_id;
    const ids: unknown = body?.ordered_ids;

    if (typeof source !== 'string' || !UUID.test(source) || !Array.isArray(ids) || ids.length === 0 || ids.length > 50
      || !ids.every((x) => typeof x === 'string' && UUID.test(x)) || new Set(ids).size !== ids.length) {
      return NextResponse.json({ success: false, error: 'Invalid order list' }, { status: 400 });
    }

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
              cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
            } catch {
              // Server Component limitation
            }
          },
        },
      }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Please sign in again' }, { status: 401 });
    }
    const { data: isAdmin, error: roleError } = await supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'admin' });
    if (roleError || !isAdmin) {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 });
    }

    const results = await Promise.all(
      (ids as string[]).map((id, index) =>
        supabase
          .from('product_recommendations')
          .update({ display_order: index, updated_at: new Date().toISOString() })
          .eq('id', id)
          .eq('source_product_id', source)
          .select('id')
      )
    );

    const failed = results.find((r) => r.error);
    if (failed?.error) {
      console.error('[reorder-recommendations]', failed.error);
      return NextResponse.json({ success: false, error: 'Could not save the new order' }, { status: 500 });
    }
    // An update that matched no row is not success: it means the list on screen was stale (row removed elsewhere).
    const missing = results.filter((r) => !r.data || r.data.length === 0).length;
    if (missing > 0) {
      return NextResponse.json({ success: false, error: 'This list changed in another window. Reload and try again.' }, { status: 409 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[reorder-recommendations] unexpected', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
