// INV-VERIFY-024-CLASS: Enumerates every non-test backend source and asserts none carries a default grading table, scale, fee or threshold.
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
  // Shared by the scan and by its self-test, so weakening a detector fails
  // the self-test instead of silently passing a copy.
  // "KES 500" but not "KES 500,000" style amounts in comments.
  const FEE_DEFAULT = /KES\s?500(?![,\d])/;
  const THRESHOLD_DEFAULT = /(threshold|probation\w*)\W{0,6}[:=]\s*2\.0\b/i;
  const GPA_35_DEFAULT = /(honou?r\w*|dean\w*)\W{0,12}[:=]\s*3\.5\b/i;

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

  it('BP-BLUEPRINT-0579-001 FR-002 has no KES 500 fee, 2.0 threshold or GPA 3.5 default in non-test code or the seed', () => {
    const seed = join(SRC_ROOT, '..', 'prisma', 'seed.ts');
    const scanned = [...files, seed];
    const offenders = scanned
      .filter((file) => {
        const text = readFileSync(file, 'utf8');
        return (
          FEE_DEFAULT.test(text) ||
          THRESHOLD_DEFAULT.test(text) ||
          GPA_35_DEFAULT.test(text)
        );
      })
      .map((file) => relative(SRC_ROOT, file));
    expect(offenders).toEqual([]);
  });

  it('BP-BLUEPRINT-0579-001 FR-002 the default-pattern detectors do fire on a planted default', () => {
    expect('const fee = "KES 500";').toMatch(FEE_DEFAULT);
    expect('printed as "KES 500,000"').not.toMatch(FEE_DEFAULT);
    expect('probationThreshold: 2.0').toMatch(THRESHOLD_DEFAULT);
    expect('honoursCutoff: 3.5').toMatch(GPA_35_DEFAULT);
  });

  it('BP-BLUEPRINT-0579-001 FR-002 the seed creates no grading scale, GPA rule or transcript authority row', () => {
    const seed = readFileSync(
      join(SRC_ROOT, '..', 'prisma', 'seed.ts'),
      'utf8',
    );
    expect(seed).not.toMatch(
      /grading_scale_versions|gpa_rule_versions|transcript_issuer_schemas|transcript_disclosure_policies/,
    );
  });
});
