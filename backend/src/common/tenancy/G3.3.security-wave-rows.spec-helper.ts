/**
 * INV-TENANCY-099: the security-operations and operation-evidence rows of wiring
 * wave b. Each row calls the route's own handler on the real controller and
 * services, over a store that applies the where the backend sends. Every list
 * is seeded with a sibling school's row and with another tenant's row under the
 * SAME school id, so a dropped school or tenant predicate changes the answer.
 * Who is a named approver or collector is answered by the SHIPPED binding, the
 * real NamedApproverService over the approver-grant store of its own specs. The
 * capability, appointment and pipeline sources ship unbound: each row proves
 * that refusal, then binds a test source to those ports only.
 */
import type { Provider, Type } from '@nestjs/common';
import { approverOperation } from '../../approver-grants/approver-families';
import { world as approverStore } from '../../approver-grants/approver-grants.spec-helper';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { SecurityGuardRoundsController } from '../../security-ops/security-guard-rounds.controller';
import { SecurityGuardRoundsService } from '../../security-ops/security-guard-rounds.service';
import { SecurityRoundPickersController } from '../../security-ops/security-round-pickers.controller';
import { SecurityRoundPickersService } from '../../security-ops/security-round-pickers.service';
import {
  ELEVATION_ROW,
  isElevationRead,
} from '../../security-ops/security-step-up.spec-helper';
import {
  ABSENT_OPERATION_EVIDENCE_PIPELINE,
  operationEvidenceCollectorsFrom,
} from '../../audit/operation-evidence-collectors.helper';
import { OperationEvidencePublicationReader } from '../../audit/operation-evidence-publication-reader.service';
import { OperationEvidencePublicationService } from '../../audit/operation-evidence-publication.service';
import { OperationEvidencePublicationsController } from '../../audit/operation-evidence-publications.controller';
import { OPERATION_EVIDENCE_COLLECTORS } from '../../audit/operation-evidence-publication.helper';
import { artifactDigest } from '../../audit/api-provider-observability.helper';
import { FacilitySafetyDecisionsController } from '../../security-ops/facility-safety-decisions.controller';
import {
  roundApproversFrom,
  schoolApproversFrom,
} from '../../security-ops/security-approver-bindings.helper';
import { SecurityActorService } from '../../security-ops/security-actor.service';
import { FacilityWorkOrdersController } from '../../security-ops/facility-work-orders.controller';
import { FacilityWorkOrdersService } from '../../security-ops/facility-work-orders.service';
import { SecurityEntryProceduresController } from '../../security-ops/security-entry-procedures.controller';
import { SecurityWorkOrderTypeDraftsController } from '../../security-ops/security-work-order-type-drafts.controller';
import { SecurityWorkOrderTypeDraftsService } from '../../security-ops/security-work-order-type-drafts.service';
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
import { asPrisma } from '../testing/prisma-double.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  SESSION_ID,
  type Prover,
} from './G3.3.row-kit.spec-helper';

type Rec = Record<string, unknown>;

const ROUND_GRANT = 'security.round.record';

/** A second principal of school A1: drafter, officer, producer. */
const COLLEAGUE = '00000000-0000-4000-8000-00000000c011';
/** The same duties held in the sibling school A2. */
const SIBLING = '00000000-0000-4000-8000-00000000c0a2';
const SIBLING_COLLEAGUE = '00000000-0000-4000-8000-00000000c0b2';
/** A third principal of A1: the officer a reassignment moves the round to. */
const RELIEF = '00000000-0000-4000-8000-00000000c012';
/** A person of another tenant whose profile names the same school id. */
const OUTSIDER = '00000000-0000-4000-8000-00000000c0f1';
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

const FAMILIES = [
  'security.entry_procedures',
  'security.retention_policy',
  'security.round_assignments',
  'operation_evidence_collection',
];
/** Tables the approver checks and the actor resolution read, in one store. */
const APPROVER_TABLES = new Set<string | symbol>([
  'profiles',
  'organizations',
  'user_roles',
  'access_grants',
  'access_grant_revocations',
  'access_grant_events',
  'access_duty_conflicts',
  'platform_grant_revocations',
  '$queryRaw',
  '$executeRaw',
]);

