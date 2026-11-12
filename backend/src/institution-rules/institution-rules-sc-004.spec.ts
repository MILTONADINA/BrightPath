// Clause: INV-VERIFY-003 - search-and-assert; each pattern below can fail.
// Spec: features/feature-62-institution-model.md SC-004 and FR-007/FR-008:
// "No decision in the test corpus uses an example regulator, threshold,
// duration or grade scale as a fallback." Written, not run (owner order).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const BACKEND_SRC = join(__dirname, '..');
const REPO = join(BACKEND_SRC, '..', '..');

/** Decision-bearing source of this feature slice (specs and fixtures excluded). */
function sourceFiles(dir: string, extensions: RegExp): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      out.push(...sourceFiles(path, extensions));
    } else if (
      extensions.test(name) &&
      !/\.(spec|test)\.tsx?$/.test(name) &&
      !/spec-fixture/.test(name)
    ) {
      out.push(path);
    }
  }
  return out;
}

/** Comments are prose about the rule; only executable text can be a fallback. */
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

const backendFiles = [
  ...sourceFiles(join(BACKEND_SRC, 'institution-rules'), /\.ts$/),
  join(BACKEND_SRC, 'common', 'capabilities', 'institution-model-rules.capabilities.ts'),
];
const portalFiles = sourceFiles(
  join(REPO, 'apps', 'portal', 'src', 'pages', 'tvet', 'authority-rules'),
  /\.tsx?$/,
);

/** Named example regulators, exam bodies and the example jurisdiction. */
const EXAMPLE_AUTHORITIES = /\b(NITA|TVETA|CDACC|KNEC|KNQA|KUCCPS|NACOSTI|KASNEB)\b|kenya/i;
/** The legacy universal pass labels must not be produced by rule code. */
const UNIVERSAL_LABELS = /['"`](competent|not_yet_competent|pass|passed|fail)['"`]/i;
/** Legacy columns holding illustrated durations/credits must not feed a rule. */
const LEGACY_EXAMPLE_COLUMNS = /\b(duration_years|credit_hours_required|total_credits)\b/;
/** A nullish/OR fallback to a literal inside decision code is a default. */
const LITERAL_FALLBACK = /(\?\?|\|\|)\s*(['"`]|\d|\{|\[)/;

const DECISION_FILES = backendFiles.filter((file) =>
  /(decision|shapes|curriculum-shape|selection)\.helper\.ts$|(vocabulary|regulator|certification|curriculum)\.service\.ts$/.test(
    file,
  ),
);

describe('SC-004 no example regulator, threshold, duration or grade scale is a fallback', () => {
  it('scans a non-empty corpus', () => {
    expect(backendFiles.length).toBeGreaterThanOrEqual(10);
    expect(DECISION_FILES.length).toBeGreaterThanOrEqual(8);
    expect(portalFiles.length).toBeGreaterThanOrEqual(4);
  });

  it.each([...backendFiles, ...portalFiles].map((f) => [relative(REPO, f), f]))(
    '%s names no example regulator or jurisdiction',
    (_label, file) => {
      expect(stripComments(readFileSync(file, 'utf8'))).not.toMatch(EXAMPLE_AUTHORITIES);
    },
  );

  it.each(backendFiles.map((f) => [relative(REPO, f), f]))(
    '%s produces no universal pass label and reads no legacy example column',
    (_label, file) => {
      const code = stripComments(readFileSync(file, 'utf8'));
      expect(code).not.toMatch(UNIVERSAL_LABELS);
      expect(code).not.toMatch(LEGACY_EXAMPLE_COLUMNS);
    },
  );

  it.each(DECISION_FILES.map((f) => [relative(REPO, f), f]))(
    '%s has no literal fallback for a rule value',
    (_label, file) => {
      expect(stripComments(readFileSync(file, 'utf8'))).not.toMatch(LITERAL_FALLBACK);
    },
  );

  it('the migration seeds no authority and defaults no rule column', () => {
    const migrations = join(REPO, 'supabase', 'migrations');
    const name = readdirSync(migrations).find((n) =>
      // Feature 62 ships the rule-version tables in its institution model migration.
      n.endsWith('_62_institution_model_records.sql'),
    );
    expect(name).toBeDefined();
    const sql = readFileSync(join(migrations, name as string), 'utf8')
      .replace(/--.*$/gm, '');
    expect(sql).not.toMatch(/\bINSERT\s+INTO\b/i);
    expect(sql).not.toMatch(EXAMPLE_AUTHORITIES);
    for (const column of [
      'competencies',
      'result_terms',
      'composition_rule',
      'duration',
      'credit',
      'grading',
      'practical',
      'attachment',
      'jurisdiction_country',
    ]) {
      expect(sql).not.toMatch(new RegExp(`\\b${column}\\b[^,\\n]*\\bDEFAULT\\b`, 'i'));
    }
  });

  it('the portal selectors pre-select nothing', () => {
    const selectors = portalFiles.filter((f) => /Selector\.tsx$/.test(f));
    expect(selectors.length).toBeGreaterThanOrEqual(2);
    for (const file of selectors) {
      const code = stripComments(readFileSync(file, 'utf8'));
      expect(code).not.toMatch(/defaultValue=/);
      expect(code).not.toMatch(/items\[0\]/);
    }
  });
});
