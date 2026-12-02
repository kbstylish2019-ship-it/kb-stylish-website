import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * POST /api/admin/stylists/delete  { user_id }
 * Admin-only. Deletes a stylist who has NO bookings (RPC admin_delete_stylist, _MIGRATIONS/002).
 * If they have bookings the RPC refuses with code HAS_BOOKINGS and we answer 409 so the UI can offer "Deactivate" instead.
 * If the migration is not applied yet (PGRST202) we say so in plain words rather than failing silently.
 */
export async function POST(req: NextRequest) {
  try {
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

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Please sign in again.' }, { status: 401 });
    }

    const { data: isAdmin, error: roleError } = await supabase.rpc('user_has_role', {
      user_uuid: user.id,
      role_name: 'admin',
    });
    if (roleError || !isAdmin) {
      return NextResponse.json({ success: false, error: 'Only admins can delete stylists.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const userId = body?.user_id;
    if (typeof userId !== 'string' || !/^[0-9a-f-]{36}$/i.test(userId)) {
      return NextResponse.json({ success: false, error: 'Missing stylist.' }, { status: 400 });
    }

    const { data, error: rpcError } = await supabase.rpc('admin_delete_stylist', { p_user_id: userId });

    if (rpcError) {
      if (rpcError.code === 'PGRST202') {
        return NextResponse.json(
          { success: false, code: 'NOT_SET_UP', error: 'Delete is not switched on yet. You can deactivate this stylist instead.' },
          { status: 501 }
        );
      }
      console.error('[Delete Stylist] RPC error:', rpcError);
      return NextResponse.json({ success: false, error: "We couldn't delete this stylist. Please try again." }, { status: 500 });
    }

    if (!data?.success) {
      const status = data?.code === 'HAS_BOOKINGS' ? 409 : data?.code === 'NOT_FOUND' ? 404 : data?.code === 'FORBIDDEN' ? 403 : 500;
      return NextResponse.json(
        { success: false, code: data?.code ?? 'UNKNOWN', error: data?.error ?? "We couldn't delete this stylist." },
        { status }
      );
    }

    return NextResponse.json({ success: true, message: `${data.display_name ?? 'Stylist'} was deleted.` });
  } catch (error) {
    console.error('[Delete Stylist] Unexpected error:', error);
    return NextResponse.json({ success: false, error: "We couldn't delete this stylist. Please try again." }, { status: 500 });
  }
}
