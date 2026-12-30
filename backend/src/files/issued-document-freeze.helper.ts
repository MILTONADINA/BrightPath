import { sha256Hex } from './file-byte-verification.helper';

/** Deterministic JSON: object keys sorted at every depth, no whitespace. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value ?? null);
  }
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

export interface SourceBinding {
  purpose: string;
  subjectType: string;
  subjectId: string;
  templateId: string;
  templateVersion: string;
  locale: string;
  sources: Record<string, unknown>;
}

/**
 * FR-009: the one complete frozen source set is bound by a digest over the
 * sources, template, template version, locale and subject. Any change to a
 * source result changes the digest.
 */
export function sourceDigest(binding: SourceBinding): string {
  return sha256Hex(Buffer.from(canonicalJson(binding)));
}

/** A frozen copy that later live-source mutation cannot reach. */
export function freezeSources(
  sources: Record<string, unknown>,
): Record<string, unknown> {
  return JSON.parse(canonicalJson(sources)) as Record<string, unknown>;
}
