/**
 * INV-AUTHZ-190 class test: an operation the signed manifest enables in a
 * release-restricted runtime is refused by no second, hard-coded admission
 * list.
 *
 * Input: the operations the practice generator's OWN v4 PUBLICATION and SCHOOL
 * profiles enable (practice-root-core.cjs through the canonical mount, the
 * same code the custodian runs). For each one, every class- and method-level
 * guard of its compiled AppModule route runs for real under NODE_ENV=production
 * with the request carrying the ADR-007 decision for that route, exactly as
 * ReleaseAdmissionGuard leaves it. Only a closed, named list of
 * authentication, capability, step-up and abuse guards is not run; any other
 * guard (including a new one) is constructed with its real Reflector and the
 * production admission set, and a dependency it touches fails the test.
 *
 * 1. Register cells held open: no enabled operation is refused for release
 *    (404 RELEASE.OPERATION.DISABLED / 503 RELEASE_AUTHORITY_UNAVAILABLE).
 * 2. Same, without the ADR-007 decision: exactly the operations behind a
 *    route-level release gate are refused (the gate is not vacuous).
 * 3. Register cells as committed: exactly the pinned operations are refused,
 *    and for each one the cell term itself (called through, not replaced)
 *    reported a PENDING cell (a governed disposition, never a list).
 *
 * Scope: route guards only. Handler- and service-level release checks are not
 * executed here; none is reached by an operation these profiles enable (the
 * accept handler and identity-account.service gate rows no profile enables).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  compiledRoutesOf,
  loadAppModule,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import * as identityGate from '../identity/identity-requirement-gate';
import * as localeCatalogue from '../locale-policy/locale-policy-operations.catalogue';
import * as financeCollection from '../finance-collection/applicability/finance-collection-release-admission.helper';
import * as financeAdjustments from '../finance-adjustments/finance-adjustments.catalogue';
import * as academicCells from '../academic/academic-structure-applicability';
import type { ProfileManifestBody } from './release-authority.types';
import { generatePractice } from './testing/practice-generated-root.fixtures';
import { releaseRefusal } from './testing/route-release-decision.spec-helper';

jest.setTimeout(120_000);

/** Refused today only by PENDING register cells (FR-008 / STRUCT-GLOBAL-AC-PENDING). */
const CELL_BLOCKED = [
  'POST /api/v1/academic/assessments',
  'PUT /api/v1/academic/assessments/:id',
  'GET /api/v1/academic/subject-versions',
  'GET /api/v1/academic/subject-versions/:id',
  'GET /api/v1/academic/subject-versions/in-force',
  'GET /api/v1/finance/corrections',
  'GET /api/v1/finance/corrections/:id',
  'GET /api/v1/finance/ledger-reports/:kind',
  'GET /api/v1/finance/reversals',
  'GET /api/v1/finance/settlements/:id',
  'PATCH /api/v1/finance/fee-policy-drafts/:id',
  'POST /api/v1/academic/subject-versions',
  'POST /api/v1/academic/subject-versions/:id/archive',
  'POST /api/v1/academic/subject-versions/:id/supersede',
  'POST /api/v1/finance/corrections',
  'POST /api/v1/finance/corrections/:id/approve',
  'POST /api/v1/finance/fee-items',
  'POST /api/v1/finance/fee-items/:id/supersede',
  'POST /api/v1/finance/fee-policy-drafts',
  'POST /api/v1/finance/fee-policy-drafts/:id/publish',
  'POST /api/v1/finance/obligation-batches',
  'POST /api/v1/finance/obligation-batches/:id/resume',
  'POST /api/v1/finance/reversals',
  'POST /api/v1/finance/reversals/:id/decision',
  'POST /api/v1/finance/settlements/:id/allocations',
  'POST /api/v1/finance/settlements/manual',
];
// Admitted since the owner's signed receipt OWNER-CELLS-FIRST-SCHOOL-20261218
// settled BP-ACADEMIC-LEVEL-001 AC-005/006 and BP-INVITATION-ISSUE-001 AC-005.
const OWNER_SETTLED_ADMITTED = [
  'GET /api/v1/academic/level-structures/in-force',
  'POST /api/v1/academic/level-structures',
  'POST /api/v1/academic/level-structures/:id/supersede',
  'POST /api/v1/identity/invitations',
  'POST /api/v1/identity/invitations/:id/revoke',
  'POST /api/v1/platform/tenants/:tenantId/administrator-invitations',
];

/** Set by the call-through cell spies while one route is evaluated. */
let cellDenied = false;

