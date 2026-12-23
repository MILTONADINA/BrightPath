/**
 * INV-TENANCY-099: the security-operations and operation-evidence rows of wiring
 * wave b. Each row calls the route's own handler on the real controller and
 * services, over a store that applies the where the backend sends. Every list
 * is seeded with a sibling school's row and with another tenant's row under the
 * SAME school id, so a dropped school or tenant predicate changes the answer.
 * The shipped grant, appointment and pipeline sources grant nothing: each row
 * proves that refusal, then binds a test source to those ports only.
 */
import type { Provider, Type } from '@nestjs/common';
import { OperationEvidencePublicationReader } from '../../audit/operation-evidence-publication-reader.service';
import { OperationEvidencePublicationService } from '../../audit/operation-evidence-publication.service';
import { OperationEvidencePublicationsController } from '../../audit/operation-evidence-publications.controller';
import { OPERATION_EVIDENCE_COLLECTORS } from '../../audit/operation-evidence-publication.helper';
import { artifactDigest } from '../../audit/api-provider-observability.helper';
import { FacilitySafetyDecisionsController } from '../../security-ops/facility-safety-decisions.controller';
import { SecurityActorService } from '../../security-ops/security-actor.service';
import { SecurityEntryProceduresController } from '../../security-ops/security-entry-procedures.controller';
import { SecurityGovernedController } from '../../security-ops/security-governed.controller';
import { SecurityRetentionPoliciesController } from '../../security-ops/security-retention-policies.controller';
import { SecurityRoundAssignmentsController } from '../../security-ops/security-round-assignments.controller';
import { SecurityEntryProceduresService } from '../../security-ops/security-entry-procedures.service';
import { SecurityGovernanceAccess } from '../../security-ops/security-governance-access.service';
import { SecurityGovernedConfigurationService } from '../../security-ops/security-governed-configuration.service';
import { SECURITY_LIFECYCLE_AUTHORITY } from '../../security-ops/security-governed-lifecycle.helper';
import { FacilitySafetyDecisionService } from '../../security-ops/facility-safety-decision.service';
import {
  SECURITY_CAPABILITY_GRANTS,
  SecurityOperationsCapabilityGuard,
} from '../../security-ops/security-operations-capability.guard';
import { SecurityRetentionPoliciesService } from '../../security-ops/security-retention-policies.service';
import { SecurityRoundAssignmentLifecycleService } from '../../security-ops/security-round-assignment-lifecycle.service';
import { SECURITY_ROUND_APPROVERS } from '../../security-ops/security-round-assignment-lifecycle.helper';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { SECURITY_OPERATIONS_CAPABILITIES } from '../capabilities/security-operations.capabilities';
import { GovernedFakeDb } from '../security-content/governed-fake-db.spec-helper';
import { SCHOOL_APPROVERS } from '../security-content/governed-record.helper';
import {
  routeContext,
  routeGuards,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  SESSION_ID,
  type Prover,
} from './G3.3.row-kit.spec-helper';

type Rec = Record<string, unknown>;

/** A second principal of school A1: drafter, officer, producer. */
const COLLEAGUE = '00000000-0000-4000-8000-00000000c011';
/** The same duties held in the sibling school A2. */
const SIBLING = '00000000-0000-4000-8000-00000000c0a2';
const SIBLING_COLLEAGUE = '00000000-0000-4000-8000-00000000c0b2';
/** A third principal of A1: the officer a reassignment moves the round to. */
const RELIEF = '00000000-0000-4000-8000-00000000c012';
const id = (n: number) =>
  `00000000-0000-4000-8000-0000000b${String(n).padStart(4, '0')}`;