/** Where the acting principal is nominated: nowhere means a shipped school. */
type Nomination = 'own' | 'none' | 'sibling' | 'foreignTenant';

/**
 * The records store beside the approver-grant store. `capable` says whether the
 * acting principal also holds the capability grants and the appointment.
 */
function world(capable: boolean, nomination: Nomination = 'own') {
  const db = new GovernedFakeDb();
  const people = approverStore();
  const rows = (name: 'profiles' | 'organizations' | 'user_roles') =>
    people.db[name].rows as Rec[];
  const members: readonly (readonly [string, string])[] = [
    [PRINCIPAL_A1, LEAF_A1],
    [COLLEAGUE, LEAF_A1],
    [RELIEF, LEAF_A1],
    [SIBLING, LEAF_A2],
    [SIBLING_COLLEAGUE, LEAF_A2],
  ];
  rows('profiles').splice(0);
  rows('user_roles').splice(0);
  rows('organizations').splice(0);
  for (const [person, school] of members) {
    rows('profiles').push({
      id: person,
      tenant_id: TENANT_A,
      organization_id: school,
      status: 'active',
    });
    rows('user_roles').push({
      id: person,
      user_id: person,
      tenant_id: TENANT_A,
      organization_id: school,
    });
  }
  rows('profiles').push({
    id: OUTSIDER,
    tenant_id: TENANT_B,
    organization_id: LEAF_A1,
    status: 'active',
  });
  for (const school of [LEAF_A1, LEAF_A2])
    rows('organizations').push({
      id: school,
      tenant_id: TENANT_A,
      type: 'school',
      is_active: true,
      name: school === LEAF_A1 ? 'A1' : 'A2',
      parent_organization_id: null,
      schools: { tenant_id: TENANT_A, is_active: true },
    });
  const name = (person: string, tenant: string, school: string) =>
    FAMILIES.map(
      (family) =>
        people.nominated({
          tenant_id: tenant,
          organization_id: school,
          principal_id: person,
          granted_by: COLLEAGUE,
          operations: [approverOperation(family)],
        }).id,
    );
  name(SIBLING, TENANT_A, LEAF_A2);
  const mine =
    nomination === 'none'
      ? []
      : nomination === 'sibling'
        ? name(PRINCIPAL_A1, TENANT_A, LEAF_A2)
        : name(
            PRINCIPAL_A1,
            nomination === 'foreignTenant' ? TENANT_B : TENANT_A,
            LEAF_A1,
          );
  const appointed = new Set([`${LEAF_A2}:${SIBLING}`]);
  const granted = new Set([SIBLING]);
  if (capable) {
    appointed.add(`${LEAF_A1}:${PRINCIPAL_A1}`);
    granted.add(PRINCIPAL_A1);
  }
  // The guard round's own authority: a staff role grant (membership) and the
  // named grant. Colleagues hold it so that they are offered as officers.
  const roundGrants: string[] = [];
  members.forEach(([person, school], at) => {
    if (person === PRINCIPAL_A1 && !capable) return;
    for (const [n, shape] of [
      { role: 'teacher', operations: [] },
      { role: null, operations: [ROUND_GRANT] },
    ].entries()) {
      const grantId = id(600 + at * 2 + n);
      if (person === PRINCIPAL_A1) roundGrants.push(grantId);
      (people.db.access_grants.rows as Rec[]).push({
        id: grantId,
        tenant_id: TENANT_A,
        organization_id: school,
        principal_id: person,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
        delegable: false,
        purposes: [],
        mfa_condition: 'NONE',
        effective_from: new Date(0),
        effective_to: null,
        ...shape,
      });
    }
  });
  // Transactions run on this store: nothing here needs rollback or a lock.
  const prisma: object = new Proxy(db.client, {
    get(target, property) {
      // Every caller's session has a fresh second factor (step-up).
      if (property === '$queryRaw')
        return (...args: unknown[]) =>
          isElevationRead(args[0])
            ? Promise.resolve([ELEVATION_ROW()])
            : (people.db.$queryRaw as unknown as (...a: unknown[]) => unknown)(
                ...args,
              );
      if (APPROVER_TABLES.has(property))
        return Reflect.get(people.db, property) as unknown;
      if (property === '$transaction')
        return (work: (tx: unknown) => unknown) =>
          Promise.resolve(work(prisma));
      return Reflect.get(target, property) as unknown;
    },
  });
  return {
    db,
    prisma,
    appointed,
    granted,
    revoke() {
      appointed.delete(`${LEAF_A1}:${PRINCIPAL_A1}`);
      granted.delete(PRINCIPAL_A1);
      for (const id of [...mine, ...roundGrants])
        people.db.access_grant_revocations.rows.push({
          tenant_id: TENANT_A,
          organization_id: LEAF_A1,
          grant_id: id,
        });
    },
  };
}
type World = ReturnType<typeof world>;

