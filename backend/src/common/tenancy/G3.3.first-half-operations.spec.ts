/**
 * PREFLIGHT G3.3 first half (docs/architecture/PREFLIGHT_CHECKLIST.md row G3.3;
 * docs/evidence/preflight-g3-3-revocation-a-20261202.md): one test title per
 * operation id of the FIRST HALF of RELEASE_CATALOGUE_ENTRIES (indices
 * 0 .. ceil(N/2)-1, measured from the combined catalogue). The second half is
 * covered by a sibling worker.
 *
 * Operations decided by finance or dispatch guards run through the REAL
 * guard over the grant-store double that applies the Prisma where the backend
 * sends (service_role bypasses RLS, so the where is the isolation):
 *  (1) positive: a live grant at A1 admits with scope exactly [A1], if a school
 *      role holds the declared capability;
 *  (2) sibling: naming A2 by query, body or header never puts A2 in scope;
 *  (3) foreign tenant: a same-principal grant in tenant B is refused;
 *  (4) revocation: a committed revocation refuses the NEXT request on the same
 *      guard and store (the grant is read per request, nothing is cached).
 * Impersonation is also refused. The adjustments guard is run as compiled (its
 * admission term answers 404 RELEASE.OPERATION.DISABLED before any grant read)
 * and again with ONLY its admission predicate held open.
 *
 * Operations decided by no capability guard (entries 0 .. 14: anonymous probes,
 * BFF session, provider callback, role-label control plane, offline recovery)
 * remain NOT_PROVEN here; each test pins the guard list that makes that so.
 * Amendment 4's nine new controls/prerequisites are proved separately through
 * the real BFF intake, SupabaseGuard and deciding live platform authority.
 */
import { HttpException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  controlAuthorityMatrix,
  controlGuardKind as existingControlGuardKind,
  type ControlGuardKind,
} from '../testing/control-authority-matrix.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { SCHEDULED_CONTROL_PLANE_JOBS } from '../../release-authority/scheduled-control-plane.catalogue';
import { createSchedulerAuthorityMatrix } from '../testing/scheduler-authority-matrix.spec-helper';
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
import { PrismaService } from '../../prisma/prisma.service';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { FinanceRefundsController } from '../../finance/finance-refunds.controller';
import { RefundsService } from '../../finance/refunds.service';
import {
  LEGACY_REFUND_CAPABILITY,
  LegacyRefundDelegationService,
} from '../../finance/legacy-refund-delegation.service';
import { FinanceRefundsLedgerService } from '../../finance-adjustments/finance-refunds-ledger.service';
import { CommDispatchCapabilityGuard } from '../../communication/outbox/comm-dispatch-capability.guard';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
  type CommCapabilityRequest,
} from '../../communication/outbox/comm-capability-grants';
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

const reflector = new Reflector();
/**
 * SEC-127: these self-service bindings use the same live session deciding guards.
 * J063 FR-027: so does the own communication capability read (no capability guard;
 * its tenant and school predicates are proven in the service spec).
 */
function controlGuardKind(id: string): ControlGuardKind | undefined {
  if (
    [
      'auth.bff.web_session_mfa_factors',
      'auth.bff.web_session_mfa_enroll',
      'auth.bff.web_session_mfa_replace',
      'communication.capability.self.read',
    ].includes(id)
  )
    return 'SESSION';
  return existingControlGuardKind(id);
}
const N = RELEASE_CATALOGUE_ENTRIES.length;
const FIRST_HALF = RELEASE_CATALOGUE_ENTRIES.slice(0, Math.ceil(N / 2));
const FIRST_HALF_IDS = FIRST_HALF.map((e) => e.catalogue_operation_id);

/** Entries 0 .. 14: decided by no capability guard; the guard list is pinned. */
const NOT_PROVEN: Readonly<
  Record<string, { guards: string[]; reason: string }>
