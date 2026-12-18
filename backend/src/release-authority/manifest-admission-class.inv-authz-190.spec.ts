/**
 * INV-AUTHZ-190 class test: an operation the signed manifest enables in a
 * release-restricted runtime is refused by no second, hard-coded admission
 * list. Withholding an operation from every release is the release
 * catalogue's `deny_only` entry alone (CTO ruling 2026-12-18).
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
 *    (404 RELEASE.OPERATION.DISABLED / 503 RELEASE_AUTHORITY_UNAVAILABLE);
 *    the operations the two retired code locks used to refuse pass.
 * 2. Same, without the ADR-007 decision: exactly the operations behind a
 *    route-level release gate are refused (the gate is not vacuous).
 * 3. Register cells as committed: exactly the pinned operations are refused,
 *    and for each one the cell term itself (called through, not replaced)
 *    reported a PENDING cell (a governed disposition, never a list).
 *
 * 4. (a) Every academic/locale operation of a FIRST_SCHOOL_PORTAL_V1 list A
 *    row: manifest + cells open -> admitted; cells as committed -> refused by
 *    the cell term naming the PENDING cells; manifest omits it -> refused.
 * 5. (b) Every other academic/locale operation is a `deny_only` catalogue
 *    entry: a manifest naming it is refused at admission (OPERATION_WITHHELD)
 *    and by the catalogue gate.
 * 6. (c) Census: no file under backend/src other than the release catalogue
 *    and the admission helper declares a static admitted set, flag or code
 *    lock, except the reviewed, reasoned exceptions (stale ones fail).
 *
 * Scope: route guards only. Handler- and service-level release checks are not
 * executed here; none is reached by an operation these profiles enable (the
 * accept handler and identity-account.service gate rows no profile enables).
 */
import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  routeGuards,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import * as identityGate from '../identity/identity-requirement-gate';
import * as localeCatalogue from '../locale-policy/locale-policy-operations.catalogue';
import * as financeCollection from '../finance-collection/applicability/finance-collection-release-admission.helper';
import * as financeAdjustments from '../finance-adjustments/finance-adjustments.catalogue';
import * as academicCells from '../academic/academic-structure-applicability';
import { ACADEMIC_CATALOGUE_OPERATIONS } from '../common/capabilities/academic-structure.capabilities';
import { ACADEMIC_CATALOGUE_OPERATION_KEY } from '../academic/academic-catalogue-operation.decorator';
import { LOCALE_POLICY_OPERATION_KEY } from '../locale-policy/locale-policy-admission.guard';
import { decideCatalogueGate } from '../release-catalogue/release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { withheldOperationIds } from '../release-catalogue/release-catalogue-withheld.helper';
import { WITHHELD_OPERATION_IDS } from './withheld-operation-ids.projection';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  admitProfileManifest,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBuildObservation,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testSigner,
} from './testing/release-authority.fixtures';
import { RELEASE_ADMISSION_SET } from './release-admission-set.provider';
import { RELEASE_AUTHORITY_ADMISSION } from './release-authority-gate.helper';
import type { ProfileManifestBody } from './release-authority.types';
import { EMPTY_RELEASE_ADMISSION } from './staging-boot-policy.loader';
import { generatePractice } from './testing/practice-generated-root.fixtures';

jest.setTimeout(120_000);

/** Not release admission: authentication, capability/scope, step-up and abuse budgets. */
const NOT_RELEASE_GATES = new Set([
  'SupabaseGuard',
  'RecentReauthGuard',
  'SchoolCapabilityGuard',
  'RolesGuard',
  'LocalePolicyCapabilityGuard',
  'FinanceCollectionCapabilityGuard',
  'EnrollmentWriteScopeGuard',
  'AbuseBudgetGuard',
  'PasswordLoginBudgetGuard',
]);

const RELEASE_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
]);

/** Refused today only by PENDING register cells (FR-008 / STRUCT-GLOBAL-AC-PENDING). */
const CELL_BLOCKED = [
  'POST /api/v1/academic/assessments',
  'PUT /api/v1/academic/assessments/:id',
  'GET /api/v1/academic/level-structures/in-force',
  'GET /api/v1/academic/subject-versions/in-force',
  'GET /api/v1/finance/corrections',
  'GET /api/v1/finance/corrections/:id',
  'GET /api/v1/finance/ledger-reports/:kind',
  'GET /api/v1/finance/reversals',
  'GET /api/v1/finance/settlements/:id',
  'PATCH /api/v1/finance/fee-policy-drafts/:id',
  'POST /api/v1/academic/level-structures',
  'POST /api/v1/academic/level-structures/:id/supersede',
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
  'POST /api/v1/identity/invitations',
  'POST /api/v1/identity/invitations/:id/revoke',
  'POST /api/v1/platform/tenants/:tenantId/administrator-invitations',
];

