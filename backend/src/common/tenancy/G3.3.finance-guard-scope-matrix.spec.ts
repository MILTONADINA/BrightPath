/**
 * PREFLIGHT G3.3 (docs/release/V1_PREFLIGHT_EVIDENCE.md row G3.3 / 78): the
 * scope matrix for the finance-guard operations, which
 * G3.3.catalogue-scope-census.spec.ts pins as decided by
 * FinanceCollectionCapabilityGuard or FinanceAdjustmentsAdmissionGuard.
 *
 * Enumerated, never hand-listed: every release catalogue entry whose one
 * compiled handler in the full AppModule graph carries one of the two finance
 * guards; its declared need is read from the guard's own metadata
 * (FINANCE_COLLECTION_CAPABILITY_KEY / FINANCE_ADJUSTMENTS_OPERATION_KEY) and
 * resolved through the guards' own capability maps (FINANCE_COLLECTION_LIST_A,
 * FINANCE_COLLECTION_APPROVAL_LIST_A, FINANCE_ADJUSTMENTS_LIST_A) to the school
 * roles that hold it. The set size is derived, then pinned.
 *
 * Per operation, the REAL guard over a grant store double that applies the
 * real Prisma where (service_role bypasses RLS, so the where is the isolation)
 * in a release-restricted runtime (NODE_ENV=production):
 *  - positive: a live grant at school A1 admits, and the request's scope is
 *    exactly A1;
 *  - sibling: naming school A2 by query, body or `x-school-id` never puts A2
 *    in the scope (both guards derive scope from grants and do not read a
 *    named school; they do not refuse such a request, see the record);
 *  - a same-principal grant in tenant B is refused;
 *  - an impersonated subject is refused;
 *  - on the SAME guard and store, a revocation committed after an admitted
 *    request refuses the next request.
 * An operation whose capability no school role holds has no positive case: a
 * grant of every school role is refused. FinanceAdjustmentsAdmissionGuard is
 * run twice: as compiled (its admission term refuses every operation with
 * 404 RELEASE.OPERATION.DISABLED before any grant read: PENDING register
 * cells and live legacy writers), and with ONLY that admission predicate held
 * open, so its grant-scope logic is proven for the day the term passes.
 */
