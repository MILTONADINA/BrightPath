/** Shared form rules for the examination view; limits mirror the backend DTOs. */

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}

/**
 * An ISO 8601 instant with an explicit offset or Z. A bare local time is refused
 * so a browser time zone is never silently applied to a school deadline (FR-023).
 */
const INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

export function isExplicitInstant(value: string): boolean {
  const trimmed = value.trim();
  return INSTANT_PATTERN.test(trimmed) && !Number.isNaN(Date.parse(trimmed));
}

/** Render an instant as UTC text, so no viewer time zone is implied. */
export function formatInstantUtc(value: string | null): string {
  if (!value) return 'No deadline recorded';
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return value;
  return `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export const LIMITS = {
  accommodation: 500,
  vocabularyVersion: 64,
  decisionLabel: 120,
  reason: 1000,
  reasonsMax: 20,
  outcomeLabel: 200,
  sourceRef: 200,
} as const;

export function nonBlank(value: string, max: number): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max;
}
