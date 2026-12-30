import type { SecretInventoryRow } from './SecretInventoryPanel';

/** Projects any row-like object onto the allowlisted display fields only. */
export function toInventoryRow(source: Record<string, unknown>): SecretInventoryRow {
  const text = (key: string): string => (typeof source[key] === 'string' ? (source[key] as string) : '');
  const optional = (key: string): string | null =>
    typeof source[key] === 'string' ? (source[key] as string) : null;
  return {
    name: text('name'),
    purpose: text('purpose'),
    environment: text('environment'),
    owner: text('owner'),
    last_rotated_at: optional('last_rotated_at'),
    fingerprint_prefix: optional('fingerprint_prefix'),
  };
}