const OWN = id(1);
const SIBLING_ROW = id(2);
const FOREIGN_ROW = id(3);
const SELF_ROW = id(4);
const NAMES: Readonly<Record<string, string>> = {
  [OWN]: 'own',
  [SIBLING_ROW]: 'sibling',
  [FOREIGN_ROW]: 'foreign',
  [SELF_ROW]: 'self',
};
const SCOPES: readonly (readonly [string, Rec])[] = [
  [OWN, { tenant_id: TENANT_A, organization_id: LEAF_A1 }],
  [SIBLING_ROW, { tenant_id: TENANT_A, organization_id: LEAF_A2 }],
  [FOREIGN_ROW, { tenant_id: TENANT_B, organization_id: LEAF_A1 }],
];
const NEW_ID = id(100);
const INTENT = id(200);
const AFTER = new Date('2099-01-01T00:00:00.000Z');

type Who = 'me' | 'sibling' | 'foreignClaim' | 'impersonated';
type Target = 'own' | 'siblingRecord' | 'foreignRecord' | 'ownWork';
const TARGET_ID: Record<Target, string> = {
  own: OWN,
  siblingRecord: SIBLING_ROW,
  foreignRecord: FOREIGN_ROW,
  ownWork: SELF_ROW,
};

function userOf(who: Who) {
  const sub = who === 'sibling' ? SIBLING : PRINCIPAL_A1;
  return {
    sub,
    tenant_id: who === 'foreignClaim' ? TENANT_B : TENANT_A,
    sessionId: SESSION_ID,
    ...(who === 'impersonated'
      ? { actorSub: COLLEAGUE, impersonationSessionId: 'imp-1' }
      : {}),
  };
}

/** The store and the three sources a school would name people in. */
function world() {
  const db = new GovernedFakeDb();
  for (const [profile, school] of [
    [PRINCIPAL_A1, LEAF_A1],
    [COLLEAGUE, LEAF_A1],
    [SIBLING, LEAF_A2],
    [SIBLING_COLLEAGUE, LEAF_A2],
    [RELIEF, LEAF_A1],
  ])
    db.seed('profiles', {
      id: profile,
      tenant_id: TENANT_A,
      organization_id: school,
    });
  const held = new Set([
    `${LEAF_A1}:${PRINCIPAL_A1}`,
    `${LEAF_A2}:${SIBLING}`,
  ]);
  const granted = new Set([PRINCIPAL_A1, SIBLING]);
  // Transactions run on this store: nothing here needs rollback or a lock.
  const prisma: object = new Proxy(db.client, {
    get(target, property) {
      if (property === '$executeRaw' || property === '$queryRaw')
        return () => Promise.resolve([]);
      if (property === '$transaction')
        return (work: (tx: unknown) => unknown) =>
          Promise.resolve(work(prisma));
      return Reflect.get(target, property) as unknown;
    },
  });
  return {
    db,
    prisma,
    held,
    granted,
    revoke() {
      held.delete(`${LEAF_A1}:${PRINCIPAL_A1}`);
      granted.delete(PRINCIPAL_A1);
    },
  };
}
type World = ReturnType<typeof world>;

const ABSENT = () => {
  throw new Error('not reached in a shipped runtime');
};

/** `shipped` binds what production binds: nobody named, nothing granted. */
function ports(w: World, shipped: boolean): Provider[] {
  const named = (school: string, _family: string, person: string) =>
    Promise.resolve(!shipped && w.held.has(`${school}:${person}`));
  const approvers = { isNamedApprover: named };
  const binding = {
    treeHash: 'a'.repeat(40),
    catalogueDigest: 'b'.repeat(64),
    environment: 'local-test',
  };
  const collectors = {
    isNamedApprover: named,
    currentBinding: () => (shipped ? ABSENT() : binding),
    validateEvidence: () => Promise.resolve('passed'),
  };
  const grants = {
    grantedCapabilities: (tenantId: string, person: string) =>
      Promise.resolve(
        tenantId === TENANT_A && w.granted.has(person)
          ? [...SECURITY_OPERATIONS_CAPABILITIES]
          : [],
      ),
  };
  const authority = {
    resolve: (
      _tx: unknown,
      actor: { tenantId: string; schoolId: string; userId: string },
      operation: string,
    ) =>
      Promise.resolve(
        w.held.has(`${actor.schoolId}:${actor.userId}`)
          ? {
              tenantId: actor.tenantId,
              schoolId: actor.schoolId,
              principalId: actor.userId,
              operation,
              appointedBy: COLLEAGUE,
              authorityReference: 'appointment-1',
              effectiveFrom: new Date(0),
              effectiveTo: AFTER,
            }
          : null,
      ),
  };
  return [
    { provide: SCHOOL_APPROVERS, useValue: approvers },
    { provide: SECURITY_ROUND_APPROVERS, useValue: approvers },
    { provide: OPERATION_EVIDENCE_COLLECTORS, useValue: collectors },
    ...(shipped
      ? []
      : [
          { provide: SECURITY_CAPABILITY_GRANTS, useValue: grants },
          { provide: SECURITY_LIFECYCLE_AUTHORITY, useValue: authority },
        ]),
  ];
}

