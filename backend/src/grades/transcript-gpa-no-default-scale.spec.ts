import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

/**
 * FR-002 (BP-BLUEPRINT-0579-001): the Blueprint grade table, "4.0", "2.0
 * threshold" and "GPA 3.5" are non-normative examples and must not appear as
 * defaults in non-test backend code. This static guard fails when a built-in
 * letter-to-points table or a 4.0 standing-scale default returns to source.
 */
describe('FR-002 no built-in 4.0 grading defaults in non-test backend source', () => {
  const SRC_ROOT = join(__dirname, '..');

  const listSourceFiles = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) return listSourceFiles(full);
      const isNonTest =
        name.endsWith('.ts') &&
        !name.endsWith('.spec.ts') &&
        !name.endsWith('.test.ts') &&
        !name.endsWith('.d.ts');
      return isNonTest ? [full] : [];
    });

  const files = listSourceFiles(SRC_ROOT);

  // A Blueprint-style letter table entry such as `'A-': 3.7` or `B-: 2.7`.
  const LETTER_TABLE_ENTRY =
    /['"]?A-['"]?\s*:\s*3\.7\b|['"]?B-['"]?\s*:\s*2\.7\b/;
  // A standing-scale fallback such as `scaleMax ... : 4.0`.
  const STANDING_DEFAULT = /(scaleMax|scale_max|max)\b[^\n;]*:\s*4\.0\b/;

  it('FR-002 scans a non-trivial set of non-test backend files', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('FR-002 has no letter-to-points table literal in non-test code', () => {
    const offenders = files
      .filter((file) => LETTER_TABLE_ENTRY.test(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC_ROOT, file));
    expect(offenders).toEqual([]);
  });

  it('FR-002 has no 4.0 standing-scale default in non-test code', () => {
    const offenders = files
      .filter((file) => STANDING_DEFAULT.test(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC_ROOT, file));
    expect(offenders).toEqual([]);
  });
});
