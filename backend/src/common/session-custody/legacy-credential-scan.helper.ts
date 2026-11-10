/**
 * BPA-SESSION-CUSTODY - retired-field source and contract scan (FR-009).
 *
 * No backend reader or writer may exist for the retired fields; a non-test
 * source that names them, or a generated contract that re-exposes them, fails.
 * Pure: callers read the files and pass contents.
 *
 * Spec: features/feature-34-session-custody.md (FR-009).
 */

/** snake_case column names and their camelCase projections. */
export const RETIRED_FIELD_PATTERN =
  /\b(password_hash|two_factor_secret|passwordHash|twoFactorSecret)\b/;

/** Files allowed to name the fields: tests and this feature's own catalogue. */
export const RETIRED_FIELD_SCAN_EXEMPT = [
  /\.spec\.ts$/,
  /\.test\.ts$/,
  /\/__fixtures__\//,
  /\/common\/session-custody\/legacy-credential(-scan)?\.helper\.ts$/,
  /\/common\/session-custody\/legacy-credential-inventory\.service\.ts$/,
];

export interface SourceFile {
  readonly path: string;
  readonly content: string;
}

export interface RetiredFieldHit {
  readonly path: string;
  readonly line: number;
  readonly field: string;
}

export function scanSourcesForRetiredFields(
  files: readonly SourceFile[],
): RetiredFieldHit[] {
  const hits: RetiredFieldHit[] = [];
  for (const f of files) {
    const norm = f.path.replace(/\\/g, '/');
    if (RETIRED_FIELD_SCAN_EXEMPT.some((re) => re.test(norm))) continue;
    f.content.split('\n').forEach((text, i) => {
      const m = RETIRED_FIELD_PATTERN.exec(text);
      if (m) hits.push({ path: norm, line: i + 1, field: m[1] });
    });
  }
  return hits;
}

/** Fields of one Prisma model block, by name. */
export function prismaModelFields(schema: string, model: string): string[] {
  const start = schema.search(new RegExp(`^model\\s+${model}\\s*\\{`, 'm'));
  if (start < 0) return [];
  const end = schema.indexOf('\n}', start);
  return schema
    .slice(start, end < 0 ? undefined : end)
    .split('\n')
    .slice(1)
    .map((l) => l.trim().split(/\s+/)[0])
    .filter((name) => /^[A-Za-z_]\w*$/.test(name));
}

/** Retired fields still projected by a generated or declared contract. */
export function exposedRetiredFields(contractText: string): string[] {
  const found = new Set<string>();
  const re = new RegExp(RETIRED_FIELD_PATTERN.source, 'g');
  for (const m of contractText.matchAll(re)) found.add(m[1]);
  return [...found].sort();
}