const SERVICES: Provider[] = [
  SecurityActorService,
  SecurityGovernanceAccess,
  SecurityEntryProceduresService,
  SecurityRetentionPoliciesService,
  SecurityGovernedConfigurationService,
  FacilitySafetyDecisionService,
  SecurityRoundAssignmentLifecycleService,
  OperationEvidencePublicationService,
  OperationEvidencePublicationReader,
];

interface Case {
  readonly seed?: (db: GovernedFakeDb) => void;
  /** The handler arguments before the request. */
  readonly args: (target: Target, who: Who) => unknown[];
  /** What an admitted call touched: rows answered, or rows written. */
  readonly label: (result: unknown, db: GovernedFakeDb) => string;
  readonly targets?: readonly Target[];
}

/** The rows one admitted call answered, by the school and tenant they were seeded in. */
const listed = (result: unknown) =>
  (result as { data: { id: string }[] }).data
    .map((row) => NAMES[row.id] ?? row.id)
    .sort()
    .join(',');

/** Where the row written by the call landed. */
const written = (table: string) => (_result: unknown, db: GovernedFakeDb) => {
  const row = db.rows(table).at(-1) as Rec;
  const tenant = row.tenant_id === TENANT_A ? 'A' : 'B';
  const school = row.organization_id === LEAF_A1 ? 'A1' : 'A2';
  return `${tenant}:${school}`;
};

/** A sibling school's and another tenant's row for every seeded scope. */
function seedScoped(db: GovernedFakeDb, table: string, row: Rec): void {
  for (const [rowId, scope] of SCOPES)
    db.seed(table, { id: rowId, ...scope, ...row });
}

/** Another scope already used this intent id: an unscoped replay would find it. */
function seedForeignIntent(db: GovernedFakeDb, table: string): void {
  for (const [rowId, scope] of SCOPES.slice(1))
    db.seed(table, {
      id: rowId,
      ...scope,
      intent_id: INTENT,
      request_digest: 'another-request',
    });
}

const paging = () => [{}];
const decision = { intent_id: INTENT, reason: 'reviewed' };

const versionRows = (table: string, extra: Rec) => (db: GovernedFakeDb) =>
  SCOPES.forEach(([rowId, scope], at) =>
    db.seed(table, {
      id: rowId,
      ...scope,
      // The rows that must not be seen carry the higher versions.
      version: at + 1,
      required_fields: [],
      day_boundary_minutes: 0,
      retention_class: 'standard',
      ...extra,
    }),
  );

const inForce = (key: 'procedure' | 'policy') => (result: unknown) => {
  const found = (result as Record<string, { version: number } | null>)[key];
  return `version ${found?.version ?? 'none'}`;
};

function draftRows(table: string, extra: Rec) {
  return (db: GovernedFakeDb) => {
    seedScoped(db, table, { drafted_by: COLLEAGUE, base_version: 0, ...extra });
    db.seed(table, {
      id: SELF_ROW,
      tenant_id: TENANT_A,
      organization_id: LEAF_A1,
      drafted_by: PRINCIPAL_A1,
      base_version: 0,
      ...extra,
    });
  };
}