/**
 * Refused before the CTO ruling of 2026-12-18 by the two retired code locks
 * (LB-07-ACADEMIC academic set; locale-policy `admitted` flags). All are list
 * A rows 16, 17 and 29: decided now by manifest + register cells only.
 */
const FORMERLY_CODE_LOCKED = [
  'GET /api/v1/academic/level-structures/in-force',
  'GET /api/v1/academic/subject-versions/in-force',
  'POST /api/v1/academic/assessments',
  'POST /api/v1/academic/level-structures',
  'POST /api/v1/academic/level-structures/:id/supersede',
  'POST /api/v1/academic/subject-versions',
  'POST /api/v1/academic/subject-versions/:id/archive',
  'POST /api/v1/academic/subject-versions/:id/supersede',
  'PUT /api/v1/academic/assessments/:id',
];

/** A dependency the release decision must never need. */
const UNUSED = new Proxy(
  {},
  {
    get(_target, property) {
      if (property === 'then') return undefined;
      throw new Error(`INV-AUTHZ-190 sentinel: dependency.${String(property)}`);
    },
  },
);

type GuardClass = new (...args: unknown[]) => {
  canActivate(context: unknown): unknown;
};

function construct(guard: unknown): {
  canActivate(context: unknown): unknown;
} {
  if (typeof guard !== 'function')
    return guard as { canActivate(c: unknown): unknown };
  const types = (Reflect.getMetadata('design:paramtypes', guard) ??
    []) as unknown[];
  const declared = (Reflect.getMetadata('self:paramtypes', guard) ?? []) as {
    index: number;
    param: unknown;
  }[];
  const args = types.map((type, index) => {
    const token = declared.find((d) => d.index === index)?.param ?? type;
    if (token === Reflector) return new Reflector();
    if (token === RELEASE_ADMISSION_SET) return EMPTY_RELEASE_ADMISSION;
    return UNUSED;
  });
  return new (guard as GuardClass)(...args);
}

function guardName(guard: unknown): string {
  return typeof guard === 'function'
    ? guard.name
    : (guard as object).constructor.name;
}

/** Set by the call-through cell spies while one route is evaluated. */
let cellDenied = false;

/** The release refusal code a route's non-allowlisted guards raise, or null. */
async function releaseRefusal(
  route: CompiledRoute,
  admitted: boolean,
): Promise<string | null> {
  const binding = route.binding;
  const method = binding.slice(0, binding.indexOf(' '));
  const req: Record<string, unknown> = {
    method,
    headers: { 'idempotency-key': 'inv-authz-190-class' },
    body: {},
    params: {},
  };
  if (admitted)
    req[RELEASE_AUTHORITY_ADMISSION] = {
      target_key: 'inv-authz-190',
      manifest_digest: null,
      generation: 1n,
      operation_id: `backend:${binding}`,
      stream_bound: null,
    };
  for (const guard of routeGuards(route)) {
    if (NOT_RELEASE_GATES.has(guardName(guard))) continue;
    try {
      await construct(guard).canActivate(routeContext(route, req));
    } catch (error) {
      if (error instanceof Error && error.message.includes('sentinel'))
        throw new Error(
          `${guardName(guard)} on ${binding} reached a dependency before its release decision`,
        );
      const body =
        error instanceof HttpException ? error.getResponse() : undefined;
      const code =
        typeof body === 'object' && body !== null && 'code' in body
          ? String((body as { code: unknown }).code)
          : '';
      if (RELEASE_CODES.has(code)) return `${guardName(guard)}:${code}`;
      // Any other refusal (403 no principal, validation) is past this guard's
      // release decision; the remaining guards still run.
    }
  }
  return null;
}

/** FIRST_SCHOOL_PORTAL_V1 list A requirement rows, read from the profile document (its vendored, byte-checked copy, INV-VERIFY-097). */
function listARows(): Set<string> {
  const text = readFileSync(
    join(
      __dirname,
      '../../test/fixtures/canonical-mount/docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md',
    ),
    'utf8',
  );
  const start = text.indexOf('### A. Proposed ENABLED');
  const end = text.indexOf('### B.', start);
  return new Set(
    [
      ...text.slice(start, end).matchAll(/^\| \d+ \| `(BP-[A-Z0-9-]+)` \|/gm),
    ].map((m) => m[1]),
  );
}

