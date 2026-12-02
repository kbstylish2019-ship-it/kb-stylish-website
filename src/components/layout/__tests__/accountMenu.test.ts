import { buildMenuGroups, primaryRoleLabel } from '../accountMenu';

// QA S-11 (2026-11-30): the user menu listed "My Bookings" twice (customer /bookings and stylist /stylist/bookings)
// with no group labels. These pin the 2 Dec 2026 fix.
describe('account menu groups', () => {
  const hrefs = (roles: string[]) => buildMenuGroups(roles).flatMap((g) => g.items.map((i) => i.href));
  const labels = (roles: string[]) => buildMenuGroups(roles).flatMap((g) => g.items.map((i) => i.label));

  it('gives every signed-in customer a "My account" group', () => {
    const groups = buildMenuGroups(['customer']);
    expect(groups.map((g) => g.heading)).toEqual(['My account']);
  });

  it('never lists "My Bookings" (or any href) twice for a multi-role user', () => {
    const roles = ['customer', 'vendor', 'stylist', 'admin'];
    const all = hrefs(roles);
    expect(new Set(all).size).toBe(all.length);
    expect(labels(roles).filter((l) => l === 'My Bookings')).toHaveLength(1);
  });

  it('groups role links under their own headings', () => {
    const headings = buildMenuGroups(['customer', 'vendor', 'stylist', 'admin']).map((g) => g.heading);
    expect(headings).toEqual(['My account', 'Admin', 'Vendor', 'Stylist']);
  });

  it('links admins to the CRM', () => {
    expect(hrefs(['admin'])).toContain('/admin/crm/customers');
    expect(labels(['admin'])).toContain('CRM');
    expect(hrefs(['customer'])).not.toContain('/admin/crm/customers');
  });

  it('does not link the vendor Analytics / Support pages that 404 (QA S-03)', () => {
    const all = hrefs(['vendor']);
    expect(all).not.toContain('/vendor/analytics');
    expect(all).not.toContain('/vendor/support');
  });

  it('labels the primary role', () => {
    expect(primaryRoleLabel(['customer', 'stylist'])).toBe('Stylist');
    expect(primaryRoleLabel([])).toBe('Customer');
  });
});
