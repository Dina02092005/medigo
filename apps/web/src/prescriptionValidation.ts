const MAX_PRESCRIPTION_SIZE = 5 * 1024 * 1024;

function readSlice(file: File, start: number, end?: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error || new Error('Could not read prescription file'));
    reader.readAsArrayBuffer(file.slice(start, end));
  });
}

export async function validatePrescriptionFile(file: File): Promise<string | null> {
  if (!file.size || file.size > MAX_PRESCRIPTION_SIZE) {
    return 'Prescription must be smaller than 5 MB.';
  }

  const header = await readSlice(file, 0, 1024);
  const tail = await readSlice(file, Math.max(0, file.size - 1024));
  const headerText = new TextDecoder().decode(header);
  const tailText = new TextDecoder().decode(tail);
  const isPdf = headerText.includes('%PDF-') && tailText.includes('%%EOF');
  const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e &&
    header[3] === 0x47 && header[4] === 0x0d && header[5] === 0x0a &&
    header[6] === 0x1a && header[7] === 0x0a;
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;

  if (isPdf) {
    return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
      ? null
      : 'The selected file is not identified as a PDF.';
  }

  if (isPng || isJpeg) {
    const mimeType = isPng ? 'image/png' : 'image/jpeg';
    const extension = isPng ? /\.png$/i : /\.jpe?g$/i;
    if (file.type !== mimeType && !extension.test(file.name)) {
      return 'The selected image file type does not match its contents.';
    }

    if (typeof createImageBitmap === 'function') {
      try {
        const image = await createImageBitmap(file);
        const validDimensions = image.width > 0 && image.height > 0;
        image.close();
        return validDimensions ? null : 'The selected image is invalid.';
      } catch {
        return 'The selected image is damaged or unreadable.';
      }
    }
    return null;
  }

  return 'Upload a valid PDF, JPG, or PNG prescription.';
}

export function isValidMedicineQuantity(quantity: number) {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 1000;
}

export function buildOrderItems<T extends { id: string; quantity: number }>(
  items: readonly T[],
  selectedMedicineId: string | undefined,
  selectedQuantity: number
) {
  const orderItems = new Map(items.map((item) => [item.id, item.quantity]));
  if (selectedMedicineId && isValidMedicineQuantity(selectedQuantity)) {
    orderItems.set(selectedMedicineId, (orderItems.get(selectedMedicineId) || 0) + selectedQuantity);
  }
  return [...orderItems].map(([medicineId, quantity]) => ({ medicineId, quantity }));
}

export function hasOrderRequest(medicineCount: number, hasValidSelectedMedicine: boolean, prescriptionIsValid: boolean) {
  return medicineCount > 0 || hasValidSelectedMedicine || prescriptionIsValid;
}
