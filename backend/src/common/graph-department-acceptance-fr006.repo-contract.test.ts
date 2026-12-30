import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import {
  DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES,
  DEPARTMENT_ACCEPTANCE_REASON_CODES,
  DEPARTMENT_ACCEPTANCE_VERDICTS,
  type DepartmentAdverseCategory,
} from './graph-department-acceptance-policy-helper';

/**
 * Feature 12 FR-006 (BP-BLUEPRINT-0171-001): the required adverse-category
 * list and the verdict rule are owned by one normative INV-VERIFY clause in
 * docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md (INV-VERIFY-091); the
 * helper exports the list as a frozen constant whose JSDoc cites that clause;
 * and any gate that runs the validator cites the clause (gate [41], no gate
 * without a clause).
 *
 * This reads docs/, scripts/ and .github/, which the canonical backend mount
 * does not hold, so it runs on the host at gate [84] (INV-VERIFY-010).
 */

const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const readRepo = (rel: string): string =>
  readFileSync(join(REPO_ROOT, rel), 'utf8');

const CLAUSE = 'INV-VERIFY-091';
const SPEC_PATH = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
const HELPER_PATH =
  'backend/src/common/graph-department-acceptance-policy-helper.ts';
const WRAPPER_PATH = 'backend/scripts/department-acceptance-report.ts';

/** BLUEPRINT.md 5.3 wording of each category, as the clause states it. */
const CLAUSE_WORDING: Readonly<Record<DepartmentAdverseCategory, string>> = {
  wrong_tenant: 'wrong tenant',
  sibling_school: 'sibling school',
  wrong_resource_or_relationship: 'wrong resource or relationship',
  role_title_confusion: 'role-title confusion',
  stale_or_revoked_authority: 'stale or revoked authority',
  duplicate_or_concurrent_transition: 'duplicate or concurrent transition',
  offline_restart_or_conflict: 'offline restart or conflict',
  sensitive_field_disclosure: 'sensitive-field disclosure',
  file_provider_or_money_failure: 'file/provider/money failure',
  correction_or_appeal: 'correction or appeal',
  retention_or_deletion: 'retention or deletion',
  manual_recovery: 'rehearsed manual recovery',
};