/** `shipped` leaves unbound what production leaves unbound. */
function ports(w: World, who: Who, shipped: boolean): Provider[] {
  const named = new NamedApproverService(asPrisma(w.prisma), {
    user: userOf(who),
  });
  const binding = {
    treeHash: 'a'.repeat(40),
    catalogueDigest: 'b'.repeat(64),
    environment: 'local-test',
  };
  const collectors = operationEvidenceCollectorsFrom(
    named,
    shipped
      ? ABSENT_OPERATION_EVIDENCE_PIPELINE
      : {
          currentBinding: () => binding,
          validateEvidence: () => Promise.resolve('passed' as const),
        },
  );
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
        w.appointed.has(`${actor.schoolId}:${actor.userId}`)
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
    { provide: SCHOOL_APPROVERS, useValue: schoolApproversFrom(named) },
    { provide: SECURITY_ROUND_APPROVERS, useValue: roundApproversFrom(named) },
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
  SecurityWorkOrderTypeDraftsService,
  SecurityActorService,
  SecurityGovernanceAccess,
  SecurityEntryProceduresService,
  SecurityRetentionPoliciesService,
  SecurityGovernedConfigurationService,
  FacilitySafetyDecisionService,
  FacilityWorkOrdersService,
  SecurityRoundAssignmentLifecycleService,
  SecurityGuardRoundsService,
  SecurityRoundPickersService,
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
  /** The operation also needs a capability grant or a school appointment. */
  readonly capable?: true;
  /** A school-named person decides: a nomination elsewhere must not admit. */
  readonly approver?: true;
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

/**
 * Another tenant already used this intent id: a replay read without the tenant
 * predicate would find its row and answer a conflict. A sibling school cannot
 * be seeded so: (tenant, intent) is unique.
 */
function seedForeignIntent(db: GovernedFakeDb, table: string): void {
  const [, foreign] = SCOPES[2];
  db.seed(table, {
    id: FOREIGN_ROW,
    ...foreign,
    intent_id: INTENT,
    request_digest: 'another-request',
  });
}

const paging = () => [{}];
const PEOPLE: Readonly<Record<string, string>> = {
  [COLLEAGUE]: 'colleague',
  [RELIEF]: 'relief',
  [SIBLING]: 'siblingGuard',
  [SIBLING_COLLEAGUE]: 'siblingColleague',
};
const people = (result: unknown) =>
  (result as { data: { id: string }[] }).data
    .map((row) => PEOPLE[row.id] ?? row.id)
    .sort()
    .join(',');
const schoolsNamed = (result: unknown) =>
  (result as { data: { id: string }[] }).data
    .map((row) => (row.id === LEAF_A1 ? 'A1' : 'A2'))
    .join(',');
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

/** One recorded round of each school, for the assignments to name. */
const roundOf = (who: Who) => id(who === 'sibling' ? 301 : 300);
const schoolRounds = (db: GovernedFakeDb) =>
  ([LEAF_A1, LEAF_A2] as const).forEach((organization_id, at) =>
    db.seed('security_rounds', {
      id: id(300 + at),
      tenant_id: TENANT_A,
      organization_id,
    }),
  );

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

/** Whose evidence is collected: a producer outside the school is refused. */
function producerOf(target: Target, who: Who): string {
  if (target === 'ownWork') return PRINCIPAL_A1;
  if (target === 'siblingRecord') return SIBLING_COLLEAGUE;
  if (target === 'foreignRecord') return OUTSIDER;
  return who === 'sibling' ? SIBLING_COLLEAGUE : COLLEAGUE;
}

const CASES: Readonly<Record<string, Case>> = {
  'security.entry_procedure.draft.create': {
    capable: true,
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
    approver: true,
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
    approver: true,
    seed: draftRows('security_entry_procedure_drafts', {}),
    args: paging,
    label: listed,
  },
  'security.entry_procedure.version.read': {
    approver: true,
    seed: versionRows('security_entry_procedures', {}),
    args: paging,
    label: listed,
  },
  'security.entry_procedure.in_force.read': {
    approver: true,
    seed: versionRows('security_entry_procedures', {}),
    args: () => [],
    label: inForce('procedure'),
  },
  'security.retention_policy.draft.create': {
    capable: true,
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
    approver: true,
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
    approver: true,
    seed: draftRows('security_retention_policy_drafts', {}),
    args: paging,
    label: listed,
  },
  'security.retention_policy.version.read': {
    approver: true,
    seed: versionRows('security_retention_policies', {
      record_kind: 'visitor_entry',
    }),
    args: () => [{ record_kind: 'visitor_entry' }],
    label: listed,
  },
  'security.retention_policy.in_force.read': {
    approver: true,
    seed: versionRows('security_retention_policies', {
      record_kind: 'visitor_entry',
    }),
    args: () => [{ record_kind: 'visitor_entry' }],
    label: inForce('policy'),
  },
  'facility.workorder_type.publish': {
    capable: true,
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
  'facility.workorder_type.draft.create': {
    capable: true,
    seed: (db) => seedForeignIntent(db, 'facility_work_order_type_drafts'),
    args: () => [
      {
        intent_id: INTENT,
        expected_version: 0,
        type_code: 'repair',
        required_evidence_kinds: ['photo'],
      },
    ],
    label: written('facility_work_order_type_drafts'),
  },
  'facility.workorder_type.draft.read': {
    capable: true,
    seed: (db) =>
      seedScoped(db, 'facility_work_order_type_drafts', {
        type_code: 'repair',
      }),
    args: paging,
    label: listed,
  },
  'facility.workorder_type.draft.publish': {
    capable: true,
    seed: (db) => {
      const draft = {
        base_version: 0,
        revision: 1,
        required_evidence_kinds: ['photo'],
      };
      seedScoped(db, 'facility_work_order_type_drafts', {
        ...draft,
        type_code: 'repair',
        drafted_by: COLLEAGUE,
      });
      db.seed('facility_work_order_type_drafts', {
        ...draft,
        id: SELF_ROW,
        tenant_id: TENANT_A,
        organization_id: LEAF_A1,
        type_code: 'own_repair',
        drafted_by: PRINCIPAL_A1,
      });
      // The fresh step-up of each caller's own session.
      for (const user_id of [PRINCIPAL_A1, SIBLING])
        db.seed('session_reauth_proofs', {
          id: `proof-${user_id}`,
          tenant_id: TENANT_A,
          user_id,
          session_id: SESSION_ID,
          authenticated_at: new Date(),
          method: 'password',
        });
    },
    args: (target) => [TARGET_ID[target], { intent_id: INTENT }],
    label: written('facility_work_order_types'),
    targets: PUBLISH,
  },
  'facility.workorder_type.read': {
    capable: true,
    seed: (db) =>
      seedScoped(db, 'facility_work_order_types', {
        type_code: 'repair',
        version: 1,
        required_evidence_kinds: ['photo'],
      }),
    args: paging,
    label: listed,
  },
  'facility.workorder.read': {
    capable: true,
    seed: workOrders,
    args: paging,
    label: listed,
  },
  'facility.workorder.safety.record': {
    capable: true,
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
    args: (target) => [
      TARGET_ID[target],
      { id: NEW_ID, decision: 'site_safe' },
    ],
    label: written('facility_work_order_safety_decisions'),
    targets: PUBLISH,
  },
  'facility.workorder.safety.read': {
    capable: true,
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
    approver: true,
    seed: schoolRounds,
    args: (_target, who) => [assignment(who, roundOf(who))],
    label: written('security_round_assignments'),
  },
  'security.round.assignment.read': {
    approver: true,
    seed: assignmentRows,
    args: paging,
    label: listed,
  },
  'security.round.assignment.revoke': {
    approver: true,
    seed: assignmentRows,
    args: (target) => [TARGET_ID[target], revocation],
    label: written('security_round_assignment_revocations'),
    targets: BY_ID,
  },
  'security.round.assignment.reassign': {
    approver: true,
    seed: (db) => {
      schoolRounds(db);
      assignmentRows(db);
    },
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
  'security.round.assignment.round_choices': {
    approver: true,
    seed: (db) =>
      seedScoped(db, 'security_rounds', {
        checkpoint: 'Gate A',
        created_at: new Date(0),
        officer_id: COLLEAGUE,
      }),
    args: paging,
    label: listed,
  },
  'security.round.assignment.officer_choices': {
    approver: true,
    args: () => [],
    label: people,
  },
  'security.round.school.read': {
    capable: true,
    args: () => [],
    label: schoolsNamed,
  },
  'security.round.school.record': {
    capable: true,
    args: (_target, who) => [
      { schoolId: who === 'sibling' ? LEAF_A2 : LEAF_A1 },
      { id: NEW_ID, checkpoint: 'Gate A' },
    ],
    label: written('security_rounds'),
  },
  'audit.operation_evidence.publish': {
    approver: true,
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
        producer_id: producerOf(target, who),
        reason_reference: 'reason-1',
        provenance_reference: 'provenance-1',
        effective_from: '2026-01-01T00:00:00Z',
        effective_to: '2099-01-01T00:00:00Z',
      },
    ],
    label: written('operation_evidence_publications'),
    targets: ['siblingRecord', 'foreignRecord', 'ownWork'],
  },
  'audit.operation_evidence.read': {
    approver: true,
    seed: (db) =>
      seedScoped(db, 'operation_evidence_publications', {
        result: 'passed',
      }),
    args: paging,
    label: listed,
  },
};

/** The route must still be served by the handler this row proves. */
function requireServed(
  route: CompiledRoute,
  controller: Type<object>,
  method: string,
): void {
  if (route.controller !== controller || route.handler.name !== method)
    throw new Error(`${route.binding}: the proven handler no longer serves it`);
}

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
  ...family(
    SecurityWorkOrderTypeDraftsController,
    'facility.workorder_type.draft.',
    { create: 'draft', read: 'list', publish: 'publish' },
  ),
  ...family(FacilityWorkOrdersController, 'facility.workorder.', {
    read: 'list',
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
  ...family(SecurityRoundPickersController, 'security.round.assignment.', {
    round_choices: 'rounds',
    officer_choices: 'officers',
  }),
  ...family(SecurityGuardRoundsController, 'security.round.school.', {
    read: 'schools',
    record: 'record',
  }),
  ...family(
    OperationEvidencePublicationsController,
    'audit.operation_evidence.',
    { publish: 'publish', read: 'list' },
  ),
};

function operationOf(route: CompiledRoute): string {
  const entry = RELEASE_CATALOGUE_ENTRIES.find(
    (candidate) => candidate.binding === route.binding,
  );
  if (!entry) throw new Error(`${route.binding}: not catalogued`);
  return entry.catalogue_operation_id;
}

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
  const providers = [...SERVICES, ...ports(w, who, shipped)];
  const [served] = SERVED[operationOf(route)];
  const controller = await fromModule(served, w.prisma, providers);
  const guard = routeGuards(route).includes(SecurityOperationsCapabilityGuard)
    ? await fromModule(
        SecurityOperationsCapabilityGuard,
        w.prisma,
        ports(w, who, shipped),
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

/** Refusals by their wire answer. */
const NO_CAPABILITY = '403 SECURITY.CAPABILITY.REQUIRED';
const NO_SCHOOL = '403 SECURITY.SCOPE.SCHOOL_REQUIRED';
const NOT_FOUND = '404 SECURITY.RECORD.NOT_FOUND';
const A1 = 'ADMIT:A:A1';
const A2 = 'ADMIT:A:A2';

/** A record another school or tenant holds is simply not there. */
const OTHER_RECORDS = {
  siblingRecord: NOT_FOUND,
  foreignRecord: NOT_FOUND,
};
/** A nomination for another school, or in another tenant, admits nobody. */
const ELSEWHERE = (refusal: string) => ({
  namedElsewhere: refusal,
  namedInForeignTenant: refusal,
});
const around = (
  admitted: string,
  refusal: string,
  rest: Record<string, string>,
) => ({
  positive: admitted,
  foreignClaim: NO_SCHOOL,
  beforeRevocation: admitted,
  afterRevocation: refusal,
  ...rest,
});

/**
 * A governed draft: the capability drafts. No security route decides for an
 * impersonated subject: the capability guard reads no grant for one, and the
 * actor resolution refuses one.
 */
const drafted = around(A1, NO_CAPABILITY, {
  shipped: NO_CAPABILITY,
  sibling: A2,
  impersonated: NO_SCHOOL,
});
/** A publication: only the named approver, never the drafter, never impersonated. */
const published = around(A1, '403', {
  shipped: '403',
  sibling: NOT_FOUND,
  impersonated: NO_SCHOOL,
  ownWork: '403',
  ...OTHER_RECORDS,
  ...ELSEWHERE('403'),
});
/** A governed read: the named approver (never impersonated) or a capability. */
const governedRead = (own: string, sibling: string) =>
  around(own, NO_CAPABILITY, {
    shipped: NO_CAPABILITY,
    sibling,
    impersonated: NO_SCHOOL,
    ...ELSEWHERE(NO_CAPABILITY),
  });
const namedRead = around('ADMIT:own', '403', {
  shipped: '403',
  sibling: 'ADMIT:sibling',
  impersonated: NO_SCHOOL,
  ...ELSEWHERE('403'),
});
const namedById = around(A1, '403', {
  shipped: '403',
  sibling: NOT_FOUND,
  impersonated: NO_SCHOOL,
  ...OTHER_RECORDS,
  ...ELSEWHERE('403'),
});
const versioned = {
  'draft.create': drafted,
  publish: published,
  'draft.read': governedRead('ADMIT:own,self', 'ADMIT:sibling'),
  'version.read': governedRead('ADMIT:own', 'ADMIT:sibling'),
  'in_force.read': governedRead('ADMIT:version 1', 'ADMIT:version 2'),
};
const under = (prefix: string, rows: Record<string, Record<string, string>>) =>
  Object.fromEntries(
    Object.entries(rows).map(([suffix, row]) => [`${prefix}${suffix}`, row]),
  );

const EXPECTED: Record<string, Record<string, string>> = {
  ...under('security.entry_procedure.', versioned),
  ...under('security.retention_policy.', versioned),
  'security.round.assignment.issue': around(A1, '403', {
    shipped: '403',
    sibling: A2,
    impersonated: NO_SCHOOL,
    ...ELSEWHERE('403'),
  }),
  'security.round.assignment.read': namedRead,
  'security.round.assignment.revoke': namedById,
  'security.round.assignment.reassign': namedById,
  'security.round.assignment.round_choices': around('ADMIT:own', '403', {
    shipped: '403',
    sibling: 'ADMIT:sibling',
    foreignClaim: NO_SCHOOL,
    impersonated: NO_SCHOOL,
    ...ELSEWHERE('403'),
  }),
  'security.round.assignment.officer_choices': around(
    'ADMIT:colleague,relief',
    '403',
    {
      shipped: '403',
      sibling: 'ADMIT:siblingColleague',
      foreignClaim: NO_SCHOOL,
      impersonated: NO_SCHOOL,
      ...ELSEWHERE('403'),
    },
  ),
  // The stored round grant alone admits, with or without the other sources.
  'security.round.school.read': {
    ...around('ADMIT:A1', NO_CAPABILITY, {
      shipped: 'ADMIT:A1',
      sibling: 'ADMIT:A2',
      impersonated: '403',
    }),
    foreignClaim: NO_CAPABILITY,
  },
  'security.round.school.record': {
    ...around(A1, '403', {
      shipped: A1,
      sibling: A2,
      impersonated: '403',
    }),
    foreignClaim: '403',
  },
  'audit.operation_evidence.publish': around(A1, '403', {
    shipped: '503',
    sibling: A2,
    impersonated: NO_SCHOOL,
    ownWork: '403',
    siblingRecord: '403',
    foreignRecord: '403',
    ...ELSEWHERE('403'),
  }),
  'audit.operation_evidence.read': namedRead,
  // FR-017: the one-step route writes for nobody; publication is from a draft.
  'facility.workorder_type.publish': {
    ...around('403', NO_CAPABILITY, {
      shipped: NO_CAPABILITY,
      sibling: '403',
      impersonated: NO_CAPABILITY,
    }),
    foreignClaim: NO_CAPABILITY,
  },
  'facility.workorder_type.draft.create': {
    ...drafted,
    foreignClaim: NO_CAPABILITY,
    impersonated: NO_CAPABILITY,
  },
  'facility.workorder_type.draft.read': {
    ...around('ADMIT:own', NO_CAPABILITY, {
      shipped: NO_CAPABILITY,
      sibling: 'ADMIT:sibling',
      impersonated: NO_CAPABILITY,
    }),
    foreignClaim: NO_CAPABILITY,
  },
  // The appointment source is faked here; who is named, at which school, is
  // proven in security-appointments.J132-J133.http.spec.ts.
  'facility.workorder_type.draft.publish': {
    ...around(A1, NO_CAPABILITY, {
      shipped: NO_CAPABILITY,
      sibling: NOT_FOUND,
      impersonated: NO_CAPABILITY,
      ownWork: '403',
      ...OTHER_RECORDS,
    }),
    foreignClaim: NO_CAPABILITY,
  },
  'facility.workorder_type.read': {
    ...around('ADMIT:own', NO_CAPABILITY, {
      shipped: NO_CAPABILITY,
      sibling: 'ADMIT:sibling',
      impersonated: NO_CAPABILITY,
    }),
    foreignClaim: NO_CAPABILITY,
  },
  'facility.workorder.read': {
    ...around('ADMIT:own', NO_CAPABILITY, {
      shipped: NO_CAPABILITY,
      sibling: 'ADMIT:sibling',
      impersonated: NO_CAPABILITY,
    }),
    foreignClaim: NO_CAPABILITY,
  },
  'facility.workorder.safety.record': around(A1, '403', {
    shipped: '503',
    sibling: NOT_FOUND,
    impersonated: NO_SCHOOL,
    ownWork: '403',
    ...OTHER_RECORDS,
  }),
  'facility.workorder.safety.read': {
    ...around('ADMIT:own', NO_CAPABILITY, {
      shipped: NO_CAPABILITY,
      sibling: NOT_FOUND,
      impersonated: NO_CAPABILITY,
      ...OTHER_RECORDS,
    }),
    foreignClaim: NO_CAPABILITY,
  },
};

/**
 * The scenarios of one security or evidence row. `positive` and `sibling` show
 * whose rows each caller reached; the targets name another school's record,
 * another tenant's record and the caller's own work.
 */
const prove: Prover = async (route) => {
  const operationId = operationOf(route);
  const row = CASES[operationId];
  if (!row) throw new Error(`${route.binding}: no security wave case`);
  const [controller, method] = SERVED[operationId];
  requireServed(route, controller, method);
  const fresh = (nomination: Nomination = 'own') => {
    const w = world(row.capable === true, nomination);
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
    shipped: await run(fresh('none'), 'me', 'own', true),
    positive: await run(fresh()),
    sibling: await run(fresh(), 'sibling'),
    foreignClaim: await run(fresh(), 'foreignClaim'),
    impersonated: await run(fresh(), 'impersonated'),
  };
  for (const target of row.targets ?? [])
    actual[target] = await run(fresh(), 'me', target);
  if (row.approver) {
    actual.namedElsewhere = await run(fresh('sibling'));
    actual.namedInForeignTenant = await run(fresh('foreignTenant'));
  }
  const w = fresh();
  actual.beforeRevocation = await run(w);
  w.revoke();
  actual.afterRevocation = await run(w);
  return { actual, expected: EXPECTED[operationId] };
};

/** Decided by the school-named approver or, without one, a capability grant. */
export const proveNamedApprover: Prover = prove;
/** The school-named round approver, inside the handler. */
export const proveRoundApprover: Prover = prove;
/** The school-named evidence collector, inside the handler. */
export const proveEvidenceCollector: Prover = prove;
/** No guard beyond sign-in: the stored round grant, inside the service. */
export const proveSecurityRoundSchool: Prover = prove;
/** The capability guard; its writes also ask the school appointment source. */
export const proveSecurityCapability: Prover = (route) => {
  requireGuard(route, SecurityOperationsCapabilityGuard);
  return prove(route);
};
