/**
 * Add-Product wizard validation (QA S-04, 2 Dec 2026).
 *
 * Before: "Next" on an empty step 1 advanced, the Images step said "upload at least one image" but still let you
 * through, and the Review step showed an enabled "Create Product" with Category "—" and 0 images.
 * Now every step has a rule, "Next" is disabled until the step passes, and "Create" is disabled until every
 * step passes. Pure functions so the same rules drive the buttons, the inline message and the tests.
 */

export type WizardStep = 'basic' | 'media' | 'variants' | 'review';

export interface WizardData {
  name: string;
  category: string;
  images: ReadonlyArray<unknown>;
  variants: ReadonlyArray<{ sku?: string | null; price?: number | null }>;
}

export interface StepCheck {
  ok: boolean;
  /** plain-language reason shown under the buttons when `ok` is false */
  message: string | null;
}

const OK: StepCheck = { ok: true, message: null };

export function validateStep(step: WizardStep, d: WizardData): StepCheck {
  switch (step) {
    case 'basic':
      if (!d.name.trim()) return { ok: false, message: 'Give the product a name to continue.' };
      if (!d.category) return { ok: false, message: 'Choose a category to continue.' };
      return OK;
    case 'media':
      if (d.images.length === 0) return { ok: false, message: 'Add at least one photo to continue.' };
      return OK;
    case 'variants': {
      if (d.variants.length === 0) return { ok: false, message: 'Add at least one option (variant) with a price.' };
      const noPrice = d.variants.filter((v) => !(typeof v.price === 'number' && Number.isFinite(v.price) && v.price > 0));
      if (noPrice.length > 0) {
        return { ok: false, message: `Enter a price greater than 0 for every option (${noPrice.length} missing).` };
      }
      const noSku = d.variants.filter((v) => !v.sku || !String(v.sku).trim());
      if (noSku.length > 0) return { ok: false, message: `Every option needs a SKU code (${noSku.length} missing).` };
      return OK;
    }
    case 'review':
      return OK;
  }
}

const ORDER: WizardStep[] = ['basic', 'media', 'variants'];

/** The first step that is not complete, or null when the product can be created. */
export function firstIncompleteStep(d: WizardData): { step: WizardStep; message: string } | null {
  for (const s of ORDER) {
    const c = validateStep(s, d);
    if (!c.ok) return { step: s, message: c.message ?? 'Please complete this step.' };
  }
  return null;
}

export function canCreateProduct(d: WizardData): boolean {
  return firstIncompleteStep(d) === null;
}
