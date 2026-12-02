import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { pickBranchCode } from '@/lib/crm/branchCode';

/**
 * POST /api/admin/branches/:id/referral-code — give a salon that has NO code one (W-AD3, 2 Dec 2026).
 *
 * Same admin pattern as the sibling branch routes: the caller's own session, `user_has_role(admin)` checked here,
 * and RLS policy kb_branches_admin_all checked again by Postgres. Never overwrites: the UPDATE is conditional on
 * referral_code IS NULL, so a double-click or a race returns the code that is already there.
 * The code rule lives in src/lib/crm/branchCode.ts (the July 2026 backfill migration's rule).
 */
async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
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
  });
}

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: branchId } = await params;
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    const { data: isAdmin } = await supabase.rpc('user_has_role', { user_uuid: user.id, role_name: 'admin' });
    if (!isAdmin) {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 });
    }

    const { data: branch, error: branchError } = await supabase
      .from('kb_branches')
      .select('id, name, referral_code')
      .eq('id', branchId)
      .maybeSingle();
    if (branchError) {
      console.error('referral-code: branch lookup failed', branchError);
      return NextResponse.json({ success: false, error: 'Could not load the salon' }, { status: 500 });
    }
    if (!branch) {
      return NextResponse.json({ success: false, error: 'Salon not found' }, { status: 404 });
    }
    if (branch.referral_code) {
      return NextResponse.json({ success: true, code: branch.referral_code, alreadySet: true });
    }

    // Two attempts: the second covers another admin taking the same code between our read and our write
    // (the unique index raises 23505).
    for (let attempt = 0; attempt < 2; attempt++) {
      const { data: all, error: listError } = await supabase.from('kb_branches').select('referral_code').not('referral_code', 'is', null);
      if (listError) {
        console.error('referral-code: code list failed', listError);
        return NextResponse.json({ success: false, error: 'Could not check existing codes' }, { status: 500 });
      }
      // An empty list here would mean "the lookup was wrong", not "no codes": at least 14 salons already have one.
      const code = pickBranchCode(branch.name, (all ?? []).map((r) => r.referral_code as string | null));
      if (!code) {
        return NextResponse.json(
          { success: false, error: 'This salon name has no letters or numbers to make a code from. Rename the salon first.' },
          { status: 400 }
        );
      }

      const { data: updated, error: updateError } = await supabase
        .from('kb_branches')
        .update({ referral_code: code, updated_at: new Date().toISOString() })
        .eq('id', branchId)
        .is('referral_code', null)
        .select('referral_code');

      if (updateError) {
        if (updateError.code === '23505' && attempt === 0) continue;
        console.error('referral-code: update failed', updateError);
        return NextResponse.json({ success: false, error: 'Could not save the code' }, { status: 500 });
      }
      if (!updated || updated.length === 0) {
        // Zero rows: either someone set a code meanwhile, or RLS hid the row. Re-read to tell which.
        const { data: again } = await supabase.from('kb_branches').select('referral_code').eq('id', branchId).maybeSingle();
        if (again?.referral_code) return NextResponse.json({ success: true, code: again.referral_code, alreadySet: true });
        return NextResponse.json({ success: false, error: 'The code was not saved (no row updated)' }, { status: 500 });
      }
      return NextResponse.json({ success: true, code: updated[0].referral_code });
    }
    return NextResponse.json({ success: false, error: 'That code was just taken — please try again' }, { status: 409 });
  } catch (error) {
    console.error('referral-code: unexpected error', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