> = {
  'meta.health.liveness': {
    guards: [],
    reason: 'anonymous liveness probe; no principal or capability',
  },
  'meta.health.readiness': {
    guards: [],
    reason: 'anonymous readiness probe; no principal or capability',
  },
  'meta.version_policy.check': {
    guards: [],
    reason: 'public app version policy; no principal or capability',
  },
  'public.lead.contact_submit': {
    guards: [],
    reason: 'public lead intake; no principal or capability',
  },
  'auth.bff.web_session_login': {
    guards: ['AbuseBudgetGuard', 'PasswordLoginBudgetGuard'],
    reason: 'credential login creates the session; no grant to scope yet',
  },
  'auth.bff.web_session_status': {
    guards: ['SupabaseGuard'],
    reason:
      'session status is tenant-scoped by authentication, not by a capability guard',
  },
  'auth.bff.web_session_refresh': {
    guards: [],
    reason:
      'session refresh is authenticated by the BFF cookie, not a capability guard',
  },
  'auth.bff.web_session_logout': {
    guards: [],
    reason:
      'session logout is authenticated by the BFF cookie, not a capability guard',
  },
  'auth.oauth.provider_callback': {
    guards: ['CeremonyReleaseGuard'],
    reason:
      'provider callback carries no user session; signature and correlation decide it',
  },
  'release.control.admit_manifest': {
    guards: ['SupabaseGuard', 'RolesGuard'],
    reason:
      'control plane decided by a role label (RolesGuard), outside G3.3 school capability scope',
  },
  'release.control.activate_manifest': {
    guards: ['SupabaseGuard', 'RolesGuard'],
    reason:
      'control plane decided by a role label (RolesGuard), outside G3.3 school capability scope',
  },
  'release.control.rollback_manifest': {
    guards: ['SupabaseGuard', 'RolesGuard'],
    reason:
      'control plane decided by a role label (RolesGuard), outside G3.3 school capability scope',
  },
  'release.control.emergency_disable': {
    guards: ['SupabaseGuard', 'RolesGuard'],
    reason:
      'control plane decided by a role label (RolesGuard), outside G3.3 school capability scope',
  },
  'release.control.list_receipts': {
    guards: ['SupabaseGuard', 'RolesGuard'],
    reason:
      'control plane decided by a role label (RolesGuard), outside G3.3 school capability scope',
  },
  'sync.reconciliation.conflict_read': {
    guards: ['SupabaseGuard', 'RolesGuard', 'OfflineRecoveryAdmissionGuard'],
    reason:
      'decided by OfflineRecoveryAdmissionGuard (exercised in G3.3.conflict-read-revocation.spec.ts); the row-level school refusal in SyncConflictReadService.read, SupabaseGuard and RolesGuard are not exercised',
  },
};

type GuardKind =
  | 'COLLECTION'
  | 'ADJUSTMENTS'
  | 'DISPATCH'
  | 'SCHEDULER'
  | 'LEGACY_REFUND'
  | ControlGuardKind;

interface Row {
  readonly id: string;
  readonly route: CompiledRoute;
  readonly guard: GuardKind;
  /** A school role holding the declared need, or undefined (none does). */
  readonly holder: string | undefined;
}

const SCHOOL_ROLES = FIRST_SCHOOL_ROLES.filter(
  (r) => r !== 'platform_operator',
);
const DISABLED = `404 ${ErrorCode.RELEASE_OPERATION_DISABLED}`;
const ADJ_DENIED = `403 ${ErrorCode.FINANCE_CAPABILITY_DENIED}`;
const DISPATCH_DENIED = `403 ${ErrorCode.OPERATION_NOT_PERMITTED}`;
const MESSAGE_REF = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const AUDIENCE_REF = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef';
const CONVERSATION_REF = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeef0';
const SIBLING_NAMED: Record<string, unknown>[] = [
  { query: { organization_id: LEAF_A2, school_id: LEAF_A2 } },
  { body: { organization_id: LEAF_A2, school_id: LEAF_A2 } },
  { headers: { 'x-school-id': LEAF_A2 } },
];

