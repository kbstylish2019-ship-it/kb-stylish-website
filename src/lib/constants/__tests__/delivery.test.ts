import { DELIVERY_ETA, DELIVERY_OUTSIDE, DELIVERY_POLICY, DELIVERY_SHORT } from '../delivery';

// QA W-23 / S-05: the same cart was promised three different delivery rules. DESIGN-SYSTEM.md fixes ONE.
describe('delivery constant', () => {
  it('states the decided rule', () => {
    expect(DELIVERY_POLICY).toBe(
      'Free delivery inside Kathmandu Valley. Outside the Valley we call you with the delivery charge before dispatch.'
    );
  });

  it('has no "above Rs. 2000" claim anywhere', () => {
    for (const text of [DELIVERY_POLICY, DELIVERY_SHORT, DELIVERY_OUTSIDE, DELIVERY_ETA]) {
      expect(text).not.toMatch(/2,?000/);
      expect(text.toLowerCase()).not.toContain('above');
    }
  });
});
