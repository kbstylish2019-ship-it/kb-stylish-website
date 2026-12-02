import { canCreateProduct, firstIncompleteStep, validateStep, type WizardData } from '../productWizard';

const complete: WizardData = {
  name: 'Argan Hair Oil',
  category: 'cat-1',
  images: [{ url: 'x' }],
  variants: [{ sku: 'ARG-100', price: 450 }],
};

describe('Add-Product wizard validation (QA S-04)', () => {
  it('the exact state reproduced in QA — no name, no category, 0 images — cannot proceed or create', () => {
    const empty: WizardData = { name: '', category: '', images: [], variants: [] };
    expect(validateStep('basic', empty).ok).toBe(false);
    expect(validateStep('media', empty).ok).toBe(false);
    expect(validateStep('variants', empty).ok).toBe(false);
    expect(canCreateProduct(empty)).toBe(false);
  });

  it('step 1 needs a name and a category (whitespace is not a name)', () => {
    expect(validateStep('basic', { ...complete, name: '   ' }).message).toMatch(/name/i);
    expect(validateStep('basic', { ...complete, category: '' }).message).toMatch(/category/i);
    expect(validateStep('basic', complete).ok).toBe(true);
  });

  it('step 2 needs at least one image', () => {
    const c = validateStep('media', { ...complete, images: [] });
    expect(c.ok).toBe(false);
    expect(c.message).toMatch(/photo/i);
    expect(validateStep('media', complete).ok).toBe(true);
  });

  it('step 3 needs at least one variant, every variant priced above 0 and with a SKU', () => {
    expect(validateStep('variants', { ...complete, variants: [] }).ok).toBe(false);
    expect(validateStep('variants', { ...complete, variants: [{ sku: 'A', price: 0 }] }).ok).toBe(false);
    expect(validateStep('variants', { ...complete, variants: [{ sku: 'A', price: -5 }] }).ok).toBe(false);
    expect(validateStep('variants', { ...complete, variants: [{ sku: 'A', price: NaN }] }).ok).toBe(false);
    expect(validateStep('variants', { ...complete, variants: [{ sku: 'A' }] }).ok).toBe(false);
    expect(validateStep('variants', { ...complete, variants: [{ sku: '  ', price: 10 }] }).ok).toBe(false);
    // one good variant does not excuse a bad one
    expect(validateStep('variants', { ...complete, variants: [{ sku: 'A', price: 10 }, { sku: 'B', price: 0 }] }).ok).toBe(false);
    expect(validateStep('variants', complete).ok).toBe(true);
  });

  it('Create is allowed only when every step passes, and the first incomplete step is reported', () => {
    expect(canCreateProduct(complete)).toBe(true);
    expect(firstIncompleteStep(complete)).toBeNull();
    expect(firstIncompleteStep({ ...complete, images: [] })?.step).toBe('media');
    expect(firstIncompleteStep({ ...complete, category: '', images: [] })?.step).toBe('basic');
    expect(firstIncompleteStep({ ...complete, variants: [{ sku: 'A', price: 0 }] })?.step).toBe('variants');
  });
});
