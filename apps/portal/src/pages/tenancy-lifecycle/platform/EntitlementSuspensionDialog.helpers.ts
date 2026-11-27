const KEY_PATTERN = /^[a-z0-9][a-z0-9._-]{0,99}$/;

export function parseEntitlementKeys(raw: string): string[] | null {
  const keys = [...new Set(raw.split(/[\s,]+/).filter((k) => k.length > 0))];
  if (keys.length < 1 || keys.length > 50) return null;
  return keys.every((k) => KEY_PATTERN.test(k)) ? keys : null;
}
