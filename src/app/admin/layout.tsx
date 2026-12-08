import React from 'react';
import Link from 'next/link';
import { getAdminAccess } from '@/lib/crm/server';
import { createClient } from '@/lib/supabase/server';

/**
 * One admin guard for every /admin/* page (QA S-10, 2 Dec 2026).
 *
 * Before: each of the 19 admin pages checked the role itself and, for a non-admin, did a silent redirect('/')
 * — the person landed on the home page with no idea why. Now a signed-in non-admin sees a plain
 * "You don't have access" page. The per-page checks stay (defence in depth, and they handle the signed-out
 * redirect with the correct return path, which a layout cannot know).
 *
 * The authority is the database role (`user_has_role`), not user_metadata: user_metadata is writable by the user
 * themself, so the old per-page `user.user_metadata.user_roles.includes('admin')` check is only a UI nicety.
 * Data is protected separately — every admin RPC re-checks the role inside Postgres.
 *
 * Signed-out visitors fall through to the page, whose own check redirects them to /auth/login?redirect=<page>.
 */
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const access = await getAdminAccess();
  if (access !== 'not_admin') return <>{children}</>;

  let email: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    email = data.user?.email ?? null;
  } catch {
    /* showing the e-mail is a courtesy only */
  }

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center px-4 py-16">
      <div className="w-full rounded-xl border border-gray-200 bg-white p-6 text-center shadow-sm" data-testid="admin-no-access">
        <h1 className="text-xl font-semibold text-[#111827]">You don&apos;t have access to this page</h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          The admin area, including the CRM, is for KB Stylish administrators.
          {email ? <> You are signed in as <span className="font-medium text-[#111827]">{email}</span>.</> : null}
        </p>
        <p className="mt-2 text-sm text-[#6B7280]">
          If you should be able to open it, ask the account owner to add the admin role to your account.
        </p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[var(--kb-brand)] px-4 text-sm font-semibold text-white hover:bg-[var(--kb-brand-deep)]">
            Go to the home page
          </Link>
          <Link href="/support" className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-gray-300 px-4 text-sm font-semibold text-[#111827] hover:bg-gray-50">
            Contact support
          </Link>
        </div>
      </div>
    </main>
  );
}