import { HttpException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { principal } from '../../finance/ledger-settled-invoice.SEC-045-046.spec-helper';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import {
  FIRST_SCHOOL_ROLES,
  rolesHolding,
} from '../../auth/role-grants/first-school-role.catalogue';
import {
  FINANCE_ADJUSTMENTS_LIST_A,
  FINANCE_COLLECTION_APPROVAL_LIST_A,
  FINANCE_COLLECTION_LIST_A,
} from '../../auth/role-grants/role-grant-module-adapters';
import type { FinanceCollectionCapabilityId } from '../capabilities/finance-collection.capabilities';
import {
  FINANCE_COLLECTION_CAPABILITY_KEY,
  FinanceCollectionCapabilityGuard,
  type FinanceCollectionCapabilityAnyOf,
  type FinanceCollectionCapabilityNeed,
} from '../../finance-collection/finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from '../../finance-collection/finance-collection-capability.service';
import {
  FINANCE_ADJUSTMENTS_OPERATION_KEY,
  FinanceAdjustmentsAdmissionGuard,
} from '../../finance-adjustments/finance-adjustments-admission.guard';
import * as financeAdjustmentsCatalogue from '../../finance-adjustments/finance-adjustments.catalogue';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  RELEASE_AUTHORITY_ADMISSION,
  type ReleaseAuthorityAdmission,
} from '../../release-authority/release-authority-gate.helper';
import {
  ADMIN_A,
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  routeGuards,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';

/** Derived on this tree, then pinned: a change must be reviewed here. */
const FINANCE_GUARD_OPERATIONS = 56;
const COLLECTION_OPERATIONS = 27;
/** Collection operations whose declared capability a school role holds. */
const COLLECTION_HELD = 18;
const ADJUSTMENTS_OPERATIONS = 29;
/** Adjustments operations with a list A capability a school role holds. */
const ADJUSTMENTS_HELD = 7;

type GuardKind = 'COLLECTION' | 'ADJUSTMENTS';

interface Row {
  readonly route: CompiledRoute;
  readonly guard: GuardKind;
  /** The declared need, as the guard metadata states it. */
  readonly declared: string;
  /** A school role holding the need, or undefined (held by no school role). */
  readonly holder: string | undefined;
}

const reflector = new Reflector();
const SCHOOL_ROLES = FIRST_SCHOOL_ROLES.filter(
  (r) => r !== 'platform_operator',
);
const DISABLED = `404 ${ErrorCode.RELEASE_OPERATION_DISABLED}`;
const ADJ_DENIED = `403 ${ErrorCode.FINANCE_CAPABILITY_DENIED}`;

let rows: Row[] = [];

/** The grant-store capabilities that admit a finance-collection declaration. */
function collectionCapabilities(
  declared:
    | FinanceCollectionCapabilityId
    | FinanceCollectionCapabilityNeed
    | FinanceCollectionCapabilityAnyOf
    | undefined,
): string[] {
  if (declared === undefined) return [];
  if (typeof declared === 'string')
    return [FINANCE_COLLECTION_LIST_A[declared]].filter(
      (c): c is NonNullable<typeof c> => c !== undefined,
    );
  if ('anyOf' in declared)
    return declared.anyOf.flatMap((id) => collectionCapabilities(id));
  const mapped =
    declared.duty === 'APPROVE'
      ? FINANCE_COLLECTION_APPROVAL_LIST_A[declared.capability]
      : FINANCE_COLLECTION_LIST_A[declared.capability];
  return mapped === undefined ? [] : [mapped];
}

function holderOf(capabilities: readonly string[]): string | undefined {
  return capabilities
    .flatMap((c) => rolesHolding(c))
    .find((r) => r !== 'platform_operator');
}

function rowOf(route: CompiledRoute): Row | null {
  const guards = routeGuards(route);
  if (guards.includes(FinanceCollectionCapabilityGuard)) {
    const declared = reflector.getAllAndOverride<
      Parameters<typeof collectionCapabilities>[0]
    >(FINANCE_COLLECTION_CAPABILITY_KEY, [route.handler, route.controller]);
    return {
      route,
      guard: 'COLLECTION',
      declared: JSON.stringify(declared),
      holder: holderOf(collectionCapabilities(declared)),
    };
  }
  if (guards.includes(FinanceAdjustmentsAdmissionGuard)) {
    const id = reflector.get<string | undefined>(
      FINANCE_ADJUSTMENTS_OPERATION_KEY,
      route.handler,
    );
    return {
      route,
      guard: 'ADJUSTMENTS',
      declared: String(id),
      holder: holderOf(id ? (FINANCE_ADJUSTMENTS_LIST_A[id] ?? []) : []),
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Grant store double that APPLIES the where the backend sends.
// ---------------------------------------------------------------------------
type Rec = Record<string, unknown>;

function matchValue(actual: unknown, want: unknown): boolean {
  if (want === null) return actual === null || actual === undefined;
  if (want instanceof Date) return actual instanceof Date && +actual === +want;
  if (want && typeof want === 'object') {
    return Object.entries(want as Rec).every(([op, v]) => {
      if (op === 'in') return (v as unknown[]).includes(actual);
      if (op === 'gt') return (actual as Date) > (v as Date);
      if (op === 'lte') return (actual as Date) <= (v as Date);
      throw new Error(`unmodelled operator ${op}`);
    });
  }
  return actual === want;
}

function matches(row: Rec, where: Rec = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'OR') return (want as Rec[]).some((w) => matches(row, w));
    return matchValue(row[key], want);
  });
}

interface Store {
  prisma: PrismaService;
  grants: Rec[];
  revocations: Rec[];
  reads: { count: number };
}

function store(): Store {
  const grants: Rec[] = [];
  const revocations: Rec[] = [];
  const reads = { count: 0 };
  const table = (data: Rec[]) => ({
    findMany: (a?: { where?: Rec; take?: number }) => {
      reads.count += 1;
      return Promise.resolve(
        data.filter((r) => matches(r, a?.where)).slice(0, a?.take),
      );
    },
  });
  const prisma = {
    // The SEC-038 settlement fence stamps an authority-generation snapshot at admission.
    authority_generations: { findMany: () => Promise.resolve([]) },
    access_grants: table(grants),
    access_grant_revocations: table(revocations),
    organizations: table(
      [LEAF_A1, LEAF_A2].map((id) => ({
        id,
        tenant_id: TENANT_A,
        type: 'school',
        is_active: true,
        archived_at: null,
      })),
    ),
  } as object as PrismaService;
  return { prisma, grants, revocations, reads };
}

let grantSeq = 0;
function grant(s: Store, tenant: string, school: string, role: string): string {
  grantSeq += 1;
  const id = `grant-${grantSeq}`;
  s.grants.push({
    id,
    tenant_id: tenant,
    scope_kind: 'SCHOOL',
    organization_id: school,
    principal_id: PRINCIPAL_A1,
    role,
    status: 'ACTIVE',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
  });
  return id;
}

type Req = Rec & {
  organizationScope?: { organizationIds: string[] };
  financeAdjustmentsPrincipal?: { organizationId: string };
};

/** The request after authentication, carrying the ADR-007 ingress decision for exactly this binding. */
function request(row: Row, extra: Rec = {}): Req {
  const binding = row.route.binding;
  const admission: ReleaseAuthorityAdmission = {
    target_key: 'census-target',
    manifest_digest: null,
    generation: 1n,
    operation_id: `backend:${binding}`,
    stream_bound: null,
  };
  const req: Req = {
    method: binding.slice(0, binding.indexOf(' ')),
    user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
    headers: {},
    params: {},
    query: {},
    body: {},
    [RELEASE_AUTHORITY_ADMISSION]: admission,
    ...extra,
  };
  const session = principal();
  const snapshot = {
    ...session,
    subjectId: PRINCIPAL_A1,
    tenantId: TENANT_A,
    principalTenantId: TENANT_A,
    leafSchoolId: LEAF_A1,
    profile: {
      ...session.profile,
      tenantId: TENANT_A,
      organizationId: LEAF_A1,
    },
    roleRows: [],
  };
  attachSnapshot(req, snapshot);
  return req;
}

function guardFor(row: Row, s: Store) {
  return row.guard === 'COLLECTION'
    ? new FinanceCollectionCapabilityGuard(
        reflector,
        new FinanceCollectionCapabilityService(s.prisma),
      )
    : new FinanceAdjustmentsAdmissionGuard(reflector, s.prisma);
}

/** 'ADMIT:<scope>' or the refusal as '<status>[ <code>]'. */
async function decide(
  guard: { canActivate: (c: ReturnType<typeof routeContext>) => unknown },
  row: Row,
  req: Req,
): Promise<string> {
  try {
    await guard.canActivate(routeContext(row.route, req));
  } catch (error) {
    if (error instanceof DomainException)
      return `${error.getStatus()} ${error.code}`;
    if (error instanceof HttpException) return `${error.getStatus()}`;
    throw error;
  }
  const scope =
    row.guard === 'COLLECTION'
      ? (req.organizationScope?.organizationIds ?? [])
      : [req.financeAdjustmentsPrincipal?.organizationId];
  return `ADMIT:${scope.join(',')}`;
}

/** What the guard answers when this row is refused by its capability term. */
const refusal = (row: Row) => (row.guard === 'COLLECTION' ? '403' : ADJ_DENIED);

/** The sibling school named in each place a client can name it. */
const SIBLING_NAMED: Rec[] = [
  { query: { organization_id: LEAF_A2, school_id: LEAF_A2 } },
  { body: { organization_id: LEAF_A2, school_id: LEAF_A2 } },
  { headers: { 'x-school-id': LEAF_A2 } },
];

/** One row's whole matrix through the real guard; returns the answers. */
async function matrix(row: Row): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const role = row.holder ?? SCHOOL_ROLES[0];
  const positive = store();
  grant(positive, TENANT_A, LEAF_A1, role);
  out.positive = await decide(guardFor(row, positive), row, request(row));
  for (const [i, named] of SIBLING_NAMED.entries())
    out[`sibling${i}`] = await decide(
      guardFor(row, positive),
      row,
      request(row, named),
    );
  const foreign = store();
  grant(foreign, TENANT_B, LEAF_A1, role);
  out.foreignTenant = await decide(guardFor(row, foreign), row, request(row));
  out.impersonated = await decide(
    guardFor(row, positive),
    row,
    request(row, {
      user: {
        sub: PRINCIPAL_A1,
        tenant_id: TENANT_A,
        actorSub: ADMIN_A,
        impersonationSessionId: 'imp-1',
      },
    }),
  );
  const live = store();
  const id = grant(live, TENANT_A, LEAF_A1, role);
  const guard = guardFor(row, live);
  out.beforeRevocation = await decide(guard, row, request(row));
  live.revocations.push({ tenant_id: TENANT_A, grant_id: id });
  out.afterRevocation = await decide(guard, row, request(row));
  return out;
}