/** Every `### INV-...` clause of the spec, keyed by id, with its text. */
function clauses(spec: string): Map<string, string> {
  const out = new Map<string, string>();
  const parts = spec.split(/^(?=### INV-)/m).slice(1);
  for (const part of parts) {
    const id = /^### (INV-[A-Z]+-\d{3})\b/.exec(part)?.[1];
    if (id) out.set(id, part.split(/^#{1,3} (?!INV-)/m)[0]);
  }
  return out;
}

const normativeOf = (clause: string): string =>
  /\*\*Normative:\*\*([\s\S]*?)(?=\n\*\*[A-Z][a-z ]+:\*\*)/.exec(clause)?.[1] ??
  '';

/** What invokes the validator from a gate. */
const VALIDATOR_INVOCATION =
  /department-acceptance-report|graph-department-acceptance-(?:report-runner|policy-helper|identity\.helper)/;

/**
 * Each gate (a `hr; echo "[N] ..."` block of ci-local-gates.sh, or a whole
 * workflow / package manifest) that invokes the validator but does not cite
 * the clause.
 */
function uncitedGates(
  files: ReadonlyArray<{ path: string; text: string }>,
): string[] {
  const findings: string[] = [];
  for (const { path, text } of files) {
    const blocks = path.endsWith('ci-local-gates.sh')
      ? text.split(/^(?=hr; echo "\[\d+\])/m)
      : [text];
    for (const block of blocks) {
      if (VALIDATOR_INVOCATION.test(block) && !block.includes(CLAUSE)) {
        const gate = /^hr; echo "\[(\d+)\]/.exec(block)?.[1] ?? 'file';
        findings.push(`${path}#${gate}`);
      }
    }
  }
  return findings;
}

function gateFiles(): Array<{ path: string; text: string }> {
  const workflows = readdirSync(join(REPO_ROOT, '.github/workflows'))
    .filter((name) => /\.ya?ml$/.test(name))
    .map((name) => `.github/workflows/${name}`);
  return [
    'scripts/ci-local-gates.sh',
    'package.json',
    'backend/package.json',
    ...workflows,
  ].map((path) => ({ path, text: readRepo(path) }));
}

describe('Feature 12 FR-006 one normative clause owns the list and the verdict rule', () => {
  it('BP-BLUEPRINT-0171-001 FR-006: INV-VERIFY-091 in PLATFORM_INVARIANTS_SPEC.md alone owns the required adverse-category list and the verdict rule, the helper exports the list as a frozen constant whose JSDoc cites that clause, and every gate that runs the validator cites the clause', () => {
    // One clause, in the INV-VERIFY family of the invariants spec.
    const all = clauses(readRepo(SPEC_PATH));
    const clause = all.get(CLAUSE);
    expect(clause).toBeDefined();
    expect(clause!.startsWith(`### ${CLAUSE} `)).toBe(true);
    const normative = normativeOf(clause!);
    expect(normative.length).toBeGreaterThan(0);

    // It names every required category of the helper's list...
    expect(Object.keys(CLAUSE_WORDING).sort()).toEqual(
      [...DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES].sort(),
    );
    for (const category of DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES) {
      expect(normative).toContain(CLAUSE_WORDING[category]);
    }
    // ...and the verdict rule: the three verdicts, the closed reason codes,
    // the no-admission rule and the offline-only NOT_APPLICABLE rule.
    for (const verdict of DEPARTMENT_ACCEPTANCE_VERDICTS) {
      expect(normative).toContain(`\`${verdict}\``);
    }
    for (const code of DEPARTMENT_ACCEPTANCE_REASON_CODES) {
      expect(normative).toContain(`\`${code}\``);
    }
    expect(normative).toContain(
      'A row with any pending item MUST NOT be admitted to a release profile',
    );
    expect(normative).toContain(
      'only offline restart or conflict ("where enabled") may instead be decided `NOT_APPLICABLE`',
    );
    // No other clause states the list: the owner is unique.
    const owners = [...all.entries()]
      .filter(([, text]) =>
        Object.values(CLAUSE_WORDING).every((w) =>
          normativeOf(text).includes(w),
        ),
      )
      .map(([id]) => id);
    expect(owners).toEqual([CLAUSE]);

    // The helper exports the list as a frozen constant whose JSDoc cites it.
    const helper = readRepo(HELPER_PATH);
    const decl = helper.indexOf(
      'export const DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES = Object.freeze(',
    );
    expect(decl).toBeGreaterThan(0);
    const before = helper.slice(0, decl);
    const jsdoc = before.slice(before.lastIndexOf('/**'));
    expect(jsdoc.trimEnd().endsWith('*/')).toBe(true);
    expect(jsdoc).toContain(CLAUSE);
    expect(Object.isFrozen(DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES)).toBe(
      true,
    );

    // Every gate that runs the validator cites the clause; the runnable gate
    // entry itself cites it. The scan is not vacuous: an uncited gate that
    // invokes the wrapper is reported.
    expect(uncitedGates(gateFiles())).toEqual([]);
    expect(readRepo(WRAPPER_PATH)).toContain(CLAUSE);
    expect(readRepo(WRAPPER_PATH)).toContain('FR-006');
    expect(
      uncitedGates([
        {
          path: 'scripts/ci-local-gates.sh',
          text:
            'hr; echo "[1] other"\ntrue\n' +
            'hr; echo "[2] department acceptance"\n' +
            'npx ts-node backend/scripts/department-acceptance-report.ts\n',
        },
        {
          path: '.github/workflows/x.yml',
          text: `run: npx ts-node backend/scripts/department-acceptance-report.ts # ${CLAUSE}`,
        },
      ]),
    ).toEqual(['scripts/ci-local-gates.sh#2']);
  });
});