const publishArgs = (target: Target) => [TARGET_ID[target], decision];
const BY_ID: readonly Target[] = ['siblingRecord', 'foreignRecord'];
const PUBLISH: readonly Target[] = [...BY_ID, 'ownWork'];

const assignmentRows = (db: GovernedFakeDb) =>
  seedScoped(db, 'security_round_assignments', {
    round_id: id(300),
    officer_id: COLLEAGUE,
    window_start: new Date(0),
    window_end: AFTER,
    required_checkpoints: ['Gate A'],
  });

const assignment = (who: Who, roundId: string) => ({
  id: NEW_ID,
  round_id: roundId,
  officer_id: who === 'sibling' ? SIBLING_COLLEAGUE : COLLEAGUE,
  window_start: '2026-12-23T08:00:00Z',
  window_end: '2026-12-23T10:00:00Z',
  required_checkpoints: ['Gate A'],
  require_location_fix: true,
  require_capture_in_window: true,
  allow_late: false,
  reason_reference: 'plan-1',
  evidence_reference: 'evidence-1',
});
const revocation = {
  id: id(400),
  reason_reference: 'revoke-1',
  evidence_reference: 'evidence-2',
};

const workOrders = (db: GovernedFakeDb) =>
  seedScoped(db, 'facility_work_orders', {
    assignee_id: COLLEAGUE,
    completed_by: COLLEAGUE,
  });