/** The expected matrix for a row whose capability term can admit. */
function admittingMatrix(row: Row): Record<string, string> {
  const admit = `ADMIT:${LEAF_A1}`;
  return {
    positive: admit,
    sibling0: admit,
    sibling1: admit,
    sibling2: admit,
    foreignTenant: refusal(row),
    impersonated: row.guard === 'COLLECTION' ? '403' : ADJ_DENIED,
    beforeRevocation: admit,
    afterRevocation: refusal(row),
  };
}

const ENV_KEYS = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;
const saved: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};

beforeAll(() => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const compiled = compiledRoutesOf(loadAppModule({ fullSurface: true }));
  rows = RELEASE_CATALOGUE_ENTRIES.flatMap((e) => {
    const hits = compiled.filter((r) => r.binding === e.binding);
    const found = hits.map(rowOf).filter((r): r is Row => r !== null);
    if (found.length > 0 && hits.length !== 1)
      throw new Error(`${e.binding}: ${hits.length} compiled handlers`);
    return found;
  });
}, 300_000);

afterAll(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

beforeEach(() => {
  process.env.NODE_ENV = 'production';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
});

const of = (guard: GuardKind, held: boolean) =>
  rows.filter((r) => r.guard === guard && (r.holder !== undefined) === held);

describe('PREFLIGHT G3.3 finance-guard scope matrix: the enumerated set', () => {
  it('G3.3 the finance-guard operations are enumerated from the catalogue and guard metadata, exactly 56', () => {
    expect(rows).toHaveLength(FINANCE_GUARD_OPERATIONS);
    expect(rows.filter((r) => r.guard === 'COLLECTION')).toHaveLength(
      COLLECTION_OPERATIONS,
    );
    expect(rows.filter((r) => r.guard === 'ADJUSTMENTS')).toHaveLength(
      ADJUSTMENTS_OPERATIONS,
    );
    expect(of('COLLECTION', true)).toHaveLength(COLLECTION_HELD);
    expect(of('ADJUSTMENTS', true)).toHaveLength(ADJUSTMENTS_HELD);
    expect(new Set(rows.map((r) => r.route.binding)).size).toBe(
      FINANCE_GUARD_OPERATIONS,
    );
    // Every one declares its need; none is unbound.
    expect(
      rows
        .filter((r) => r.declared === 'undefined')
        .map((r) => r.route.binding),
    ).toEqual([]);
  });
});

describe('PREFLIGHT G3.3 finance-guard scope matrix through the real guards (release-restricted runtime)', () => {
  it('G3.3 FinanceCollectionCapabilityGuard, held capability: positive at A1 only; sibling never in scope; foreign tenant, impersonation and revocation refused', async () => {
    const held = of('COLLECTION', true);
    expect(held).toHaveLength(COLLECTION_HELD);
    for (const row of held)
      expect([row.route.binding, await matrix(row)]).toEqual([
        row.route.binding,
        admittingMatrix(row),
      ]);
  });

  it('G3.3 FinanceCollectionCapabilityGuard, capability held by no school role: every school role at A1 is refused 403', async () => {
    const unheld = of('COLLECTION', false);
    expect(unheld).toHaveLength(COLLECTION_OPERATIONS - COLLECTION_HELD);
    for (const row of unheld) {
      const s = store();
      for (const role of SCHOOL_ROLES) grant(s, TENANT_A, LEAF_A1, role);
      expect([
        row.route.binding,
        await decide(guardFor(row, s), row, request(row)),
      ]).toEqual([row.route.binding, '403']);
    }
  });

  it('G3.3 FinanceAdjustmentsAdmissionGuard as compiled: every operation, every case, answers 404 RELEASE.OPERATION.DISABLED before any grant read', async () => {
    const adjustments = rows.filter((r) => r.guard === 'ADJUSTMENTS');
    expect(adjustments).toHaveLength(ADJUSTMENTS_OPERATIONS);
    for (const row of adjustments) {
      const answers = await matrix(row);
      expect([row.route.binding, new Set(Object.values(answers))]).toEqual([
        row.route.binding,
        new Set([DISABLED]),
      ]);
      const s = store();
      for (const role of SCHOOL_ROLES) grant(s, TENANT_A, LEAF_A1, role);
      expect(await decide(guardFor(row, s), row, request(row))).toBe(DISABLED);
      expect([row.route.binding, s.reads.count]).toEqual([
        row.route.binding,
        0,
      ]);
    }
  });
});

describe('PREFLIGHT G3.3 FinanceAdjustmentsAdmissionGuard with ONLY its admission predicate held open', () => {
  let open: jest.SpyInstance;
  beforeEach(() => {
    open = jest
      .spyOn(
        financeAdjustmentsCatalogue,
        'isFinanceAdjustmentsOperationAdmitted',
      )
      .mockReturnValue(true);
  });
  afterEach(() => open.mockRestore());

  it('G3.3 held list A capability: positive at A1 only; sibling never in scope; foreign tenant, impersonation and revocation refused', async () => {
    const held = of('ADJUSTMENTS', true);
    expect(held).toHaveLength(ADJUSTMENTS_HELD);
    for (const row of held)
      expect([row.route.binding, await matrix(row)]).toEqual([
        row.route.binding,
        admittingMatrix(row),
      ]);
    expect(open).toHaveBeenCalled();
  });

  it('G3.3 held list A capability: a grant at both A1 and A2 is ambiguous and refused (no school is guessed)', async () => {
    const held = of('ADJUSTMENTS', true);
    expect(held).toHaveLength(ADJUSTMENTS_HELD);
    for (const row of held) {
      const s = store();
      grant(s, TENANT_A, LEAF_A1, row.holder ?? '');
      grant(s, TENANT_A, LEAF_A2, row.holder ?? '');
      expect([
        row.route.binding,
        await decide(guardFor(row, s), row, request(row)),
      ]).toEqual([row.route.binding, ADJ_DENIED]);
    }
  });

  it('G3.3 no list A capability: every school role at A1 is refused', async () => {
    const unheld = of('ADJUSTMENTS', false);
    expect(unheld).toHaveLength(ADJUSTMENTS_OPERATIONS - ADJUSTMENTS_HELD);
    for (const row of unheld) {
      const s = store();
      for (const role of SCHOOL_ROLES) grant(s, TENANT_A, LEAF_A1, role);
      expect([
        row.route.binding,
        await decide(guardFor(row, s), row, request(row)),
      ]).toEqual([row.route.binding, ADJ_DENIED]);
    }
  });
});
