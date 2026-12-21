/**
 * INV-AUTHZ-191 class test: every operation of the first-school journey
 * (platform administrator invitation, the invitee's setup and MFA sign-in, and
 * the step-14 smoke's level-structure and attendance-policy calls) is admitted
 * by every route-level gate in a production-mode runtime carrying the practice
 * v4 profiles' ADR-007 decision, unless a PENDING register cell refuses it; a
 * refusal is reported as the exact register row and criterion that refuse it.
 *
 * The cell terms are called through, never replaced: a call-through spy only
 * records which register row the denying term named. The three cells that
 * refused the journey until 2026-12-18 (BP-INVITATION-ISSUE-001 AC-005,
 * BP-ACADEMIC-LEVEL-001 AC-005 and AC-006) were settled APPLIES by the owner's
 * signed receipt OWNER_CELLS_RECEIPT (STRUCT-GLOBAL-AC-PENDING, OWNER-ONLY);
 * the runtime table, the CSV, the reconciliation and this pin changed together.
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
import * as academicCells from '../academic/academic-structure-applicability';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import type { ProfileManifestBody } from './release-authority.types';
import { generatePractice } from './testing/practice-generated-root.fixtures';
import { releaseRefusal } from './testing/route-release-decision.spec-helper';

jest.setTimeout(120_000);

// Generated verbatim from the canonical sources; gate [84] checks freshness.
// The canonical Jest runtime mounts backend/ only (INV-VERIFY-097).
const ROOT = join(__dirname, '../../test/fixtures/canonical-mount');

/** The first-school journey (HOSTED_RUNBOOK steps 13-14, first-school-smoke.mjs). */
const JOURNEY = [
  'POST /api/v1/platform/tenants/:tenantId/administrator-invitations',
  'POST /api/v1/auth/web-session/setup/complete',
  'POST /api/v1/auth/web-session/login',
  'GET /api/v1/auth/web-session/status',
  'POST /api/v1/auth/web-session/mfa/enroll',
  'POST /api/v1/auth/web-session/mfa/verify',
  'POST /api/v1/auth/web-session/mfa/challenge',
  'GET /api/v1/academic/level-structures/in-force',
  'POST /api/v1/academic/level-structures',
  'POST /api/v1/attendance/policies',
  'POST /api/v1/attendance/policies/:id/publish',
];

/** Open owner dispositions that refuse a journey operation today: none. */
const OWNER_PENDING_REFUSALS: Record<string, string[]> = {};

const OWNER_CELLS_RECEIPT =
  'docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md';

/** The cells the owner's signed receipt settled, and the operations they refused before it. */
const OWNER_SETTLED: Record<string, string[]> = {
  'POST /api/v1/platform/tenants/:tenantId/administrator-invitations': [
    'BP-INVITATION-ISSUE-001/AC-005',
  ],
  'GET /api/v1/academic/level-structures/in-force': [
    'BP-ACADEMIC-LEVEL-001/AC-005',
    'BP-ACADEMIC-LEVEL-001/AC-006',
  ],
  'POST /api/v1/academic/level-structures': [
    'BP-ACADEMIC-LEVEL-001/AC-005',
    'BP-ACADEMIC-LEVEL-001/AC-006',
  ],
};

/**
 * Disclosed, not accepted: journey operations whose catalogue row has PENDING
 * register cells but whose route carries no cell term, so the runtime admits
 * them. A CTO decision is requested (a cell term, or a recorded reason).
 */
const ADMITTED_DESPITE_PENDING_ROW: Record<string, string> = {
  'POST /api/v1/auth/web-session/setup/complete': 'BP-INVITATION-ACCEPT-001',
  'POST /api/v1/auth/web-session/login': 'BP-RELEASE-TCB-001',
  'GET /api/v1/auth/web-session/status': 'BP-RELEASE-TCB-001',
  'POST /api/v1/auth/web-session/mfa/enroll': 'BP-IDENTITY-MFA-001',
  'POST /api/v1/auth/web-session/mfa/verify': 'BP-RELEASE-TCB-001',
  'POST /api/v1/auth/web-session/mfa/challenge': 'BP-RELEASE-TCB-001',
  'POST /api/v1/attendance/policies': 'BP-ATTENDANCE-POLICY-001',
  'POST /api/v1/attendance/policies/:id/publish': 'BP-ATTENDANCE-POLICY-001',
};

const normalise = (criterion: string) => `AC-${criterion.slice(-3)}`;

function pendingCells(requirement: string): string[] {
  const identity =
    identityGate.IDENTITY_REQUIREMENT_APPLICABILITY[
      requirement as identityGate.IdentityRequirementId
    ]?.cells;
  const row =
    identity ??
    localeCatalogue.LOCALE_POLICY_APPLICABILITY[requirement] ??
    academicCells.ACADEMIC_STRUCTURE_APPLICABILITY[requirement] ??
    {};
  return Object.entries(row)
    .filter(([, value]) => value === 'PENDING')
    .map(([criterion]) => `${requirement}/${normalise(criterion)}`);
}