/**
 * A list A row whose operation mapping the profile does not settle is treated
 * as NOT list A (CTO ruling point 4) and withheld. Reason per binding.
 */
const AMBIGUOUS_LIST_A: Readonly<Record<string, string>> = {
  'GET /api/v1/settings/locale-policy':
    'LOCALE_POLICY_READ is mapped in code to row 16 BP-ACADEMIC-LEVEL-001 ("Grade/level structure"); the profile does not say the school locale policy belongs to that row',
};

/** The academic/locale requirement row a compiled route declares, or null. */
function academicOrLocaleRequirement(route: CompiledRoute): string | null {
  const academic: unknown = Reflect.getMetadata(
    ACADEMIC_CATALOGUE_OPERATION_KEY,
    route.handler,
  );
  if (typeof academic === 'string' && academic in ACADEMIC_CATALOGUE_OPERATIONS)
    return academicCells.ACADEMIC_OPERATION_REQUIREMENT[
      academic as keyof typeof ACADEMIC_CATALOGUE_OPERATIONS
    ];
  const locale = new Reflector().getAllAndOverride<string | undefined>(
    LOCALE_POLICY_OPERATION_KEY,
    [route.handler, route.controller],
  );
  return locale
    ? localeCatalogue.localePolicyOperation(
        locale as localeCatalogue.LocalePolicyOperationId,
      ).requirement
    : null;
}

/** The PENDING global-acceptance cells of one academic or locale row. */
function pendingCells(requirement: string): string[] {
  const locale = localeCatalogue.LOCALE_POLICY_APPLICABILITY[requirement];
  if (locale)
    return Object.entries(locale)
      .filter(([, v]) => v === 'PENDING')
      .map(([k]) => k);
  return Object.entries(
    academicCells.ACADEMIC_STRUCTURE_APPLICABILITY[requirement] ?? {},
  )
    .filter(([, v]) => v === 'PENDING')
    .map(([k]) => k.replace(/_/g, '-'));
}

/**
 * Census (c): a static admitted set, flag or code lock. Allowed only in the
 * release catalogue and the runtime admission helper; every other match is a
 * reviewed exception with its reason, and an exception that no longer matches
 * fails as stale.
 */