describe('INV-AUTHZ-190 manifest-enabled operations pass every route-level gate', () => {
  const saved = process.env;
  let enabled: string[];
  let routes: Map<string, CompiledRoute[]>;

  beforeAll(() => {
    const practice = generatePractice(
      'practice-inv-authz-190',
      'practice-local',
      'v4',
      true,
      [],
    );
    const read = (name: string) =>
      (
        JSON.parse(readFileSync(join(practice.dir, name), 'utf8')) as {
          body: ProfileManifestBody;
        }
      ).body.enabled_operations;
    enabled = [
      ...new Set([
        ...read('publication-profile.signed.json'),
        ...read('school-profile.signed.json'),
      ]),
    ]
      .map((op) => op.replace(/^backend:/, ''))
      .sort();
    routes = new Map();
    for (const route of compiledRoutesOf(loadAppModule({ fullSurface: true })))
      routes.set(route.binding, [...(routes.get(route.binding) ?? []), route]);
  });

  beforeEach(() => {
    process.env = { ...saved, NODE_ENV: 'production' };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
  });
  afterEach(() => {
    process.env = saved;
    jest.restoreAllMocks();
  });

  function holdCellsOpen(): void {
    jest
      .spyOn(identityGate, 'assertRequirementAdmitted')
      .mockImplementation((id, admitted) => {
        if (!admitted?.has(id)) throw identityGate.operationDisabled();
      });
    jest.spyOn(localeCatalogue, 'requirementActivatable').mockReturnValue(true);
    jest
      .spyOn(financeCollection, 'financeCollectionReleaseDecision')
      .mockReturnValue({ activatable: true, refusal: null, pendingCells: [] });
    jest
      .spyOn(financeAdjustments, 'isFinanceAdjustmentsOperationAdmitted')
      .mockReturnValue(true);
    jest.spyOn(academicCells, 'academicRowActivatable').mockReturnValue(true);
  }

  /** Call-through spies: record when the register-cell term itself denies. */
  function recordCellDenials(): void {
    const assertCells = identityGate.assertRequirementAdmitted;
    jest
      .spyOn(identityGate, 'assertRequirementAdmitted')
      .mockImplementation((id, admitted, overrides) => {
        try {
          assertCells(id, admitted, overrides);
        } catch (error) {
          // The admission term named the row, so the refusal is a cell.
          if (admitted?.has(id)) cellDenied = true;
          throw error;
        }
      });
    const locale = localeCatalogue.requirementActivatable;
    jest
      .spyOn(localeCatalogue, 'requirementActivatable')
      .mockImplementation((requirement) => {
        const ok = locale(requirement);
        if (!ok) cellDenied = true;
        return ok;
      });
    const collection = financeCollection.financeCollectionReleaseDecision;
    jest
      .spyOn(financeCollection, 'financeCollectionReleaseDecision')
      .mockImplementation((requirement, release) => {
        const decision = collection(requirement, release);
        if (decision.refusal === 'PENDING_CELL') cellDenied = true;
        return decision;
      });
    const adjustments =
      financeAdjustments.isFinanceAdjustmentsOperationAdmitted;
    jest
      .spyOn(financeAdjustments, 'isFinanceAdjustmentsOperationAdmitted')
      .mockImplementation((operation, disposed) => {
        const ok = adjustments(operation, disposed);
        if (
          !ok &&
          operation.release === 'ENABLED' &&
          operation.globalAc.includes('PENDING')
        )
          cellDenied = true;
        return ok;
      });
    const academic = academicCells.academicRowActivatable;
    jest
      .spyOn(academicCells, 'academicRowActivatable')
      .mockImplementation((operation) => {
        const ok = academic(operation);
        if (!ok) cellDenied = true;
        return ok;
      });
  }

  async function refused(admitted: boolean): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    for (const op of enabled) {
      const compiled = routes.get(op) ?? [];
      expect({ op, compiled: compiled.length > 0 }).toEqual({
        op,
        compiled: true,
      });
      for (const route of compiled) {
        cellDenied = false;
        const refusal = await releaseRefusal(route, admitted);
        if (refusal) out[op] = `${refusal}:${cellDenied ? 'CELL' : 'NOT_CELL'}`;
      }
    }
    return out;
  }

  it('the practice v4 profiles enable the first-school operations, school step-up included', () => {
    expect(enabled.length).toBeGreaterThanOrEqual(72);
    for (const op of [
      'POST /api/v1/platform/tenants/:tenantId/administrator-invitations',
      'POST /api/v1/academic/level-structures',
      'POST /api/v1/academic/assessments',
      'POST /api/v1/auth/web-session/mfa/challenge',
      'POST /api/v1/auth/web-session/mfa/verify',
      'POST /api/v1/auth/web-session/elevate',
    ])
      expect(enabled).toContain(op);
  });

  it('1. with register cells held open, no enabled operation is refused for release', async () => {
    holdCellsOpen();
    expect(await refused(true)).toEqual({});
  });

  it('2. without the ADR-007 decision, every route-level release gate refuses (not vacuous)', async () => {
    holdCellsOpen();
    const gates = Object.values(await refused(false)).map((g) =>
      g.replace(/:(NOT_)?CELL$/, ''),
    );
    const byGate = gates.reduce<Record<string, number>>((acc, g) => {
      acc[g] = (acc[g] ?? 0) + 1;
      return acc;
    }, {});
    expect(byGate).toEqual({
      'AcademicCatalogueOperationGuard:RELEASE_AUTHORITY_UNAVAILABLE': 2,
      'FinanceAdjustmentsAdmissionGuard:RELEASE.OPERATION.DISABLED': 7,
      'InvitationIssueGate:RELEASE.OPERATION.DISABLED': 1,
      'InvitationRevokeGate:RELEASE.OPERATION.DISABLED': 1,
      'LocalePolicyAdmissionGuard:RELEASE.OPERATION.DISABLED': 12,
      'PlatformInvitationGate:RELEASE.OPERATION.DISABLED': 1,
    });
  });

  it('3. as committed, exactly the pinned operations stay refused, each by a PENDING register cell', async () => {
    recordCellDenials();
    const actual = await refused(true);
    expect(Object.keys(actual).sort()).toEqual([...CELL_BLOCKED].sort());
    for (const op of OWNER_SETTLED_ADMITTED)
      expect({
        op,
        enabled: enabled.includes(op),
        refused: op in actual,
      }).toEqual({
        op,
        enabled: true,
        refused: false,
      });
    for (const [op, refusal] of Object.entries(actual))
      expect({ op, cell: refusal.endsWith(':CELL') }).toEqual({
        op,
        cell: true,
      });
  });
});
