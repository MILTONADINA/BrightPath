/**
 * P5#39 requirement-row titles. A row is counted only when one test title holds
 * its row label and one of its requirement ids and no NOT_PROVEN, and several
 * features share both a label and an id (BP-RELEASE-AC-001, BP-GLOBAL-AC-003),
 * so the title also names its feature.
 *
 * The proofs read here live in backend/src and apps/portal/src, so this runs on
 * the host as a repo-contract test (INV-VERIFY-097), not in the backend-only run.
 * The row data stays in the table: a title of this file must never carry a
 * label and an id, or the file would credit a row by itself.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ts from 'typescript';

type Row = [feature: string, label: string, id: string, proof: string];

const REPO_ROOT = join(__dirname, '../../..');
const TICKETS = 'backend/src/it-support/tickets';
const PORTAL = 'apps/portal/src/components/ict-support/__tests__';

const CLINICAL_ROWS: Row[] = [
  [
    '07',
    'FR-009',
    'BP-RELEASE-AC-001',
    'backend/src/clinic-visits/clinical-release.FR-009.spec.ts',
  ],
];

const UNTITLED_ROWS: Row[] = [
  ['20', 'FR-001', 'BP-GLOBAL-AC-003', `${TICKETS}/it-support-fr-001.spec.ts`],
  ['20', 'FR-002', 'BP-GLOBAL-AC-002', `${TICKETS}/it-support-fr-002.spec.ts`],
  ['20', 'FR-003', 'BP-GLOBAL-AC-004', `${TICKETS}/it-support-fr-003.spec.ts`],
  [
    '20',
    'FR-004',
    'BP-AUDIT-WRITE-001',
    `${TICKETS}/it-support-fr-004.spec.ts`,
  ],
  ['20', 'FR-005', 'BP-RELEASE-AC-001', `${TICKETS}/it-support-fr-005.spec.ts`],
  ['20', 'FR-006', 'BP-GLOBAL-AC-005', `${PORTAL}/FR-006.test.tsx`],
  ['20', 'FR-007', 'BP-GLOBAL-AC-008', `${PORTAL}/FR-007.test.tsx`],
  [
    '20',
    'FR-008',
    'BP-GLOBAL-AC-013',
    'backend/src/it-support/it-support-fr-008.repo-contract.test.ts',
  ],
  [
    '20',
    'FR-009',
    'BP-ICT-SUPPORT-AUTHORITY-001',
    `${TICKETS}/it-support-fr-009.spec.ts`,
  ],
  [
    '20',
    'FR-010',
    'BP-ICT-SUPPORT-TICKET-001',
    `${TICKETS}/it-support-fr-010.spec.ts`,
  ],
  [
    '20',
    'FR-011',
    'BP-ICT-DEVICE-INVENTORY-001',
    'backend/src/it-support/devices/FR-011.spec.ts',
  ],
  [
    '20',
    'FR-012',
    'BP-ICT-INTEGRATION-ADMIN-001',
    'backend/src/it-support/integration-changes/FR-012.spec.ts',
  ],
  [
    '20',
    'FR-013',
    'BP-ICT-SERVICE-INVENTORY-001',
    'backend/src/it-support/services/FR-013.spec.ts',
  ],
  [
    '20',
    'FR-014',
    'BP-ICT-SUPPORT-AUTHORITY-001',
    `${TICKETS}/it-support-fr-014.spec.ts`,
  ],
  [
    '20',
    'FR-015',
    'BP-ICT-SUPPORT-TICKET-001',
    `${TICKETS}/it-support-fr-015.spec.ts`,
  ],
];

const SHARED_LABEL_ROWS: Row[] = [
  [
    '10',
    'FR-008',
    'BP-AUDIT-WRITE-001',
    'backend/src/counseling/FR-008.audit-minimization.spec.ts',
  ],
  [
    '23',
    'FR-001',
    'BP-GLOBAL-AC-003',
    'backend/src/library/library-copies-us-23-2.spec.ts',
  ],
  [
    '23',
    'FR-002',
    'BP-GLOBAL-AC-002',
    'backend/src/library/library-list-query.spec.ts',
  ],
  [
    '23',
    'FR-003',
    'BP-GLOBAL-AC-004',
    'backend/src/library/library-intent-fr-003.spec.ts',
  ],
  [
    '23',
    'FR-004',
    'BP-AUDIT-WRITE-001',
    'backend/src/library/library-audit-atomic.spec.ts',
  ],
  [
    '23',
    'FR-005',
    'BP-RELEASE-AC-001',
    'backend/src/library/library-release-gate.spec.ts',
  ],
];

/** Every literal title given to describe, it or test in one file. */
function titlesOf(proof: string): string[] {
  const path = join(REPO_ROOT, proof);
  if (!existsSync(path)) return [];
  const source = ts.createSourceFile(
    proof,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const titles: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(source);
      const title = node.arguments[0];
      if (
        /^(describe|it|test)\b/.test(callee) &&
        title &&
        ts.isStringLiteralLike(title)
      )
        titles.push(title.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return titles;
}

function uncounted(rows: Row[]): string[] {
  return rows
    .filter(
      ([feature, label, id, proof]) =>
        !titlesOf(proof).some(
          (title) =>
            title.includes(`feature ${feature} `) &&
            title.includes(label) &&
            title.includes(id) &&
            !title.includes('NOT_PROVEN'),
        ),
    )
    .map(([feature, label]) => `${feature} ${label}`);
}

describe('P5#39 requirement row titles', () => {
  it('the clinical release row is scoped to its feature by a proof title', () => {
    expect(uncounted(CLINICAL_ROWS)).toEqual([]);
  });

  it('every row that had no creditable title now has one in its proof file', () => {
    expect(uncounted(UNTITLED_ROWS)).toEqual([]);
  });

  it('a row whose label and id other features share names its feature too', () => {
    expect(uncounted(SHARED_LABEL_ROWS)).toEqual([]);
  });
});