const ADMISSION_SET =
  /^[ \t]*(?:export\s+)?const\s+([A-Z0-9_]*ADMITTED[A-Z0-9_]*)\s*(?::[^=]+)?=\s*(?:new Set|Object\.freeze|immutableSet|\[|\{)/gm;
const ADMISSION_FLAG = /^[ \t]*admitted:\s*(?:true|false),?[ \t]*$/m;
const CODE_LOCK = /\b\w+LockAdmits\b/;
const CENSUS_ALLOWED = new Set([
  'release-catalogue/release-catalogue.entries.ts',
  'release-authority/runtime-operation-admission.helper.ts',
]);
const OUTSIDE_RULING =
  'feature-level static list outside the academic/locale scope of the 2026-12-18 ruling; empty, so it admits nothing and refuses only; converting it to catalogue withholding is open debt';
const CENSUS_EXCEPTIONS: Readonly<Record<string, string>> = {
  'identity/identity-requirement-gate.ts': `SIGNED_PROFILE_ADMITTED_REQUIREMENTS: staging/dev identity rows only; a restricted runtime uses the manifest term (INV-AUTHZ-190) and the cells. ${OUTSIDE_RULING}`,
  'assets/journeys/asj-admission.guard.ts': `ASSET_JOURNEY_ADMITTED_OPERATIONS: ${OUTSIDE_RULING}`,
  'common/capabilities/employment-relationships.capabilities.ts': `EMPLOYMENT_ADMITTED_OPERATIONS: ${OUTSIDE_RULING}`,
  'common/capabilities/file-issuance.capabilities.ts': `FILE_ISSUANCE_ADMITTED_OPERATIONS (OWNER-FILE-001): ${OUTSIDE_RULING}`,
  'common/capabilities/ict-support.capabilities.ts': `ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1 (no ICT row in lists A-C): ${OUTSIDE_RULING}`,
  'common/capabilities/durable-process-release-comms.capabilities.ts': `DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS: ${OUTSIDE_RULING}`,
  'common/capabilities/institution-model-authority.capabilities.ts': `ADMITTED_MERCHANT_PROVIDER_OPERATIONS: provider bindings, not route admission; ${OUTSIDE_RULING}`,
  'integrations/webhook-admission.guard.ts': `WEBHOOK_ADMITTED_ROWS: ${OUTSIDE_RULING}`,
  'sync/native-offline-journeys.helper.ts': `NATIVE_OFFLINE_ADMITTED_OPERATIONS: native offline allowlist (LB-09), not online release admission; ${OUTSIDE_RULING}`,
  'admissions/admissions-release-profile.ts': `PROFILE_ADMITTED_ROWS / PROFILE_ADMITTED_EVIDENCE_ITEM_OPERATIONS (feature 04): ${OUTSIDE_RULING}`,
  'staff/hr-prototype-containment.catalogue.ts': `ADMITTED_HR_PROTOTYPE_OPERATION_IDS (HR prototype containment): ${OUTSIDE_RULING}`,
  'alumni-outcomes/alumni-journey-claims.helper.ts': `ADMITTED_ALUMNI_OFFLINE_OPERATIONS: offline allowlist, not online release admission; ${OUTSIDE_RULING}`,
  'release-control/release-activation-preconditions.helper.ts':
    'ADMITTED_REHEARSAL_RECORDS: rehearsal evidence records (AC-010), not operations; empty',
  'common/graph-api-sync-policy-helper.ts':
    "OFFLINE_ADMITTED_SURFACES: the surfaces ('native') an offline operation may run on, not an operation admission list",
};

function censusMatches(root: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        walk(path);
        continue;
      }
      if (
        !name.endsWith('.ts') ||
        /\.(spec|test)\.ts$|spec-helper|\.d\.ts$/.test(name)
      )
        continue;
      const text = readFileSync(path, 'utf8');
      const hits = [...text.matchAll(ADMISSION_SET)]
        .map((m) => m[1])
        .filter((n) => !n.includes('NOT_ADMITTED'));
      if (
        /\.(catalogue|capabilities)\.ts$/.test(name) &&
        ADMISSION_FLAG.test(text)
      )
        hits.push('static admitted flag');
      const lock = CODE_LOCK.exec(text);
      if (lock) hits.push(`code lock ${lock[0]}`);
      if (hits.length) out[path.slice(root.length + 1)] = hits;
    }
  };
  walk(root);
  return out;
}

const artifactSigner = testSigner('inv-authz-190-artifact');
const profileSigner = testSigner('inv-authz-190-profile');
const admissionPolicy = testPolicy([
  { signer: artifactSigner, roles: ['ARTIFACT_SIGNER'] },
  { signer: profileSigner, roles: ['PROFILE_SIGNER', 'OWNER_APPROVER'] },
]);