const rowsById = new Map<string, Row>();
const compiledById = new Map<string, CompiledRoute>();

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

function rowOf(id: string, route: CompiledRoute): Row | undefined {
  if (SCHEDULED_CONTROL_PLANE_JOBS.some((job) => job.operation === id))
    return { id, route, guard: 'SCHEDULER', holder: undefined };
  const control = controlGuardKind(id);
  if (control) return { id, route, guard: control, holder: undefined };
  const guards = routeGuards(route);
  if (guards.includes(CommDispatchCapabilityGuard)) {
    return { id, route, guard: 'DISPATCH', holder: 'dispatch-test-source' };
  }
  if (guards.includes(FinanceCollectionCapabilityGuard)) {
    const declared = reflector.getAllAndOverride<
      Parameters<typeof collectionCapabilities>[0]
    >(FINANCE_COLLECTION_CAPABILITY_KEY, [route.handler, route.controller]);
    return {
      id,
      route,
      guard: 'COLLECTION',
      holder: holderOf(collectionCapabilities(declared)),
    };
  }
  if (guards.includes(FinanceAdjustmentsAdmissionGuard)) {
    const op = reflector.get<string | undefined>(
      FINANCE_ADJUSTMENTS_OPERATION_KEY,
      route.handler,
    );
    return {
      id,
      route,
      guard: 'ADJUSTMENTS',
      holder: holderOf(op ? (FINANCE_ADJUSTMENTS_LIST_A[op] ?? []) : []),
    };
  }
  if (
    route.controller === FinanceRefundsController &&
    route.handler === FinanceRefundsController.prototype.createRefund
  ) {
    return {
      id,
      route,
      guard: 'LEGACY_REFUND',
      holder: holderOf(collectionCapabilities('finance.refund.request')),
    };
  }
  return undefined;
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
  /** The PrismaService double; Nest DI injects it through useValue. */
  prisma: Rec;
  grants: Rec[];
  revocations: Rec[];
  reads: { count: number };
  dispatchRequests: CommCapabilityRequest[];
}

