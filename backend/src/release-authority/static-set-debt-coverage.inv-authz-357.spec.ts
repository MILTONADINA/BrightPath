/**
 * INV-AUTHZ-357 (CTO ruling Q2): the INV-AUTHZ-190 debt list
 * (STATIC_SET_EXCEPTIONS) is accepted for this batch only while no operation
 * an entry covers is in the first-school profile's enabled set. Each entry
 * names its operations (STATIC_SET_DEBT_COVERAGE); a closed vocabulary must
 * still equal the runtime constant it names, and a decorator vocabulary must
 * equal the ids the sources declare. If an entry ever covers a list A row or
 * a first-release catalogue operation, this fails: convert that set instead.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { LEARNER_MEMBERSHIP_OPERATION_ROWS } from '../learner-membership/learner-membership-operations';
import { STATIC_SET_EXCEPTIONS } from './manifest-admission-census.inv-authz-190.spec';
import { STATIC_SET_DEBT_COVERAGE } from './static-set-debt-coverage.spec-helper';

const SRC = join(__dirname, '..');
// Verbatim repository input (the backend-only canonical mount).
const PROFILE = join(
  __dirname,
  '../../test/fixtures/canonical-mount/docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md',
);

function listA(): Set<string> {
  const text = readFileSync(PROFILE, 'utf8');
  return new Set(
    [
      ...text
        .slice(text.indexOf('### A.'), text.indexOf('### B.'))
        .matchAll(/\| \d+ \| `(BP-[A-Z0-9-]+)`/g),
    ].map((m) => m[1]),
  );
}

function decoratorIds(decorator: string): string[] {
  const found = new Set<string>();
  const visit = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) visit(path);
      else if (name.endsWith('.ts') && !/\.(spec|test)\.ts$/.test(name))
        for (const m of readFileSync(path, 'utf8').matchAll(
          new RegExp(`@${decorator}\\(\\s*'([^']+)'`, 'g'),
        ))
          found.add(m[1]);
    }
  };
  visit(SRC);
  return [...found].sort();
}

function runtimeVocabulary(
  file: string,
  name: string,
  field?: string,
): string[] {
  const value: unknown = jest.requireActual<Record<string, unknown>>(
    join(SRC, file),
  )[name];
  let items: unknown[];
  if (value instanceof Set) items = [...value];
  else if (Array.isArray(value)) items = value;
  else if (typeof value === 'object' && value !== null)
    items = Object.values(value);
  else throw new Error(`${file}::${name} is not a vocabulary`);
  return items
    .map((item) =>
      field === undefined ? item : (item as Record<string, unknown>)[field],
    )
    .map(String)
    .sort();
}

const DECORATOR_VOCABULARY: Record<string, string> = {
  'cohort-profiles/release-operation-admission.service.ts::PROFILE_ENABLED_OPERATIONS':
    'ReleaseOperation',
  'counseling/counseling-profile.guard.ts::ENABLED_COUNSELING_OPERATIONS':
    'CounselingOperation',
  'security-ops/security-operations-incidents.helper.ts::ENABLED_PRIVACY_INCIDENT_OPERATIONS':
    'PrivacyIncidentOperation',
};

describe('INV-AUTHZ-357 debt list: no covered operation is enabled in the first-school profile', () => {
  const A = listA();
  const coverage = Object.entries(STATIC_SET_DEBT_COVERAGE);

  it('reads list A (55 rows) from the profile', () => {
    expect(A.size).toBe(55);
    expect(A.has('BP-INVITATION-ISSUE-001')).toBe(true);
  });

  it('every debt entry, and only those, names its operations', () => {
    expect(Object.keys(STATIC_SET_DEBT_COVERAGE).sort()).toEqual(
      Object.keys(STATIC_SET_EXCEPTIONS).sort(),
    );
    for (const [key, entry] of coverage) {
      expect({ key, operations: entry.operations.length > 0 }).toEqual({
        key,
        operations: true,
      });
      expect({ key, rows: entry.rows.length > 0 }).toEqual({
        key,
        rows: true,
      });
    }
  });

  it('a closed vocabulary equals the runtime constant it names', () => {
    for (const [key, entry] of coverage) {
      if (entry.vocabulary === null) continue;
      const [file, name, field] = entry.vocabulary;
      expect({ key, ops: runtimeVocabulary(file, name, field) }).toEqual({
        key,
        ops: [...entry.operations].sort(),
      });
    }
  });

  it('a decorator vocabulary equals the ids the sources declare', () => {
    for (const [key, decorator] of Object.entries(DECORATOR_VOCABULARY))
      expect({ key, ops: decoratorIds(decorator) }).toEqual({
        key,
        ops: [...STATIC_SET_DEBT_COVERAGE[key].operations].sort(),
      });
  });

  it('the learner-membership row map serves only the named rows', () => {
    const named = new Set(
      STATIC_SET_DEBT_COVERAGE[
        'learner-membership/learner-membership-operations.ts::ENABLED_LEARNER_MEMBERSHIP_OPERATIONS'
      ].rows,
    );
    const served = Object.values(LEARNER_MEMBERSHIP_OPERATION_ROWS).flat();
    expect(served.filter((row) => !named.has(row))).toEqual([]);
  });

  it('no covered row is a list A row', () => {
    const hits = coverage.flatMap(([key, entry]) =>
      [...entry.rows, ...entry.operations]
        .filter((id) => A.has(id))
        .map((id) => `${key} -> ${id}`),
    );
    expect(hits).toEqual([]);
  });

  it('a covered operation that is a catalogue operation is declared, and none serves list A', () => {
    const byId = new Map(
      RELEASE_CATALOGUE_ENTRIES.map((e) => [e.catalogue_operation_id, e]),
    );
    const hits: string[] = [];
    for (const [key, entry] of coverage) {
      for (const op of entry.operations)
        if (byId.has(op) && !entry.catalogue.includes(op))
          hits.push(`${key} undeclared catalogue op ${op}`);
      for (const op of entry.catalogue) {
        const row = byId.get(op)?.requirement_id;
        if (row === undefined) hits.push(`${key} unknown catalogue op ${op}`);
        else if (A.has(row)) hits.push(`${key} -> ${op} (${row}) is list A`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('the native offline envelope route has no catalogue operation', () => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((e) =>
        e.binding.includes('/sync/native-offline/'),
      ).map((e) => e.catalogue_operation_id),
    ).toEqual([]);
  });
});
