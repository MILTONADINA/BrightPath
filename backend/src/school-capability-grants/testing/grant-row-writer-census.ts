/**
 * Feature 30 FR-081 census: which of the given sources can write a grant row.
 * The spec reads the files and hands them here, so the same code is also tried
 * on planted writers that it must report.
 */
export interface SourceText {
  file: string;
  text: string;
}

export interface GrantRowWriters {
  /** Insert a row: a Prisma delegate, a nested relation write or raw SQL. */
  inserts: string[];
  /** Change a row, by the same three forms. */
  updates: string[];
  /** Ask the grant store to create a row. */
  storeCreates: string[];
  /** Call the issue helper. */
  issues: string[];
}

const INSERTS = [
  /\baccess_grants\s*\.\s*(create|createMany|createManyAndReturn|upsert)\b/,
  /\baccess_grants\s*:\s*\{\s*(create|createMany|connectOrCreate|upsert)\b/,
  /INSERT INTO\s+(public\.)?access_grants\b/i,
];
const UPDATES = [
  /\baccess_grants\s*\.\s*(update|updateMany|updateManyAndReturn)\b/,
  /\baccess_grants\s*:\s*\{\s*(update|updateMany)\b/,
  /UPDATE\s+(public\.)?access_grants\b/i,
];
const STORE_CREATES = [/\.createGrant\(/];
const ISSUES = [/(?<!function )\bissueGrantIn\(/];

export function grantRowWriters(
  sources: readonly SourceText[],
): GrantRowWriters {
  const filesWith = (patterns: readonly RegExp[]) =>
    sources
      .filter(({ text }) => patterns.some((pattern) => pattern.test(text)))
      .map(({ file }) => file)
      .sort();
  return {
    inserts: filesWith(INSERTS),
    updates: filesWith(UPDATES),
    storeCreates: filesWith(STORE_CREATES),
    issues: filesWith(ISSUES),
  };
}