const CASES: Readonly<Record<string, Case>> = {
  'security.entry_procedure.draft.create': {
    seed: (db) => seedForeignIntent(db, 'security_entry_procedure_drafts'),
    args: () => [
      {
        ...decision,
        required_fields: [],
        retention_class: 'standard',
        day_boundary_minutes: 0,
      },
    ],
    label: written('security_entry_procedure_drafts'),
  },
  'security.entry_procedure.publish': {
    seed: draftRows('security_entry_procedure_drafts', {
      required_fields: [],
      retention_class: 'standard',
      day_boundary_minutes: 0,
    }),
    args: publishArgs,
    label: written('security_entry_procedure_publications'),
    targets: PUBLISH,
  },
  'security.entry_procedure.draft.read': {
    seed: draftRows('security_entry_procedure_drafts', {}),
    args: paging,
    label: listed,
  },
  'security.entry_procedure.version.read': {
    seed: versionRows('security_entry_procedures', {}),
    args: paging,
    label: listed,
  },
  'security.entry_procedure.in_force.read': {
    seed: versionRows('security_entry_procedures', {}),
    args: () => [],
    label: inForce('procedure'),
  },
  'security.retention_policy.draft.create': {
    seed: (db) => seedForeignIntent(db, 'security_retention_policy_drafts'),
    args: () => [
      {
        ...decision,
        record_kind: 'visitor_entry',
        retention_class: 'standard',
        period_days: 30,
      },
    ],
    label: written('security_retention_policy_drafts'),
  },
  'security.retention_policy.publish': {
    seed: draftRows('security_retention_policy_drafts', {
      record_kind: 'visitor_entry',
      retention_class: 'standard',
      period_days: 30,
    }),
    args: publishArgs,
    label: written('security_retention_policy_publications'),
    targets: PUBLISH,
  },
  'security.retention_policy.draft.read': {
    seed: draftRows('security_retention_policy_drafts', {}),
    args: paging,
    label: listed,
  },
  'security.retention_policy.version.read': {
    seed: versionRows('security_retention_policies', {
      record_kind: 'visitor_entry',
    }),
    args: () => [{ record_kind: 'visitor_entry' }],
    label: listed,
  },
  'security.retention_policy.in_force.read': {
    seed: versionRows('security_retention_policies', {
      record_kind: 'visitor_entry',
    }),
    args: () => [{ record_kind: 'visitor_entry' }],
    label: inForce('policy'),
  },
  'facility.workorder_type.publish': {
    // Another school and tenant already hold version 5 of this type.
    seed: (db) => {
      for (const [rowId, scope] of SCOPES.slice(1))
        db.seed('facility_work_order_types', {
          id: rowId,
          ...scope,
          type_code: 'repair',
          version: 5,
        });
    },
    args: () => [
      {
        id: NEW_ID,
        expected_version: 0,
        type_code: 'repair',
        required_evidence_kinds: ['photo'],
      },
    ],
    label: written('facility_work_order_types'),
  },
  'facility.workorder_type.read': {
    seed: (db) =>
      seedScoped(db, 'facility_work_order_types', {
        type_code: 'repair',
        version: 1,
        required_evidence_kinds: ['photo'],
      }),
    args: paging,
    label: listed,
  },
  'facility.workorder.safety.record': {
    seed: (db) => {
      workOrders(db);
      db.seed('facility_work_orders', {
        id: SELF_ROW,
        tenant_id: TENANT_A,
        organization_id: LEAF_A1,
        assignee_id: PRINCIPAL_A1,
        completed_by: COLLEAGUE,
      });
    },
    args: (target) => [TARGET_ID[target], { id: NEW_ID, decision: 'site_safe' }],
    label: written('facility_work_order_safety_decisions'),
    targets: PUBLISH,
  },
  'facility.workorder.safety.read': {
    seed: (db) => {
      workOrders(db);
      // One order id, three scopes of history: only the caller's may answer.
      seedScoped(db, 'facility_work_order_safety_decisions', {
        work_order_id: OWN,
        recorded_at: new Date(0),
      });
    },
    args: (target) => [TARGET_ID[target], {}],
    label: listed,
    targets: BY_ID,
  },
  'security.round.assignment.issue': {
    args: (_target, who) => [assignment(who, id(300))],
    label: written('security_round_assignments'),
  },
  'security.round.assignment.read': {
    seed: assignmentRows,
    args: paging,
    label: listed,
  },
  'security.round.assignment.revoke': {
    seed: assignmentRows,
    args: (target) => [TARGET_ID[target], revocation],
    label: written('security_round_assignment_revocations'),
    targets: BY_ID,
  },
  'security.round.assignment.reassign': {
    seed: assignmentRows,
    args: (target) => [
      TARGET_ID[target],
      {
        revocation,
        replacement: { ...assignment('me', id(300)), officer_id: RELIEF },
      },
    ],
    label: written('security_round_assignments'),
    targets: BY_ID,
  },
  'audit.operation_evidence.publish': {
    args: (target, who) => [
      {
        id: NEW_ID,
        operation_id: 'sample.operation',
        link_kind: 'implementation',
        declared_evidence_kinds: [],
        reference: 'commit-1',
        artifact_digest: artifactDigest({
          treeHash: 'a'.repeat(40),
          catalogueDigest: 'b'.repeat(64),
          environment: 'local-test',
        }),
        producer_id:
          target === 'ownWork'
            ? PRINCIPAL_A1
            : who === 'sibling'
              ? SIBLING_COLLEAGUE
              : COLLEAGUE,
        reason_reference: 'reason-1',
        provenance_reference: 'provenance-1',
        effective_from: '2026-01-01T00:00:00Z',
        effective_to: '2099-01-01T00:00:00Z',
      },
    ],
    label: written('operation_evidence_publications'),
    targets: ['ownWork'],
  },
  'audit.operation_evidence.read': {
    seed: (db) =>
      seedScoped(db, 'operation_evidence_publications', {
        result: 'passed',
      }),
    args: paging,
    label: listed,
  },
};

type Served = readonly [Type<object>, string];
const family = (
  controller: Type<object>,
  prefix: string,
  methods: Readonly<Record<string, string>>,
): Record<string, Served> =>
  Object.fromEntries(
    Object.entries(methods).map(([suffix, method]) => [
      `${prefix}${suffix}`,
      [controller, method] as const,
    ]),
  );
