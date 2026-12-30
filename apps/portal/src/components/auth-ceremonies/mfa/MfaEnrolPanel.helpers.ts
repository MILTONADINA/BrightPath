/** Reads the base32 key from an otpauth URI for manual entry; null if absent. */
export function setupKeyFrom(otpauthUri: string): string | null {
  const query = otpauthUri.split('?')[1];
  if (!query) return null;
  const secret = new URLSearchParams(query).get('secret');
  if (!secret) return null;
  return secret.replace(/\s+/g, '').toUpperCase().replace(/(.{4})(?=.)/g, '$1 ');
}
