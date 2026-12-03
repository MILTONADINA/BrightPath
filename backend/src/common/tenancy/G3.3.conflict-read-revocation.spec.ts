/**
 * PREFLIGHT G3.3 first half, entry 14 (sync.reconciliation.conflict_read,
 * TENANT_SCHOOL_RESOURCE; docs/evidence/preflight-g3-3-revocation-a-20261202.md).
 *
 * Route guard chain (sync-conflict-read.controller.ts): SupabaseGuard,
 * RolesGuard, OfflineRecoveryAdmissionGuard. Only the last is run here, as the
 * real class, over a PrismaService useValue double that APPLIES the where the
 * backend sends (service_role bypasses RLS, so the where is the isolation):
 *  (1) positive: an actor whose live user_roles row is at school A1 is admitted;
 *  (2) sibling: naming A2 by query, body or header does not change the answer
 *      (the guard never reads a request school; it admits the actor's own);
 *  (3) foreign tenant: the same principal in tenant B, with no row there, is refused;
 *  (4) revocation: the live role row removed between two requests is refused on
 *      the next request (the role rows are read per request, nothing is cached).
 * Not claimed here: the row-level school refusal inside
 * SyncConflictReadService.read, impersonation (not a guard concern at this
 * layer), SupabaseGuard and RolesGuard.
 */
import { Injectable, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { OfflineRecoveryAdmissionGuard } from '../../offline/offline-recovery.helper';
import { admitOfflineRecoverySupportClaims } from '../../offline/offline-recovery-claims.helper';
import type {
  OfflineRecoveryEvidenceCohort,
  OfflineRecoveryPolicyInput,
} from '../graph-offline-recovery-policy-helper';
import {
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
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';

const BINDING = 'GET /api/v1/sync/conflicts/:table/:id';
const NOW = new Date('2026-11-10T08:00:00.000Z');
const FROM = new Date('2026-11-01T00:00:00.000Z');
const PROFILE = 'FIXTURE_KE_PRIMARY_DAY_V1';
const KENYA: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic fixture school',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic; not a production cohort',
};

/** The one support claim that admits sync.conflict_read for the Kenyan fixture. */
const admission = admitOfflineRecoverySupportClaims(
  {
    version: 1,
    profileId: PROFILE,
    activating: true,
    profileGeneration: 3,
    tuples: [],
    cohorts: [KENYA],
  },
  [
    {
      profileId: PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: ['sync.conflict_read'],
      evidenceCohortId: KENYA.cohortId,
    },
  ],
  FROM,
  NOW,
);

/** The real guard, with only its protected policy seam set to the admitted input. */
@Injectable()
class ConflictReadAdmissionHarness extends OfflineRecoveryAdmissionGuard {
  protected policyInput(): OfflineRecoveryPolicyInput {
    return admission.input;
  }
}

type Rec = Record<string, unknown>;

function matches(row: Rec, where: Rec = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want && typeof want === 'object' && 'in' in want)
      return Array.isArray(want.in) && want.in.includes(row[key]);
    return row[key] === want;
  });
}

interface Store {
  prisma: Rec;
  roles: Rec[];
  reads: { roles: number };
}

/** Tenants A and B both exist in Kenya; schools exist only in tenant A. */
function store(): Store {
  const roles: Rec[] = [];
  const reads = { roles: 0 };
  const tenants: Rec[] = [TENANT_A, TENANT_B].map((id) => ({
    id,
    country_code: 'KE',
  }));
  const schools: Rec[] = [LEAF_A1, LEAF_A2].map((organization_id) => ({
    tenant_id: TENANT_A,
    organization_id,
    type: 'primary_day',
  }));
  const prisma: Rec = {
    tenants: {
      findUnique: (a: { where: Rec }) =>
        Promise.resolve(tenants.find((t) => matches(t, a.where)) ?? null),
    },
    schools: {
      findMany: (a: { where: Rec; take?: number }) =>
        Promise.resolve(
          schools.filter((s) => matches(s, a.where)).slice(0, a.take),
        ),
    },
    user_roles: {
      findMany: (a: { where: Rec }) => {
        reads.roles += 1;
        return Promise.resolve(roles.filter((r) => matches(r, a.where)));
      },
    },
  };
  return { prisma, roles, reads };
}