function registerRows(): Map<string, Record<string, string>> {
  const [header, ...lines] = readFileSync(
    join(ROOT, 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv'),
    'utf8',
  )
    .trim()
    .split('\n');
  const columns = header.split(',');
  const rows = new Map<string, Record<string, string>>();
  for (const line of lines) {
    // Only the trailing 13 cell columns and the id are read; neither contains commas.
    const fields = line.split(',');
    const cells = fields.slice(-13);
    const row: Record<string, string> = {};
    columns.slice(-13).forEach((c, i) => (row[normalise(c)] = cells[i]));
    rows.set(fields[3], row);
  }
  return rows;
}

describe('INV-AUTHZ-191 the first-school journey is admitted unless a named register cell refuses it', () => {
  const saved = process.env;
  let enabled: Set<string>;
  let routes: Map<string, CompiledRoute[]>;
  let denied: Set<string>;

  beforeAll(() => {
    const practice = generatePractice(
      'practice-inv-authz-191',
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
    enabled = new Set(
      [
        ...read('publication-profile.signed.json'),
        ...read('school-profile.signed.json'),
      ].map((op) => op.replace(/^backend:/, '')),
    );
    routes = new Map();
    for (const route of compiledRoutesOf(loadAppModule({ fullSurface: true })))
      routes.set(route.binding, [...(routes.get(route.binding) ?? []), route]);
  });

  beforeEach(() => {
    process.env = { ...saved, NODE_ENV: 'production' };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    denied = new Set();
    const assertCells = identityGate.assertRequirementAdmitted;
    jest
      .spyOn(identityGate, 'assertRequirementAdmitted')
      .mockImplementation((id, admitted, overrides) => {
        try {
          assertCells(id, admitted, overrides);
        } catch (error) {
          if (admitted?.has(id)) denied.add(id);
          throw error;
        }
      });
    const locale = localeCatalogue.requirementActivatable;
    jest
      .spyOn(localeCatalogue, 'requirementActivatable')
      .mockImplementation((requirement) => {
        const ok = locale(requirement);
        if (!ok) denied.add(requirement);
        return ok;
      });
    const academic = academicCells.academicRowActivatable;
    jest
      .spyOn(academicCells, 'academicRowActivatable')
      .mockImplementation((operation) => {
        const ok = academic(operation);
        if (!ok)
          denied.add(academicCells.ACADEMIC_OPERATION_REQUIREMENT[operation]);
        return ok;
      });
  });
  afterEach(() => {
    process.env = saved;
    jest.restoreAllMocks();
  });

  it('the practice v4 profiles enable every journey operation and each is compiled', () => {
    for (const op of JOURNEY)
      expect({
        op,
        enabled: enabled.has(op),
        compiled: routes.has(op),
      }).toEqual({ op, enabled: true, compiled: true });
  });

  it('each journey operation is admitted, or refused only by its named PENDING register cells', async () => {
    const actual: Record<string, string[]> = {};
    const admitted: string[] = [];
    for (const op of JOURNEY) {
      for (const route of routes.get(op) ?? []) {
        denied.clear();
        const refusal = await releaseRefusal(route, true);
        if (!refusal) {
          admitted.push(op);
          continue;
        }
        const cells = [...denied].flatMap(pendingCells).sort();
        // A refusal no cell term reported is named as such, never hidden.
        actual[op] = cells.length ? cells : [`NOT_A_CELL:${refusal}`];
      }
    }
    expect(actual).toEqual(OWNER_PENDING_REFUSALS);
    // The operations the settled cells refused before the receipt are now admitted.
    for (const op of Object.keys(OWNER_SETTLED))
      expect({ op, admitted: admitted.includes(op) }).toEqual({
        op,
        admitted: true,
      });
  });

  it('every settled cell is APPLIES in the register CSV, the runtime table and the K14 reconciliation, under the signed owner receipt', () => {
    expect(
      readFileSync(join(ROOT, OWNER_CELLS_RECEIPT), 'utf8')
        .split('\n')
        .find((line) => line.startsWith('Status: ')),
    ).toMatch(/^Status: ACCEPTED BY THE OWNER /);
    const register = registerRows();
    const reconciled = new Map(
      (
        JSON.parse(
          readFileSync(
            join(
              ROOT,
              'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json',
            ),
            'utf8',
          ),
        ) as {
          cells: {
            row_or_control: string;
            criterion: string;
            reconciled: string;
          }[];
        }
      ).cells.map((c) => [`${c.row_or_control}/${c.criterion}`, c.reconciled]),
    );
    const cells = [...new Set(Object.values(OWNER_SETTLED).flat())];
    expect(cells).toHaveLength(3);
    for (const cell of cells) {
      const [row, criterion] = cell.split('/');
      expect({
        cell,
        register: register.get(row)?.[criterion],
        reconciled: reconciled.get(cell),
        runtimePending: pendingCells(row).includes(cell),
      }).toEqual({
        cell,
        register: 'APPLIES',
        reconciled: 'APPLIES',
        runtimePending: false,
      });
    }
  });

  it('discloses the journey operations admitted although their catalogue row has PENDING cells', () => {
    const register = registerRows();
    const actual: Record<string, string> = {};
    for (const op of JOURNEY) {
      if (OWNER_PENDING_REFUSALS[op]) continue;
      const row = RELEASE_CATALOGUE_ENTRIES.find(
        (e) => e.binding === op,
      )?.requirement_id;
      const cells = row ? register.get(row) : undefined;
      if (row && cells && Object.values(cells).includes('PENDING'))
        actual[op] = row;
    }
    expect(actual).toEqual(ADMITTED_DESPITE_PENDING_ROW);
  });
});
