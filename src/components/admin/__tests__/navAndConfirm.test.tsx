/**
 * Regression checks for the 2 Dec 2026 back-office pass:
 *  - no sidebar link may point at a page that does not exist (QA S-03: two vendor links were 404s on every page,
 *    and four admin links were too)
 *  - the confirm dialog that replaced window.confirm() resolves true/false and enforces a typed reason
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ADMIN_NAV_GROUPS, activeNavId } from '../AdminSidebar';
import { vendorNavItems } from '@/components/vendor/VendorSidebar';
import { useConfirm } from '../ConfirmDialog';

jest.mock('next/navigation', () => ({ usePathname: () => '/admin/crm', useRouter: () => ({ refresh: jest.fn(), push: jest.fn() }) }));

const APP = path.join(process.cwd(), 'src', 'app');
/** a route exists if its folder has a page.tsx (dynamic segments are not used in nav hrefs) */
const routeExists = (href: string) => fs.existsSync(path.join(APP, ...href.split('/').filter(Boolean), 'page.tsx'));

describe('navigation never links to a missing page', () => {
  it('every admin sidebar href has a page', () => {
    const missing = ADMIN_NAV_GROUPS.flatMap((g) => g.items).filter((i) => !routeExists(i.href)).map((i) => i.href);
    expect(missing).toEqual([]);
  });
  it('every vendor sidebar href has a page (for a combo-authorised vendor too)', () => {
    const items = vendorNavItems('365bd0ab-e135-45c5-bd24-a907de036287');
    expect(items.map((i) => i.id)).toEqual(expect.arrayContaining(['analytics', 'support', 'combos']));
    expect(items.filter((i) => !routeExists(i.href)).map((i) => i.href)).toEqual([]);
  });
  it('vendor Support goes to the shared /support page', () => {
    expect(vendorNavItems().find((i) => i.id === 'support')?.href).toBe('/support');
  });
  it('CRM is the first admin group and the CRM sub-pages are all listed', () => {
    expect(ADMIN_NAV_GROUPS[0].id).toBe('crm');
    expect(ADMIN_NAV_GROUPS[0].items.map((i) => i.href)).toEqual([
      '/admin/crm', '/admin/crm/customers', '/admin/crm/bookings', '/admin/crm/loyalty', '/admin/crm/posters',
    ]);
  });
  it('highlights the most specific item', () => {
    expect(activeNavId('/admin/crm')).toBe('crm-overview');
    expect(activeNavId('/admin/crm/customers/abc-123')).toBe('crm-customers');
    expect(activeNavId('/admin/users')).toBe('users');
    expect(activeNavId('/somewhere/else')).toBeNull();
  });
});

function Harness({ onResult }: { onResult: (v: unknown) => void }) {
  const [confirm, dialog, askReason] = useConfirm();
  return (
    <>
      <button onClick={async () => onResult(await confirm({ title: 'Delete it?', confirmLabel: 'Delete', tone: 'danger' }))}>ask</button>
      <button onClick={async () => onResult(await askReason({ title: 'Cancel it?', reason: { label: 'Reason', minLength: 3 } }))}>ask-reason</button>
      {dialog}
    </>
  );
}

describe('useConfirm (replaces window.confirm)', () => {
  it('resolves true when confirmed, false when cancelled', async () => {
    const results: unknown[] = [];
    render(<Harness onResult={(v) => results.push(v)} />);

    fireEvent.click(screen.getByText('ask'));
    expect(await screen.findByText('Delete it?')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('confirm-ok'));
    await waitFor(() => expect(results).toEqual([true]));

    fireEvent.click(screen.getByText('ask'));
    await screen.findByText('Delete it?');
    fireEvent.click(screen.getByText('Go back'));
    await waitFor(() => expect(results).toEqual([true, false]));
  });

  it('keeps the confirm button disabled until the reason is long enough, then returns the text', async () => {
    const results: unknown[] = [];
    render(<Harness onResult={(v) => results.push(v)} />);
    fireEvent.click(screen.getByText('ask-reason'));
    await screen.findByText('Cancel it?');
    expect(screen.getByTestId('confirm-ok')).toBeDisabled();
    fireEvent.change(screen.getByTestId('confirm-reason'), { target: { value: 'ab' } });
    expect(screen.getByTestId('confirm-ok')).toBeDisabled();
    fireEvent.change(screen.getByTestId('confirm-reason'), { target: { value: 'customer called' } });
    expect(screen.getByTestId('confirm-ok')).toBeEnabled();
    fireEvent.click(screen.getByTestId('confirm-ok'));
    await waitFor(() => expect(results).toEqual(['customer called']));
  });

  it('returns null when a reason dialog is dismissed', async () => {
    const results: unknown[] = [];
    render(<Harness onResult={(v) => results.push(v)} />);
    fireEvent.click(screen.getByText('ask-reason'));
    await screen.findByText('Cancel it?');
    fireEvent.click(screen.getByText('Go back'));
    await waitFor(() => expect(results).toEqual([null]));
  });
});
