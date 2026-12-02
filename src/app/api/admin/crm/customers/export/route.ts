import { NextRequest, NextResponse } from 'next/server';
import { crmRpc } from '@/lib/crm/server';
import { customersToCsv, isCustomerSort, mapCustomerList, todayKathmandu } from '@/lib/crm/mapping';

/**
 * GET /api/admin/crm/customers/export?q=&tag=&sort=&dir=
 * CSV of the customers matching the current search (up to 5,000 rows).
 * Admin check = the RPC itself (crm_list_customers_v1 raises 42501 for non-admins), so there is no second,
 * weaker check here that could drift out of step.
 */
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const sortParam = sp.get('sort') ?? '';
  const res = await crmRpc('crm_list_customers_v1', {
    p_search: (sp.get('q') ?? '').trim().slice(0, 80) || null,
    p_tag: (sp.get('tag') ?? '').trim().toLowerCase().slice(0, 30) || null,
    p_sort: isCustomerSort(sortParam) ? sortParam : 'joined',
    p_dir: sp.get('dir') === 'asc' ? 'asc' : 'desc',
    p_limit: 5000,
    p_offset: 0,
  });

  if (res.status === 'forbidden') return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  if (res.status === 'not_setup') return NextResponse.json({ error: 'The CRM is still being set up' }, { status: 503 });
  if (res.status !== 'ok') return NextResponse.json({ error: 'Could not build the export' }, { status: 500 });

  const list = mapCustomerList(res.data);
  // A payload we cannot read is a failure, not an empty export.
  if (!list) return NextResponse.json({ error: 'Could not read the customer data' }, { status: 502 });

  return new NextResponse(customersToCsv(list.rows), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="kb-customers-${todayKathmandu()}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
