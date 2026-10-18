import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * BPA-LIBRARY mutation receipts (BP-GLOBAL-AC-012: a controlling check must fail a
 * test when it is removed).
 *
 * The proof itself is `node scripts/library-mutation-proof.mjs`: it removes each
 * controlling check of the library helpers one at a time and runs the six anchor
 * suites against the result. It is too slow for the unit run, so this suite holds
 * what is cheap and checkable here:
 *
 *   - every catalogued mutation still applies to exactly one site of the source;
 *   - the catalogue covers EVERY school-scope predicate and EVERY audit write of
 *     the helpers, so a new one cannot be added without a mutation (and, through
 *     the proof, a test that catches its removal);
 *   - the recorded receipts hold a verdict for exactly the catalogue, and every
 *     verdict is the expected one: caught by named tests, or an explained
 *     equivalent.
 *
 * When this suite fails after a change to the helpers, regenerate and re-prove:
 *   python3 scripts/library-mutation-catalogue.py
 *   node scripts/library-mutation-proof.mjs
 */
const BACKEND = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(BACKEND, path), 'utf8');
// The catalogue is repo-relative (the proof runs from the repository root).
const inBackend = (path: string) => path.replace(/^backend\//, '');

interface Mutant {
  id: string;
  kind: string;
  file: string;
  find: string;
  replace: string;
  description: string;
  expect: 'KILLED' | 'EQUIVALENT';
  reason?: string;
}
interface Verdict {
  id: string;
  expect: string;
  result: string;
  failing_tests: string[];
}

const catalogue: { mutants: Mutant[] } = JSON.parse(
  read('test/support/library-mutations.json'),
);
const receipts: {
  base_commit: string;
  baseline: { tests: number; passed: number };
  summary: { mutants: number; invalid: number; unexpected: number };
  results: Verdict[];
} = JSON.parse(read('test/support/library-mutation-receipts.json'));

const HELPERS = [
  'src/library/library-custody.helper.ts',
  'src/library/library-views.helper.ts',
  'src/library/library-title.helper.ts',
  'src/library/library-copy.helper.ts',
  'src/library/library-licence.helper.ts',
  'src/library/library-loss.helper.ts',
  'src/library/library-return.helper.ts',
  'src/library/library-loan-view.helper.ts',
  'src/library/library-loan-commit.helper.ts',
  'src/library/library-reservation-core.helper.ts',
  'src/library/library-reservation-expiry.helper.ts',
  'src/library/library-reservation-reserve.helper.ts',
  'src/library/library-reservation-cancel.helper.ts',
  'src/library/library-fine-assess.helper.ts',
  'src/library/library-fine-appeal-file.helper.ts',
  'src/library/library-fine-appeal-decide.helper.ts',
  'src/library/library-circulation.service.ts',
];
// Comments are not predicates and audit writes: only code is counted.
const code = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const count = (text: string, needle: string) =>
  code(text).split(needle).length - 1;

describe('BPA-LIBRARY mutation receipts', () => {
  it('every catalogued mutation still applies to exactly one site of the source', () => {
    const stale = catalogue.mutants
      .filter(
        (m) =>
          count(read(inBackend(m.file)), m.find) !== 1 || m.find === m.replace,
      )
      .map((m) => m.id);
    expect(stale).toEqual([]);
    // Ids are unique, and every mutation edits one of the library helpers.
    const ids = catalogue.mutants.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of catalogue.mutants) {
      expect(HELPERS).toContain(inBackend(m.file));
    }
  });

  it('covers every school-scope predicate and every audit write of the helpers', () => {
    const sources = HELPERS.map(read);
    const scopeSites = sources.reduce(
      (n, text) => n + count(text, 'libraryRecordScopeWhere<'),
      0,
    );
    const auditSites = sources.reduce(
      (n, text) => n + count(text, 'await appendLibraryAudit('),
      0,
    );
    const ofKind = (prefix: string) =>
      catalogue.mutants.filter((m) => m.id.startsWith(prefix));
    // A school predicate or an audit write without a mutation would be an
    // unproven check: add it to the catalogue and prove it (see above).
    expect(ofKind('school:')).toHaveLength(scopeSites);
    expect(ofKind('audit:')).toHaveLength(auditSites);
    expect(scopeSites).toBeGreaterThanOrEqual(16);
    expect(auditSites).toBeGreaterThanOrEqual(18);
    // The compare-and-set binds tenant, school, version and state.
    for (const id of ['cas:tenant', 'cas:school', 'cas:version', 'cas:state']) {
      expect(catalogue.mutants.map((m) => m.id)).toContain(id);
    }
  });

  it('holds a verdict for exactly the catalogued mutations, each as expected', () => {
    expect(receipts.results.map((r) => r.id).sort()).toEqual(
      catalogue.mutants.map((m) => m.id).sort(),
    );
    expect(receipts.base_commit).toMatch(/^[0-9a-f]{40}$/);
    expect(receipts.baseline.passed).toBe(receipts.baseline.tests);
    expect(receipts.summary).toMatchObject({
      mutants: catalogue.mutants.length,
      invalid: 0,
      unexpected: 0,
    });
    const byId = new Map(receipts.results.map((r) => [r.id, r]));
    for (const m of catalogue.mutants) {
      const verdict = byId.get(m.id) as Verdict;
      expect([m.id, verdict.expect]).toEqual([m.id, m.expect]);
      if (m.expect === 'KILLED') {
        // Caught: at least one named test failed under the mutation.
        expect([m.id, verdict.result]).toEqual([m.id, 'KILLED']);
        expect(verdict.failing_tests.length).toBeGreaterThan(0);
      } else {
        // An equivalent mutant survives, and says why that is not a gap.
        expect([m.id, verdict.result]).toEqual([m.id, 'SURVIVED']);
        expect((m.reason ?? '').length).toBeGreaterThan(80);
      }
    }
  });

  it('allows an equivalent only for an in-transaction re-read, never for a first lookup', () => {
    const equivalents = catalogue.mutants
      .filter((m) => m.expect === 'EQUIVALENT')
      .map((m) => m.id)
      .sort();
    expect(equivalents).toEqual([
      'tenant:commitInTransaction:copy',
      'tenant:recordLibraryReturn:inner',
      'tenant:retireLibraryCopy:inner',
    ]);
  });
});