function roleAt(s: Store, tenant: string, school: string): void {
  s.roles.push({
    user_id: PRINCIPAL_A1,
    tenant_id: tenant,
    role: 'teacher',
    organization_id: school,
  });
}

async function guardFor(s: Store): Promise<ConflictReadAdmissionHarness> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      Reflector,
      ConflictReadAdmissionHarness,
      { provide: PrismaService, useValue: s.prisma },
    ],
  }).compile();
  return moduleRef.get(ConflictReadAdmissionHarness);
}

type Req = Record<string, unknown>;

function request(extra: Req = {}, tenant: string = TENANT_A): Req {
  return {
    user: { sub: PRINCIPAL_A1, tenant_id: tenant },
    headers: {},
    params: { table: 'grades', id: 'row-1' },
    query: {},
    body: {},
    ...extra,
  };
}

const SIBLING_NAMED: Req[] = [
  { query: { organization_id: LEAF_A2, school_id: LEAF_A2 } },
  { body: { organization_id: LEAF_A2, school_id: LEAF_A2 } },
  { headers: { 'x-school-id': LEAF_A2 } },
];

/** 'ADMIT' or the refusal as '<status> <code>'. */
async function decide(
  guard: ConflictReadAdmissionHarness,
  route: CompiledRoute,
  req: Req,
): Promise<string> {
  try {
    await guard.canActivate(routeContext(route, req));
    return 'ADMIT';
  } catch (error) {
    if (error instanceof DomainException)
      return `${error.getStatus()} ${error.code}`;
    throw error;
  }
}

const DISABLED = `404 ${ErrorCode.RELEASE_OPERATION_DISABLED}`;
let route: CompiledRoute;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const hits = compiledRoutesOf(loadAppModule({ fullSurface: true })).filter(
    (r) => r.binding === BINDING,
  );
  if (hits.length !== 1) throw new Error(`${BINDING}: ${hits.length} handlers`);
  route = hits[0];
}, 300_000);

describe('PREFLIGHT G3.3 first half, entry 14: sync.reconciliation.conflict_read through OfflineRecoveryAdmissionGuard', () => {
  it('G3.3 sync.reconciliation.conflict_read admission: the claim admits the operation and the positive case is admitted at A1', async () => {
    expect(admission.verdicts).toEqual([
      { accepted: true, operations: ['sync.conflict_read'] },
    ]);
    const s = store();
    roleAt(s, TENANT_A, LEAF_A1);
    expect(await decide(await guardFor(s), route, request())).toBe('ADMIT');
  });

  it('G3.3 sync.reconciliation.conflict_read sibling: a named school A2 never changes the admitted answer', async () => {
    const s = store();
    roleAt(s, TENANT_A, LEAF_A1);
    const guard = await guardFor(s);
    for (const named of SIBLING_NAMED)
      expect(await decide(guard, route, request(named))).toBe('ADMIT');
  });

  it('G3.3 sync.reconciliation.conflict_read foreign tenant: the same principal in tenant B, with no row there, is refused', async () => {
    const s = store();
    roleAt(s, TENANT_A, LEAF_A1);
    expect(await decide(await guardFor(s), route, request({}, TENANT_B))).toBe(
      DISABLED,
    );
  });

  it('G3.3 sync.reconciliation.conflict_read revocation: the next request after a committed role removal is refused, and the role rows are read again', async () => {
    const s = store();
    roleAt(s, TENANT_A, LEAF_A1);
    const guard = await guardFor(s);
    expect(await decide(guard, route, request())).toBe('ADMIT');
    const before = s.reads.roles;
    s.roles.splice(0, s.roles.length);
    expect(await decide(guard, route, request())).toBe(DISABLED);
    expect(s.reads.roles).toBeGreaterThan(before);
  });
});
