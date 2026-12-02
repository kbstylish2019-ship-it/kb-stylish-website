import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createServerClient } from '@supabase/ssr';
import CrmClient from '@/components/admin/CrmClient';
import { fetchAdminCrmStats } from '@/lib/crmApi';

export const metadata = {
  title: 'Loyalty | CRM | KB Stylish Admin',
};
export const dynamic = 'force-dynamic';

/**
 * The loyalty programme screen (stamps, vouchers, salon QR claims, per-customer loyalty status).
 * Moved here from /admin/crm on 2 Dec 2026 when /admin/crm became the CRM Overview; behaviour unchanged.
 * The shell (sidebar + CRM sub-nav) comes from admin/crm/layout.tsx.
 */
async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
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
            // Ignore - Server Component limitation
          }
        },
      },
    }
  );
}

export default async function AdminCrmLoyaltyPage() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect('/auth/login?redirect=/admin/crm/loyalty');
  }

  const userRoles = user.user_metadata?.user_roles || user.app_metadata?.user_roles || [];
  if (!userRoles.includes('admin')) {
    redirect('/');
  }

  const { data: { session } } = await supabase.auth.getSession();
  const stats = session ? await fetchAdminCrmStats(session.access_token) : null;

  if (!stats) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
        <h2 className="text-lg font-semibold text-red-700">We couldn&apos;t load the loyalty programme</h2>
        <p className="mt-2 text-sm text-red-600">
          This is a problem on our side, not an empty list. Please refresh the page or try again in a minute.
        </p>
      </div>
    );
  }

  return <CrmClient initialStats={stats} />;
}
