// Validation regexes synchronized verbatim with firebase-blueprint.json and firestore.rules
export const MOBILE_REGEX = /^[6-9][0-9]{9}$/;
export const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
export const FSSAI_REGEX = /^[0-9]{14}$/;
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function cleanMobileInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 10);
}

export function cleanFssaiInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 14);
}

export function cleanPincodeInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}

export function cleanGstinInput(raw: string): string {
  return raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
}
