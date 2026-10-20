import { describe, expect, it } from 'vitest';
import { buildOrderItems, hasOrderRequest, isValidMedicineQuantity, validatePrescriptionFile } from './prescriptionValidation';

function fileWithContent(name: string, type: string, content: string) {
  return new File([content], name, { type });
}

describe('customer order request validation', () => {
  it('requires a medicine or a valid prescription', () => {
    expect(hasOrderRequest(0, false, false)).toBe(false);
    expect(hasOrderRequest(0, true, false)).toBe(true);
    expect(hasOrderRequest(1, false, false)).toBe(true);
    expect(hasOrderRequest(0, false, true)).toBe(true);
  });

  it('includes the selected medicine and quantity on submit without requiring the add button', () => {
    expect(isValidMedicineQuantity(1)).toBe(true);
    expect(isValidMedicineQuantity(1.5)).toBe(false);
    expect(isValidMedicineQuantity(1001)).toBe(false);
    expect(buildOrderItems([], 'medicine-1', 2)).toEqual([
      { medicineId: 'medicine-1', quantity: 2 }
    ]);
  });

  it('combines a selected medicine with items already added to the list', () => {
    expect(buildOrderItems(
      [{ id: 'medicine-1', quantity: 2 }, { id: 'medicine-2', quantity: 1 }],
      'medicine-1',
      3
    )).toEqual([
      { medicineId: 'medicine-1', quantity: 5 },
      { medicineId: 'medicine-2', quantity: 1 }
    ]);
  });

  it('accepts a PDF with a header and end marker', async () => {
    const file = fileWithContent('prescription.pdf', 'application/pdf', '%PDF-1.7 synthetic document %%EOF');
    expect(await validatePrescriptionFile(file)).toBeNull();
  });

  it('rejects a PDF with invalid contents', async () => {
    const file = fileWithContent('prescription.pdf', 'application/pdf', 'not a PDF');
    expect(await validatePrescriptionFile(file)).toContain('valid PDF');
  });

  it('rejects an image extension when the contents are not a supported image', async () => {
    const file = fileWithContent('prescription.png', 'image/png', 'not a PNG');
    expect(await validatePrescriptionFile(file)).toContain('valid PDF, JPG, or PNG');
  });

  it('rejects empty and oversized files', async () => {
    const empty = new File([], 'empty.pdf', { type: 'application/pdf' });
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.pdf', { type: 'application/pdf' });
    expect(await validatePrescriptionFile(empty)).toContain('smaller than 5 MB');
    expect(await validatePrescriptionFile(oversized)).toContain('smaller than 5 MB');
  });
});