const VERSIONED = {
  'draft.create': 'draft',
  publish: 'publish',
  'draft.read': 'drafts',
  'version.read': 'versions',
  'in_force.read': 'inForce',
};
/** The handler that must still serve each row. */
const SERVED: Readonly<Record<string, Served>> = {
  ...family(
    SecurityEntryProceduresController,
    'security.entry_procedure.',
    VERSIONED,
  ),
  ...family(
    SecurityRetentionPoliciesController,
    'security.retention_policy.',
    VERSIONED,
  ),
  ...family(SecurityGovernedController, 'facility.workorder_type.', {
    publish: 'publishType',
    read: 'listTypes',
  }),
  ...family(FacilitySafetyDecisionsController, 'facility.workorder.safety.', {
    record: 'recordSafety',
    read: 'listSafety',
  }),
  ...family(SecurityRoundAssignmentsController, 'security.round.assignment.', {
    issue: 'issue',
    read: 'list',
    revoke: 'revoke',
    reassign: 'reassign',
  }),
  ...family(
    OperationEvidencePublicationsController,
    'audit.operation_evidence.',
    { publish: 'publish', read: 'list' },
  ),
};

/** The route as a request meets it: its capability guard, then its handler. */
async function call(
  route: CompiledRoute,
  w: World,
  who: Who,
  args: unknown[],
  shipped: boolean,
  label: Case['label'],
): Promise<string> {
  const request = {
    method: route.binding.split(' ')[0],
    user: userOf(who),
    headers: {},
    params: {},
    query: {},
    body: {},
  };
  const providers = [...SERVICES, ...ports(w, shipped)];
  const controller = await fromModule(
    route.controller as Type<object>,
    w.prisma,
    providers,
  );
  const guard = routeGuards(route).includes(SecurityOperationsCapabilityGuard)
    ? await fromModule(
        SecurityOperationsCapabilityGuard,
        w.prisma,
        ports(w, shipped),
      )
    : null;
  let result: unknown;
  return outcome(
    async () => {
      if (guard) await guard.canActivate(routeContext(route, request));
      result = await route.handler.call(controller, ...args, request);
    },
    () => `ADMIT:${label(result, w.db)}`,
  );
}

const EXPECTED: Record<string, Record<string, string>> = {};

/**
 * The scenarios of one security or evidence row. `positive` and `sibling` show
 * whose rows each caller reached; the targets name another school's record,
 * another tenant's record and the caller's own work.
 */
const prove: Prover = async (route) => {
  const operationId = RELEASE_CATALOGUE_ENTRIES.find(
    (entry) => entry.binding === route.binding,
  )?.catalogue_operation_id;
  const row = operationId ? CASES[operationId] : undefined;
  if (!operationId || !row)
    throw new Error(`${route.binding}: no security wave case`);
  const [controller, method] = SERVED[operationId];
  requireHandler(route, controller, method as never);
  const fresh = () => {
    const w = world();
    row.seed?.(w.db);
    return w;
  };
  const run = (
    w: World,
    who: Who = 'me',
    target: Target = 'own',
    shipped = false,
  ) => call(route, w, who, row.args(target, who), shipped, row.label);
  const actual: Record<string, string> = {
    shipped: await run(fresh(), 'me', 'own', true),
    positive: await run(fresh()),
    sibling: await run(fresh(), 'sibling'),
    foreignClaim: await run(fresh(), 'foreignClaim'),
    impersonated: await run(fresh(), 'impersonated'),
  };
  for (const target of row.targets ?? [])
    actual[target] = await run(fresh(), 'me', target);
  const w = fresh();
  actual.beforeRevocation = await run(w);
  w.revoke();
  actual.afterRevocation = await run(w);
  process.stdout.write("PROBE " + JSON.stringify([operationId, actual]) + "\n");
  return { actual, expected: EXPECTED[operationId] };
};

/** Decided by the school-named approver or, without one, a capability grant. */
export const proveNamedApprover: Prover = prove;
/** The school-named round approver, inside the handler. */
export const proveRoundApprover: Prover = prove;
/** The school-named evidence collector, inside the handler. */
export const proveEvidenceCollector: Prover = prove;
/** The capability guard; its writes also ask the school appointment source. */
export const proveSecurityCapability: Prover = (route) => {
  requireGuard(route, SecurityOperationsCapabilityGuard);
  return prove(route);
};