/** Findings of a signed profile manifest that enables exactly `operations`. */
function profileAdmissionFindings(operations: string[]): string[] {
  const artifactDigest = manifestDigest(testArtifactBody());
  const ctx: AdmissionContext = {
    profile_contract: testProfileContract(),
    observed_build: testBuildObservation(),
    policy: admissionPolicy,
    policy_digest: sha256Digest('policy'),
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: new Set([...TEST_CATALOGUE_IDS, ...operations]),
    now: new Date('2026-06-01T00:00:00Z'),
  };
  const verdict = admitProfileManifest(
    signEnvelope(
      testProfileBody(artifactDigest, {
        enabled_operations: operations,
        dependencies: {},
      }),
      [profileSigner],
    ),
    ctx,
    new Set([artifactDigest]),
    null,
  );
  return verdict.ok ? [] : verdict.findings;
}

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

  it('0. the practice profiles enable no operation the release catalogue withholds', () => {
    const withheld = withheldOperationIds();
    expect(withheld.size).toBeGreaterThan(0);
    expect(enabled.filter((op) => withheld.has(`backend:${op}`))).toEqual([]);
  });

  it('1. with register cells held open, no enabled operation is refused for release', async () => {
    holdCellsOpen();
    expect(await refused(true)).toEqual({});
  });

  it('1b. the operations the retired code locks refused pass with cells open and stay refused only by a PENDING cell as committed', async () => {
    holdCellsOpen();
    const open = await refused(true);
    for (const op of FORMERLY_CODE_LOCKED) {
      expect(enabled).toContain(op);
      expect({ op, refusal: open[op] }).toEqual({ op, refusal: undefined });
    }
    jest.restoreAllMocks();
    recordCellDenials();
    const committed = await refused(true);
    for (const op of FORMERLY_CODE_LOCKED)
      expect({ op, cell: committed[op]?.endsWith(':CELL') }).toEqual({
        op,
        cell: true,
      });
  });

  it('2. without the ADR-007 decision, every route-level release gate refuses (not vacuous)', async () => {
    holdCellsOpen();
    const gates = Object.values(await refused(false)).map((g) =>
      g.replace(/:(NOT_CELL|CELL)$/, ''),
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
      'LocalePolicyAdmissionGuard:RELEASE.OPERATION.DISABLED': 7,
      'PlatformInvitationGate:RELEASE.OPERATION.DISABLED': 1,
    });
  });

  it('3. as committed, exactly the pinned operations stay refused, each by a PENDING register cell', async () => {
    recordCellDenials();
    const actual = await refused(true);
    expect(Object.keys(actual).sort()).toEqual([...CELL_BLOCKED].sort());
    for (const [op, refusal] of Object.entries(actual))
      expect({ op, cell: refusal.endsWith(':CELL') }).toEqual({
        op,
        cell: true,
      });
  });

  describe('CTO ruling 2026-12-18: academic and locale-policy admission', () => {
    let listA: Set<string>;
    let scoped: { route: CompiledRoute; requirement: string }[];
    const index = new Map(RELEASE_CATALOGUE_ENTRIES.map((e) => [e.binding, e]));
    const isListA = (r: { route: CompiledRoute; requirement: string }) =>
      listA.has(r.requirement) &&
      !Object.hasOwn(AMBIGUOUS_LIST_A, r.route.binding);

    beforeAll(() => {
      listA = listARows();
      scoped = [];
      for (const list of routes.values())
        for (const route of list) {
          const requirement = academicOrLocaleRequirement(route);
          if (requirement) scoped.push({ route, requirement });
        }
    });

    it('the profile document has 55 list A rows; 23 academic/locale routes are list A, 5 are not', () => {
      expect(listA.size).toBe(55);
      const a = scoped.filter(isListA).map((r) => r.route.binding);
      const notA = scoped
        .filter((r) => !isListA(r))
        .map((r) => r.route.binding);
      expect(a).toHaveLength(23);
      expect(notA.sort()).toEqual(
        [
          'GET /api/v1/privacy/rights-cases/:id',
          'GET /api/v1/settings/locale-policy',
          'POST /api/v1/privacy/rights-cases',
          'POST /api/v1/privacy/rights-cases/:id/erasure-plan',
          'POST /api/v1/privacy/rights-cases/:id/erasure-plan/execute',
        ].sort(),
      );
      for (const binding of Object.keys(AMBIGUOUS_LIST_A))
        expect(notA).toContain(binding);
    });

    it('(a) every list A operation: manifest + cells open -> admitted; cells as committed -> refused naming the PENDING cells; manifest omits it -> refused', async () => {
      const verdicts: Record<string, unknown> = {};
      for (const { route, requirement } of scoped.filter(isListA)) {
        // Not withheld: the catalogue holds no list A operation back.
        expect({
          b: route.binding,
          withheld: index.get(route.binding)?.deny_only === true,
        }).toEqual({ b: route.binding, withheld: false });
        holdCellsOpen();
        const open = await releaseRefusal(route, true);
        const omitted = await releaseRefusal(route, false);
        jest.restoreAllMocks();
        recordCellDenials();
        cellDenied = false;
        const committed = await releaseRefusal(route, true);
        verdicts[route.binding] = {
          open,
          omitted: omitted !== null,
          committed: committed !== null && cellDenied,
          cells: pendingCells(requirement),
        };
        jest.restoreAllMocks();
      }
      for (const [binding, verdict] of Object.entries(verdicts))
        expect({ binding, verdict }).toEqual({
          binding,
          verdict: {
            open: null,
            omitted: true,
            committed: true,
            cells: ['BP-GLOBAL-AC-005', 'BP-GLOBAL-AC-006'],
          },
        });
      expect(Object.keys(verdicts)).toHaveLength(23);
    });

    it('(b) every non-list-A operation is withheld by the catalogue: a manifest naming it is refused at admission and by the gate', () => {
      const notA = scoped.filter((r) => !isListA(r));
      expect(notA).toHaveLength(5);
      const withheld = withheldOperationIds();
      // The verifier's measured projection is exactly the catalogue's withheld set.
      expect([...WITHHELD_OPERATION_IDS].sort()).toEqual([...withheld].sort());
      for (const { route } of notA) {
        const op = `backend:${route.binding}`;
        const entry = index.get(route.binding);
        expect({ op, deny_only: entry?.deny_only }).toEqual({
          op,
          deny_only: true,
        });
        expect(withheld.has(op)).toBe(true);
        expect(profileAdmissionFindings([op])).toContain(
          `OPERATION_WITHHELD:${op}`,
        );
        const verdict = decideCatalogueGate({
          binding: route.binding,
          index,
          admitted: new Set([entry?.catalogue_operation_id ?? '']),
        });
        expect({ op, verdict }).toEqual({
          op,
          verdict: {
            allow: false,
            code: 'RELEASE.OPERATION.DISABLED',
            reason: 'UNLISTED_BINDING',
            operation_class: 'UNMAPPED',
          },
        });
      }
      // A list A operation is not refused as withheld at admission.
      expect(
        profileAdmissionFindings([
          'backend:POST /api/v1/academic/level-structures',
        ]).filter((f) => f.startsWith('OPERATION_WITHHELD')),
      ).toEqual([]);
    });

    it('(c) census: no static admitted set, flag or code lock outside the catalogue and the admission helper, except reviewed exceptions', () => {
      const matches = censusMatches(join(__dirname, '..'));
      const unreviewed = Object.keys(matches).filter(
        (file) =>
          !CENSUS_ALLOWED.has(file) && !Object.hasOwn(CENSUS_EXCEPTIONS, file),
      );
      expect({
        unreviewed: unreviewed.map((f) => `${f}: ${matches[f].join(', ')}`),
      }).toEqual({ unreviewed: [] });
      const stale = Object.keys(CENSUS_EXCEPTIONS).filter(
        (file) => !matches[file],
      );
      expect({ stale }).toEqual({ stale: [] });
      for (const reason of Object.values(CENSUS_EXCEPTIONS))
        expect(reason.length).toBeGreaterThan(20);
    });

    it('(d) ambiguous row: the three assessment-assignment reads stay out of the typed catalogue (UNMAPPED, refused) until the CTO settles row 19 vs row 29', () => {
      // Ruling point 4: a row the profile does not settle is not list A. The
      // code maps these reads to row 29 BP-ASSESSMENT-DEFINE-001, but the
      // profile's row 19 BP-ACADEMIC-ASSIGNMENT-001 ("Staff assignment to
      // subject/cohort/period") may own them. Until the CTO rules, no typed
      // entry may exist, so ReleaseOperationGuard refuses each as UNMAPPED and
      // no manifest can enable it through row 29's cells.
      const ambiguous = {
        'academic.assessment_assignment.list_mine':
          'GET /api/v1/academic/assessment-assignments',
        'academic.assessment_assignment.list_school':
          'GET /api/v1/academic/assessment-assignments/school',
        'academic.assessment_assignment.list_holders':
          'GET /api/v1/academic/assessment-assignments/holders',
      };
      const typed = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) =>
          Object.hasOwn(ambiguous, e.catalogue_operation_id) ||
          Object.values(ambiguous).includes(e.binding),
      ).filter((e) => e.deny_only !== true);
      expect(typed.map((e) => e.catalogue_operation_id)).toEqual([]);
      const unmapped = readFileSync(
        join(__dirname, '..', '..', 'release-catalogue-unmapped.baseline'),
        'utf8',
      ).split('\n');
      expect(
        Object.values(ambiguous).filter((b) => !unmapped.includes(b)),
      ).toEqual([]);
    });

    it('(c2) census: no exception lies in the academic/locale scope of the ruling, and the outside-scope debt is pinned at 12 lists', () => {
      const inRulingScope = Object.keys(CENSUS_EXCEPTIONS).filter((file) =>
        /^(academic[^/]*|locale-policy|settings)\//.test(file),
      );
      expect(inRulingScope).toEqual([]);
      // Named debt, never a silent growth path: a new outside-scope list must
      // be converted to catalogue withholding instead of joining this set.
      const outsideScopeDebt = Object.keys(CENSUS_EXCEPTIONS).filter((file) =>
        CENSUS_EXCEPTIONS[file].includes(OUTSIDE_RULING),
      );
      expect(outsideScopeDebt).toHaveLength(12);
    });
  });
});