function store(): Store {
  const grants: Rec[] = [];
  const revocations: Rec[] = [];
  const reads = { count: 0 };
  const dispatchRequests: CommCapabilityRequest[] = [];
  const table = (data: Rec[]) => ({
    findFirst: (a: { where: Rec }) =>
      Promise.resolve(data.find((r) => matches(r, a.where)) ?? null),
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
    comm_dispatch_audiences: table([
      {
        id: AUDIENCE_REF,
        tenant_id: TENANT_A,
        sender_principal_id: PRINCIPAL_A1,
        organization_id: LEAF_A1,
        conversation_id: CONVERSATION_REF,
        purpose: 'guardian_messaging',
        locale: 'en',
      },
    ]),
    conversation_messages: table([
      {
        id: MESSAGE_REF,
        tenant_id: TENANT_A,
        sender_id: PRINCIPAL_A1,
        conversation_id: CONVERSATION_REF,
        is_deleted: false,
        content: 'Meeting tomorrow',
      },
    ]),
    conversation_participants: table([
      {
        id: 'participant',
        tenant_id: TENANT_A,
        conversation_id: CONVERSATION_REF,
        user_id: PRINCIPAL_A1,
        left_at: null,
      },
    ]),
    communication_language_activations: table([
      { id: 'language', tenant_id: TENANT_A, language_code: 'en' },
    ]),
    comm_moderation_restrictions: table([]),
    comm_moderation_steps: table([]),
    organizations: table(
      [LEAF_A1, LEAF_A2].map((id) => ({
        id,
        tenant_id: TENANT_A,
        type: 'school',
        is_active: true,
        archived_at: null,
      })),
    ),
  };
  return { prisma, grants, revocations, reads, dispatchRequests };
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
    // An explicit capability in the test source, NOT authority from a role label.
    capability:
      role === 'dispatch-test-source' ? 'communication.dispatch' : null,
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

/** The request after authentication, carrying the ADR-007 ingress decision. */
function request(row: Row, extra: Rec = {}): Req {
  const binding = row.route.binding;
  const admission: ReleaseAuthorityAdmission = {
    target_key: 'census-target',
    manifest_digest: null,
    generation: 1n,
    operation_id: `backend:${binding}`,
    stream_bound: null,
  };
  return {
    method: binding.slice(0, binding.indexOf(' ')),
    user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
    headers: {},
    params: {},
    query: {},
    body:
      row.guard === 'DISPATCH'
        ? { message_ref: MESSAGE_REF, audience_ref: AUDIENCE_REF }
        : {},
    [RELEASE_AUTHORITY_ADMISSION]: admission,
    ...extra,
  };
}

/**
 * The real guard, built by Nest DI: the store double is the PrismaService
 * useValue, so no constructor is called by hand and no type is cast.
 */
async function guardFor(row: Row, s: Store, defaultDispatchGrants = false) {
  if (row.guard === 'LEGACY_REFUND') {
    // The delegated route decides authority in its handler, not in a route
    // capability guard. Use the real controller/service and the same live
    // capability provider as FinanceModule; an unmapped capability stays denied.
    const ledgerRequest = jest.fn();
    const moduleRef = await Test.createTestingModule({
      controllers: [FinanceRefundsController],
      providers: [
        LegacyRefundDelegationService,
        FinanceCollectionCapabilityService,
        { provide: PrismaService, useValue: s.prisma },
        { provide: RefundsService, useValue: {} },
        {
          provide: FinanceRefundsLedgerService,
          useValue: { request: ledgerRequest },
        },
        {
          provide: LEGACY_REFUND_CAPABILITY,
          useExisting: FinanceCollectionCapabilityService,
        },
      ],
    }).compile();
    return {
      canActivate: async (context: ReturnType<typeof routeContext>) => {
        try {
          await moduleRef.get(FinanceRefundsController).createRefund(
            context.switchToHttp().getRequest<RoleScopedRequest>(),
            {
              payment_id: MESSAGE_REF,
              amount: '1.00',
              reason: 'Census refund authority probe',
              custody_evidence_ref: 'cash-voucher-1',
            },
            `refund:${MESSAGE_REF}:idem-0001`,
          );
          return true;
        } finally {
          expect(ledgerRequest).not.toHaveBeenCalled();
          await moduleRef.close();
        }
      },
    };
  }
  const moduleRef = await Test.createTestingModule({
    providers: [
      Reflector,
      FinanceCollectionCapabilityService,
      FinanceCollectionCapabilityGuard,
      FinanceAdjustmentsAdmissionGuard,
      CommDispatchCapabilityGuard,
      {
        provide: COMM_CAPABILITY_GRANTS,
        // OWNER-GRANT-001 still denies all in production. Inject only a scoped,
        // revocable test source here to exercise the real guard's positive path.
        useValue: defaultDispatchGrants
          ? new DenyAllCommCapabilityGrants()
          : {
              isGranted: (r: CommCapabilityRequest) => {
                s.dispatchRequests.push(r);
                return Promise.resolve(
                  r.capability === 'communication.dispatch' &&
                    r.resourceRef === AUDIENCE_REF &&
                    r.purpose === 'guardian_messaging' &&
                    r.channel === 'sms' &&
                    s.grants.some(
                      (g) =>
                        g.capability === r.capability &&
                        g.principal_id === r.actorId &&
                        g.tenant_id === r.tenantId &&
                        g.organization_id === r.organizationId &&
                        g.status === 'ACTIVE' &&
                        !s.revocations.some(
                          (revoked) =>
                            revoked.tenant_id === r.tenantId &&
                            revoked.grant_id === g.id,
                        ),
                    ),
                );
              },
            },
      },
      { provide: PrismaService, useValue: s.prisma },
    ],
  }).compile();
  if (row.guard === 'DISPATCH')
    return moduleRef.get(CommDispatchCapabilityGuard);
  return row.guard === 'COLLECTION'
    ? moduleRef.get(FinanceCollectionCapabilityGuard)
    : moduleRef.get(FinanceAdjustmentsAdmissionGuard);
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
  if (row.guard === 'DISPATCH') return 'ADMIT';
  const scope =
    row.guard === 'COLLECTION'
      ? (req.organizationScope?.organizationIds ?? [])
      : [req.financeAdjustmentsPrincipal?.organizationId];
  return `ADMIT:${scope.join(',')}`;
}

const refusal = (row: Row) =>
  row.guard === 'DISPATCH'
    ? DISPATCH_DENIED
    : row.guard === 'COLLECTION'
      ? '403'
      : ADJ_DENIED;

/** The four scenarios plus impersonation, through the real guard. */
async function matrix(row: Row): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const role = row.holder ?? SCHOOL_ROLES[0];
  const positive = store();
  grant(positive, TENANT_A, LEAF_A1, role);
  out.positive = await decide(await guardFor(row, positive), row, request(row));
  for (const [i, named] of SIBLING_NAMED.entries()) {
    out[`sibling${i}`] = await decide(
      await guardFor(row, positive),
      row,
      request(
        row,
        row.guard === 'DISPATCH' && 'body' in named
          ? {
              body: {
                message_ref: MESSAGE_REF,
                audience_ref: AUDIENCE_REF,
                ...(named.body as Rec),
              },
            }
          : named,
      ),
    );
  }
  if (row.guard === 'DISPATCH') {
    // Scope is derived from the stored audience even when a sibling is named.
    expect(positive.dispatchRequests).toEqual(
      Array.from({ length: 4 }, () => ({
        actorId: PRINCIPAL_A1,
        tenantId: TENANT_A,
        organizationId: LEAF_A1,
        capability: 'communication.dispatch',
        resourceRef: AUDIENCE_REF,
        purpose: 'guardian_messaging',
        channel: 'sms',
      })),
    );
    expect(await new DenyAllCommCapabilityGrants().isGranted()).toBe(false);
    expect(
      await decide(await guardFor(row, positive, true), row, request(row)),
    ).toBe(DISPATCH_DENIED);
  }
  const foreign = store();
  grant(foreign, TENANT_B, LEAF_A1, role);
  out.foreignTenant = await decide(
    await guardFor(row, foreign),
    row,
    request(row),
  );
  out.impersonated = await decide(
    await guardFor(row, positive),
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
  const guard = await guardFor(row, live);
  out.beforeRevocation = await decide(guard, row, request(row));
  live.revocations.push({ tenant_id: TENANT_A, grant_id: id });
  out.afterRevocation = await decide(guard, row, request(row));
  return out;
}

/** Expected answers: admitted at A1 only when the capability is held. */
function expected(row: Row, admissionOpen: boolean): Record<string, string> {
  if (row.guard === 'ADJUSTMENTS' && !admissionOpen) {
    return Object.fromEntries(
      [
        'positive',
        'sibling0',
        'sibling1',
        'sibling2',
        'foreignTenant',
        'impersonated',
        'beforeRevocation',
        'afterRevocation',
      ].map((k) => [k, DISABLED]),
    );
  }
  if (row.holder === undefined) {
    return Object.fromEntries(
      [
        'positive',
        'sibling0',
        'sibling1',
        'sibling2',
        'foreignTenant',
        'impersonated',
        'beforeRevocation',
        'afterRevocation',
      ].map((k) => [k, refusal(row)]),
    );
  }
  const admit = row.guard === 'DISPATCH' ? 'ADMIT' : `ADMIT:${LEAF_A1}`;
  return {
    positive: admit,
    sibling0: admit,
    sibling1: admit,
    sibling2: admit,
    foreignTenant: refusal(row),
    impersonated: refusal(row),
    beforeRevocation: admit,
    afterRevocation: refusal(row),
  };
}

const ENV_KEYS = ['NODE_ENV', 'VERCEL', 'VERCEL_ENV'] as const;
const saved: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};

let schedulerMatrix: Awaited<ReturnType<typeof createSchedulerAuthorityMatrix>>;
beforeAll(async () => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const compiled = compiledRoutesOf(loadAppModule({ fullSurface: true }));
  for (const e of FIRST_HALF) {
    const hits = compiled.filter((r) => r.binding === e.binding);
    if (hits.length !== 1)
      throw new Error(`${e.catalogue_operation_id}: ${hits.length} handlers`);
    compiledById.set(e.catalogue_operation_id, hits[0]);
    const row = rowOf(e.catalogue_operation_id, hits[0]);
    if (row) rowsById.set(e.catalogue_operation_id, row);
  }
  schedulerMatrix = await createSchedulerAuthorityMatrix();
}, 300_000);

