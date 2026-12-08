export function normalizePhone10(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

export function buildPhoneMatchVariants(phone: string): string[] {
  const trimmed = phone.trim();
  const last10 = normalizePhone10(trimmed);
  const variants = new Set<string>();

  if (last10.length === 10) {
    variants.add(last10);
    variants.add(`+91${last10}`);
    variants.add(`91${last10}`);
    variants.add(`0${last10}`);
  } else if (last10.length > 0) {
    variants.add(last10);
  }

  if (trimmed.length > 0) {
    variants.add(trimmed);
  }

  return Array.from(variants);
}
