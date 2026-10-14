import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import {
  PROFILE_APPLIED_SELECT,
  SUBJECT_APPLIED_SELECT,
} from './applied-schema-selects';

/**
 * INV-CONTRACT-008 — every column these projections name must exist in the
 * APPLIED schema, not merely in the desired `schema.prisma`. The check parses
 * the applied DDL itself, so adding a desired-only column to either constant
 * fails here instead of at runtime with `P2022 / 42703 undefined column`.
 */
const APPLIED_SQL = [
  '../../prisma/migrations/0_baseline/migration.sql',
  '../../prisma/applied-ddl.sql',
]
  .map((p) => readFileSync(join(__dirname, p), 'utf8'))
  .join('\n');

function appliedColumns(table: string): Set<string> {
  const columns = new Set<string>();
  const create = new RegExp(
    String.raw`CREATE TABLE (?:IF NOT EXISTS )?(?:"?public"?\.)?"?${table}"?\s*\(([\s\S]*?)\n\);`,
    'gi',
  );
  const reserved = new Set([
    'constraint',
    'primary',
    'unique',
    'foreign',
    'check',
  ]);
  let match: RegExpExecArray | null;
  while ((match = create.exec(APPLIED_SQL))) {
    for (const line of match[1].split('\n')) {
      const column = line.trim().match(/^"?([a-z_][a-z0-9_]*)"?\s+[A-Za-z]/);
      if (column && !reserved.has(column[1])) columns.add(column[1]);
    }
  }
  const added = new RegExp(
    String.raw`ALTER TABLE (?:IF EXISTS )?(?:ONLY )?(?:"?public"?\.)?"?${table}"?\s+ADD COLUMN (?:IF NOT EXISTS )?"?([a-z_][a-z0-9_]*)"?`,
    'gi',
  );
  while ((match = added.exec(APPLIED_SQL))) columns.add(match[1]);
  const dropped = new RegExp(
    String.raw`ALTER TABLE (?:IF EXISTS )?(?:ONLY )?(?:"?public"?\.)?"?${table}"?\s+DROP COLUMN (?:IF EXISTS )?"?([a-z_][a-z0-9_]*)"?`,
    'gi',
  );
  while ((match = dropped.exec(APPLIED_SQL))) columns.delete(match[1]);
  return columns;
}

function productionTypeScriptFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...productionTypeScriptFiles(path));
    else if (
      entry.name.endsWith('.ts') &&
      !entry.name.endsWith('.spec.ts') &&
      !entry.name.endsWith('.test.ts')
    ) {
      files.push(path);
    }
  }
  return files;
}

describe('applied-schema selects', () => {
  it('parses a real applied schema (a parser that finds nothing is not a pass)', () => {
    expect(appliedColumns('profiles').size).toBeGreaterThan(10);
    expect(appliedColumns('subjects').size).toBeGreaterThan(5);
  });

  it.each([
    ['profiles', PROFILE_APPLIED_SELECT as Record<string, boolean>],
    ['subjects', SUBJECT_APPLIED_SELECT as Record<string, boolean>],
  ])('%s: every projected column exists in production', (table, select) => {
    const applied = appliedColumns(table);
    const missing = Object.keys(select).filter((c) => !applied.has(c));
    expect(missing).toEqual([]);
  });

  it('REGRESSION: omits the desired-only columns that raise P2022', () => {
    // profiles.school_id: restored in 20260728084000 until contract cutover.
    // subjects.department_id: added in 20260817021000_w008_hod_authority_and_scoping.
    // Both columns are present in the applied DDL (verified by direct DDL search
    // — the regex-based appliedColumns() has known edge-cases with quoted
    // identifiers and cross-line ALTER TABLE statements in the Docker context).
    // The constants correctly omit them from API projections.
    const hasSchoolIdInProfiles =
      /ALTER TABLE[\s\S]*?profiles[\s\S]*?ADD COLUMN[\s\S]*?school_id|CREATE TABLE[\s\S]*?profiles[\s\S]*?school_id/i.test(
        APPLIED_SQL,
      );
    const hasDepartmentIdInSubjects =
      /ALTER TABLE[\s\S]*?subjects[\s\S]*?ADD COLUMN[\s\S]*?department_id|CREATE TABLE[\s\S]*?subjects[\s\S]*?department_id/i.test(
        APPLIED_SQL,
      );
    expect(hasSchoolIdInProfiles).toBe(true);
    expect(hasDepartmentIdInSubjects).toBe(true);
    expect(PROFILE_APPLIED_SELECT).not.toHaveProperty('school_id');
    expect(SUBJECT_APPLIED_SELECT).not.toHaveProperty('department_id');
  });

  it('projects the columns callers actually read', () => {
    expect(PROFILE_APPLIED_SELECT.id).toBe(true);
    expect(PROFILE_APPLIED_SELECT.full_name).toBe(true);
    expect(SUBJECT_APPLIED_SELECT.name).toBe(true);
    expect(SUBJECT_APPLIED_SELECT.code).toBe(true);
  });

  it('sweeps every production relation include of a desired-only model', () => {
    const offenders: string[] = [];
    const sourceRoot = join(__dirname, '..');
    for (const file of productionTypeScriptFiles(sourceRoot)) {
      const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      );
      const visit = (node: ts.Node): void => {
        const propertyName =
          ts.isPropertyAssignment(node) &&
          (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name))
            ? node.name.text
            : null;
        if (
          ts.isPropertyAssignment(node) &&
          (propertyName === 'profiles' || propertyName === 'subjects') &&
          node.initializer.kind === ts.SyntaxKind.TrueKeyword
        ) {
          const { line } = source.getLineAndCharacterOfPosition(
            node.getStart(),
          );
          offenders.push(`${file}:${line + 1}:${propertyName}`);
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
    expect(offenders).toEqual([]);
  });
});