afterAll(async () => {
  if (schedulerMatrix) await schedulerMatrix.stop();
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

const GUARD_IDS = FIRST_HALF_IDS.filter((id) => !(id in NOT_PROVEN));
const NOT_PROVEN_IDS = FIRST_HALF_IDS.filter((id) => id in NOT_PROVEN);

describe('PREFLIGHT G3.3 first half: enumeration', () => {
  it('G3.3 the first half is the first ceil(N/2) entries, each operation id unique', () => {
    expect(FIRST_HALF).toHaveLength(Math.ceil(N / 2));
    expect(new Set(FIRST_HALF_IDS).size).toBe(FIRST_HALF_IDS.length);
    expect(GUARD_IDS.length + NOT_PROVEN_IDS.length).toBe(FIRST_HALF.length);
  });

  it('G3.3 every guard-decided first-half operation resolves to its real guard, and the NOT_PROVEN set is exactly the non-guard set', () => {
    expect(
      GUARD_IDS.map((id) => rowsById.get(id)?.guard ?? 'MISSING'),
    ).not.toContain('MISSING');

    // Amendment 4 adds nine decided controls/prerequisites and shifts the
    // finance boundary; none is added to the NOT_PROVEN exception set.
    // Owner ruling O10 added two catalogue entries (reissue, staff recovery
    // link): the first half is the first floor(N/2), so one more id falls in it
    // and is guard-decided (never added to NOT_PROVEN).
    // asset.alert.list makes N=136; finance.provider.reconcile enters the first half.
    // Amendment 6 adds the ten exact scheduler bindings (all proven, never NOT_PROVEN)
    // and shifts existing finance bindings to the second-half partition.
    // Final-batch integration: with both additions N=146; measured 58 guard-decided ids, every one
    // still checked guard-decided or NOT_PROVEN by the cases in this file.
    // OWNER-INVITE-002 + A5 setup make N=148: one more existing guard-decided
    // binding enters the first half; neither new publication binding is exempted.
    // Combined SEC-090/092 landing makes N=149; floor(N/2) stays 74.
    // Merged cohort, learner, year and SEC-127 bindings: measured N=155,
    // 77 first-half ids = 62 guard-decided + the unchanged 15 NOT_PROVEN;
    // declaration-order boundary is finance.credit.request, no exception added.
    // First-school activation, operator step-up and SEC-128 merges (2026-12-17): one more
    // existing guard-decided id, finance.credit.decide, enters the first half; measured
    // 63 guard-decided + the unchanged 15 NOT_PROVEN; no exception added.
    // Draft #872 rebuild (2026-12-18) lists twelve SchoolCapabilityGuard bindings:
    // measured N=169, 84 first-half ids = 69 guard-decided + the unchanged 15
    // NOT_PROVEN; boundary is finance.reversal.decide, no exception added.
    // Composed measurement with quarantine: N=170; 85 first-half ids,
    // 70 guard-decided and the same 15 NOT_PROVEN, ending at reversal.list.
    // Batch 85 measured by docs/evidence/b85-four-reds/measure.mjs:
    // N=176, 88 first-half ids = 73 decided + the same 15 NOT_PROVEN.
    // Catalogue growth brings the delegated refund handler into this half.
    // J063 FR-027 (N=177) adds one session-decided id ahead of that boundary; the half is
    // now ceil(N/2)=89 so the refund handler stays proven: 74 decided + the same 15 NOT_PROVEN.
    expect(GUARD_IDS.length).toBe(74);
    expect(FIRST_HALF_IDS.at(-1)).toBe('finance.refund.request');
    expect(rowsById.get('finance.refund.request')?.guard).toBe('LEGACY_REFUND');
    expect(GUARD_IDS).toContain('finance.credit.request');
    expect(GUARD_IDS).toContain('finance.credit.decide');
    expect(GUARD_IDS).toContain('finance.waiver.request');
    expect(rowsById.get('communication.capability.self.read')?.guard).toBe(
      'SESSION',
    );
    expect(rowsById.get('communication.dispatch.accept')?.guard).toBe(
      'DISPATCH',
    );
    expect(NOT_PROVEN_IDS.length).toBe(15);
  });
});

describe('PREFLIGHT G3.3 first half: NOT_PROVEN at this layer (no finance or school capability guard decides the operation)', () => {
  it.each(NOT_PROVEN_IDS.map((id) => [id]))(
    'G3.3 %s: NOT_PROVEN at this layer, guard list pinned',
    (id) => {
      const route = compiledById.get(id);
      expect(route).toBeDefined();
      const names = routeGuards(route as CompiledRoute).map((g) =>
        typeof g === 'function' ? g.name : String(g),
      );
      expect(names).toEqual(NOT_PROVEN[id].guards);
      expect(
        names.some(
          (n) =>
            n === 'SchoolCapabilityGuard' ||
            n === 'CommDispatchCapabilityGuard' ||
            n === 'FinanceCollectionCapabilityGuard' ||
            n === 'FinanceAdjustmentsAdmissionGuard',
        ),
      ).toBe(false);
    },
  );
});

describe('PREFLIGHT G3.3 first half: per-operation authority scenarios through the real deciding guard', () => {
  it.each(GUARD_IDS.map((id) => [id]))(
    'G3.3 %s: positive, sibling, foreign tenant, impersonation, revocation through the real deciding guard',
    async (id) => {
      const row = rowsById.get(id);
      expect(row).toBeDefined();
      const r = row as Row;
      if (r.guard === 'SCHEDULER') {
        expect(await schedulerMatrix.run(r.route)).toEqual({
          positive: 'ADMIT',
          sibling: 'ADMIT',
          foreignTenant: '401',
          impersonated: '401',
          beforeRevocation: 'ADMIT',
          afterRevocation: DISABLED,
        });
        return;
      }
      const control = controlGuardKind(id);
      if (control) {
        expect(await controlAuthorityMatrix(r.route, control)).toEqual({
          positive: 'ADMIT',
          sibling: 'ADMIT',
          foreignTenant: control === 'SESSION' ? '401' : '403',
          impersonated: '401',
          beforeRevocation: 'ADMIT',
          afterRevocation: control === 'SESSION' ? '401' : '403',
        });
        return;
      }
      expect([id, await matrix(r)]).toEqual([id, expected(r, false)]);
      if (r.guard === 'ADJUSTMENTS') {
        const s = store();
        for (const role of SCHOOL_ROLES) grant(s, TENANT_A, LEAF_A1, role);
        expect([id, await decide(await guardFor(r, s), r, request(r))]).toEqual(
          [id, DISABLED],
        );
        expect([id, s.reads.count]).toEqual([id, 0]);
        const open = jest
          .spyOn(
            financeAdjustmentsCatalogue,
            'isFinanceAdjustmentsOperationAdmitted',
          )
          .mockReturnValue(true);
        try {
          expect([id, await matrix(r)]).toEqual([id, expected(r, true)]);
          expect(open).toHaveBeenCalled();
        } finally {
          open.mockRestore();
        }
      }
    },
  );
});
