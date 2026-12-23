/**
 * INV-TENANCY-099: the report-card delivery rows of wiring wave b, and its two
 * routes that refuse everyone until counsel decides a retention basis.
 *
 * Delivery: the real RolesGuard (school scope from live user_roles rows), then
 * the route's handler on the real services. No role holds these operations
 * (`shippedRoles`) and nothing is admitted (`shippedAdmission`): the positive
 * path grants one role to the guard's role list and holds ONLY the admission
 * predicate open. Every store row has a sibling school's and another tenant's
 * twin, so a dropped school or tenant predicate changes the answer.
 */
import type { Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { OfflineBoundariesController } from '../../offline/offline-boundaries.controller';
import { OfflineBoundariesHelper } from '../../offline/offline-boundaries.helper';
import * as governance from '../../record-boundaries/report-cards/report-card-delivery-governance.helper';
import { ReportCardDeliveryDraftController } from '../../record-boundaries/report-cards/report-card-delivery-draft.controller';
import { ReportCardDeliveryLifecycleService } from '../../record-boundaries/report-cards/report-card-delivery-lifecycle.service';
import { ReportCardDeliveryObservationController } from '../../record-boundaries/report-cards/report-card-delivery-observation.controller';
import { ReportCardDeliveryPolicyController } from '../../record-boundaries/report-cards/report-card-delivery-policy.controller';
import { ReportCardDeliveryReadService } from '../../record-boundaries/report-cards/report-card-delivery-read.service';
import { deliveryStore } from '../../record-boundaries/report-cards/report-card-delivery-store.spec-helper';
import { SyncRetainedReportController } from '../../sync/sync-retained-report.controller';
import { SyncRetainedReportService } from '../../sync/sync-retained-report.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { ErrorCode } from '../errors/error-codes';
import {
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  grantWorld,
  IMPERSONATED,
  liveSnapshotPrisma,
  outcome,
  requireGuard,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

type Rec = Record<string, unknown>;

const COLLEAGUE = '00000000-0000-4000-8000-00000000c011';
const SIBLING = '00000000-0000-4000-8000-00000000c0a2';
const id = (n: number) =>
  `00000000-0000-4000-8000-0000000d${String(n).padStart(4, '0')}`;
const OWN = id(1);
const SIBLING_ROW = id(2);
const FOREIGN_ROW = id(3);
const SELF_ROW = id(4);
const INTENT = id(200);
const NAMES: Readonly<Record<string, string>> = {
  [OWN]: 'own',
  [SIBLING_ROW]: 'sibling',
  [FOREIGN_ROW]: 'foreign',
};
const SCOPES: readonly (readonly [string, Rec])[] = [
  [OWN, { tenant_id: TENANT_A, organization_id: LEAF_A1 }],
  [SIBLING_ROW, { tenant_id: TENANT_A, organization_id: LEAF_A2 }],
  [FOREIGN_ROW, { tenant_id: TENANT_B, organization_id: LEAF_A1 }],
];
const AFTER = '2099-01-01T00:00:00.000Z';
const ROLE = 'principal';

type Who = 'me' | 'sibling' | 'foreignTenant' | 'impersonated';
type Target = 'own' | 'siblingRecord' | 'foreignRecord' | 'ownWork';
const TARGET_ID: Record<Target, string> = {
  own: OWN,
  siblingRecord: SIBLING_ROW,
  foreignRecord: FOREIGN_ROW,
  ownWork: SELF_ROW,
};
type Store = ReturnType<typeof deliveryStore>;

/** The route must still be served by the handler this row proves. */
function requireServed(
  route: CompiledRoute,
  controller: Type<object>,
  method: string,
): void {
  if (route.controller !== controller || route.handler.name !== method)
    throw new Error(`${route.binding}: the proven handler no longer serves it`);
}

/** One client per row: a database double is heavy, its rows are reseeded. */
function world(store: Store, seed: (rows: Record<string, Rec[]>) => void) {
  const rows: Record<string, Rec[]> = {
    issues: [],
    links: [],
    deliveries: [],
    audits: [],
    policies: [],
    drafts: [],
    schools: SCOPES.slice(0, 2).map(([, scope]) => ({
      tenant_id: scope.tenant_id,
      id: scope.organization_id,
      type: 'school',
    })),
  };
  seed(rows);
  for (const [name, table] of Object.entries(store))
    if (Array.isArray(table)) table.splice(0, table.length, ...rows[name]);
  const roles: Rec[] = [
    {
      user_id: PRINCIPAL_A1,
      tenant_id: TENANT_A,
      role: ROLE,
      organization_id: LEAF_A1,
    },
    {
      user_id: SIBLING,
      tenant_id: TENANT_A,
      role: ROLE,
      organization_id: LEAF_A2,
    },
  ];
  const named = new Set([
    `${LEAF_A1}:${PRINCIPAL_A1}`,
    `${LEAF_A2}:${SIBLING}`,
  ]);
  return { store, roles, named };
}
type World = ReturnType<typeof world>;

interface Case {
  readonly controller: Type<object>;
  readonly method: string;
  readonly seed: (rows: Record<string, Rec[]>) => void;
  /** The handler arguments after the request. */
  readonly args: (target: Target) => unknown[];
  readonly label: (result: unknown, store: Store) => string;
  readonly targets: readonly Target[];
  /** The write also asks the school-named approver. */
  readonly approver?: true;
}

const listed = (result: unknown) =>
  (result as { items: { id: string }[] }).items
    .map((row) => NAMES[row.id] ?? row.id)
    .sort()
    .join(',');
const written =
  (key: 'drafts' | 'policies' | 'deliveries') =>
  (_result: unknown, store: Store) => {
    const row = store[key].at(-1) as Rec;
    const tenant = row.tenant_id === TENANT_A ? 'A' : 'B';
    const school = row.organization_id === LEAF_A1 ? 'A1' : 'A2';
    return `${tenant}:${school}`;
  };

const words = {
  reason: 'Channel review',
  evidence: 'Minute 4',
  provenance: 'Delivery desk',
};
const scoped = (row: (rowId: string) => Rec): Rec[] =>
  SCOPES.map(([rowId, scope]) => ({ id: rowId, ...scope, ...row(rowId) }));
const draft = (preparedBy: string) => ({
  channels: ['email'],
  recipient_relationships: ['guardian'],
  effective_from: new Date(AFTER),
  effective_to: null,
  prepared_by: preparedBy,
  prepared_at: new Date(0),
});
const issue = (issuedBy: string) => ({
  student_id: COLLEAGUE,
  issued_by: issuedBy,
  publication_state: 'PUBLISHED',
  supersedes_id: null,
});
const BY_ID: readonly Target[] = ['siblingRecord', 'foreignRecord'];

const CASES: Readonly<Record<string, Case>> = {
  'reportcard.delivery.policy.draft.create': {
    controller: ReportCardDeliveryDraftController,
    method: 'prepare',
    // Another school and tenant already used this intent id.
    seed: (rows) => {
      rows.drafts = scoped(() => ({
        intent_id: INTENT,
        intent_digest: 'another-request',
        ...draft(COLLEAGUE),
      })).slice(1);
    },
    args: () => [
      {
        intent_id: INTENT,
        channels: ['email'],
        recipient_relationships: ['guardian'],
        effective_from: AFTER,
        ...words,
      },
    ],
    label: written('drafts'),
    targets: [],
  },
  'reportcard.delivery.policy.draft.read': {
    controller: ReportCardDeliveryDraftController,
    method: 'drafts',
    seed: (rows) => {
      rows.drafts = scoped(() => draft(COLLEAGUE));
    },
    args: () => [{}],
    label: listed,
    targets: [],
  },
  'reportcard.delivery.policy.publish': {
    controller: ReportCardDeliveryPolicyController,
    method: 'publish',
    seed: (rows) => {
      rows.drafts = [
        ...scoped(() => draft(COLLEAGUE)),
        {
          id: SELF_ROW,
          tenant_id: TENANT_A,
          organization_id: LEAF_A1,
          ...draft(PRINCIPAL_A1),
        },
      ];
    },
    args: (target) => [
      {
        intent_id: INTENT,
        draft_id: TARGET_ID[target],
        base_version: 0,
        ...words,
      },
    ],
    label: written('policies'),
    targets: [...BY_ID, 'ownWork'],
    approver: true,
  },
  'reportcard.delivery.policy.version.read': {
    controller: ReportCardDeliveryPolicyController,
    method: 'versions',
    seed: (rows) => {
      rows.policies = SCOPES.map(([rowId, scope], at) => ({
        id: rowId,
        ...scope,
        ...draft(COLLEAGUE),
        published_by: COLLEAGUE,
        version_no: at + 1,
      }));
    },
    args: () => [{}],
    label: listed,
    targets: [],
  },
  'reportcard.delivery.observation.record': {
    controller: ReportCardDeliveryObservationController,
    method: 'observe',
    seed: (rows) => {
      rows.issues = [
        ...scoped(() => issue(COLLEAGUE)),
        {
          id: SELF_ROW,
          tenant_id: TENANT_A,
          organization_id: LEAF_A1,
          ...issue(PRINCIPAL_A1),
        },
      ];
      rows.links = [
        {
          tenant_id: TENANT_A,
          student_id: COLLEAGUE,
          guardian_id: id(300),
          relationship: 'guardian',
          guardians: { tenant_id: TENANT_A, user_id: id(301) },
        },
      ];
      rows.policies = SCOPES.slice(0, 2).map(([rowId, scope]) => ({
        id: rowId,
        ...scope,
        ...draft(COLLEAGUE),
        effective_from: new Date(0),
        published_by: COLLEAGUE,
        version_no: 1,
      }));
    },
    args: (target) => [
      {
        intent_id: INTENT,
        issue_id: TARGET_ID[target],
        recipient_guardian_id: id(300),
        channel: 'email',
        state: 'PENDING',
        ...words,
      },
    ],
    label: written('deliveries'),
    targets: [...BY_ID, 'ownWork'],
    approver: true,
  },
  'reportcard.delivery.observation.read': {
    controller: ReportCardDeliveryObservationController,
    method: 'observations',
    seed: (rows) => {
      rows.issues = scoped(() => issue(COLLEAGUE));
      // One issue id, three scopes of observations: only the caller's answer.
      rows.deliveries = scoped(() => ({
        issue_id: OWN,
        channel: 'email',
        state: 'PENDING',
        failure_code: null,
        recorded_at: new Date(0),
      }));
    },
    args: (target) => [{ issue_id: TARGET_ID[target] }],
    label: listed,
    targets: BY_ID,
  },
};

const reflector = new Reflector();
/** The shipped role lists are empty: this is the only thing a test role changes. */
const withTestRole = Object.assign(new Reflector(), {
  getAllAndOverride: (
    key: string,
    targets: Parameters<Reflector['getAll']>[1],
  ): unknown =>
    key === ROLES_KEY ? [ROLE] : reflector.getAllAndOverride(key, targets),
});

async function call(
  route: CompiledRoute,
  row: Case,
  w: World,
  who: Who,
  target: Target,
  shippedRoles = false,
): Promise<string> {
  const sessions = liveSnapshotPrisma(TENANT_A, {
    user_roles: table(w.roles, []),
    organizations: grantWorld().prisma.organizations,
    schools: table([], []),
  });
  const guard = await fromModule(
    RolesGuard,
    sessions,
    shippedRoles ? [] : [{ provide: Reflector, useValue: withTestRole }],
  );
  const controller = await fromModule(row.controller, w.store.db, [
    ReportCardDeliveryLifecycleService,
    ReportCardDeliveryReadService,
    {
      provide: governance.REPORT_CARD_DELIVERY_APPROVERS,
      useValue: {
        isNamedApprover: (school: string, _family: string, person: string) =>
          Promise.resolve(w.named.has(`${school}:${person}`)),
      },
    },
  ]);
  const extra: Extra =
    who === 'impersonated'
      ? IMPERSONATED
      : who === 'sibling'
        ? { user: { sub: SIBLING, tenant_id: TENANT_A, sessionId: SESSION_ID } }
        : who === 'foreignTenant'
          ? {
              user: {
                sub: PRINCIPAL_A1,
                tenant_id: TENANT_B,
                sessionId: SESSION_ID,
              },
            }
          : {};
  const request = sessionRequest(route, extra);
  let result: unknown;
  return outcome(
    async () => {
      await guard.canActivate(routeContext(route, request));
      result = await route.handler.call(
        controller,
        request,
        ...row.args(target),
      );
    },
    () => `ADMIT:${row.label(result, w.store)}`,
  );
}

const DISABLED = `404 ${ErrorCode.RELEASE_OPERATION_DISABLED}`;

const NOT_FOUND = '404 RECORD_BOUNDARY.RECORD.NOT_FOUND';
const A1 = 'ADMIT:A:A1';

/** Admitted at A1, refused once the caller's role row is gone. */
const held = (admitted: string, rest: Record<string, string>) => ({
  positive: admitted,
  foreignTenant: NOT_FOUND,
  // RolesGuard reads `sub` only: it decides for the impersonated subject.
  impersonated: admitted,
  beforeRevocation: admitted,
  afterRevocation: '403',
  ...rest,
});
const OTHER_RECORDS = {
  siblingRecord: NOT_FOUND,
  foreignRecord: NOT_FOUND,
};
const listedRows = held('ADMIT:own', { sibling: 'ADMIT:sibling' });
const decided = held(A1, {
  sibling: NOT_FOUND,
  ownWork: '403',
  notNamed: '403',
  ...OTHER_RECORDS,
});

const EXPECTED: Record<string, Record<string, string>> = {
  // The sibling school already holds this intent id for another request.
  'reportcard.delivery.policy.draft.create': held(A1, {
    sibling: '409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  }),
  'reportcard.delivery.policy.draft.read': listedRows,
  'reportcard.delivery.policy.publish': decided,
  'reportcard.delivery.policy.version.read': listedRows,
  'reportcard.delivery.observation.record': decided,
  'reportcard.delivery.observation.read': held('ADMIT:own', {
    sibling: NOT_FOUND,
    ...OTHER_RECORDS,
  }),
};

/** The scenarios of one delivery row. */
export const proveReportCardDelivery: Prover = async (route) => {
  const operationId = RELEASE_CATALOGUE_ENTRIES.find(
    (entry) => entry.binding === route.binding,
  )?.catalogue_operation_id;
  const row = operationId ? CASES[operationId] : undefined;
  if (!operationId || !row)
    throw new Error(`${route.binding}: no delivery case`);
  requireGuard(route, RolesGuard);
  requireServed(route, row.controller, row.method);
  const store = deliveryStore();
  const fresh = () => world(store, row.seed);
  const run = (w: World, who: Who = 'me', target: Target = 'own') =>
    call(route, row, w, who, target);
  const actual: Record<string, string> = {
    shippedRoles: await call(route, row, fresh(), 'me', 'own', true),
    shippedAdmission: await run(fresh()),
  };
  const open = jest
    .spyOn(governance, 'isReportCardDeliveryLifecycleAdmitted')
    .mockReturnValue(true);
  try {
    actual.positive = await run(fresh());
    actual.sibling = await run(fresh(), 'sibling');
    actual.foreignTenant = await run(fresh(), 'foreignTenant');
    actual.impersonated = await run(fresh(), 'impersonated');
    for (const target of row.targets)
      actual[target] = await run(fresh(), 'me', target);
    if (row.approver) {
      const unnamed = fresh();
      unnamed.named.delete(`${LEAF_A1}:${PRINCIPAL_A1}`);
      actual.notNamed = await run(unnamed);
    }
    const w = fresh();
    actual.beforeRevocation = await run(w);
    w.roles.splice(0, 1);
    actual.afterRevocation = await run(w);
    expect(open).toHaveBeenCalled();
  } finally {
    open.mockRestore();
  }
  return {
    actual,
    expected: {
      shippedRoles: '403',
      shippedAdmission: DISABLED,
      ...EXPECTED[operationId],
    },
  };
};

/**
 * The two routes that refuse everyone: the handler answers before any read or
 * write (the double holds no table, so a query would throw), whoever asks.
 */
function refusesEveryone(controller: Type<object>, method: string): Prover {
  return async (route) => {
    requireServed(route, controller, method);
    const built = await fromModule(controller, {}, [
      OfflineBoundariesHelper,
      SyncRetainedReportService,
    ]);
    const answer = () => outcome(() => route.handler.call(built));
    return {
      actual: { anyCaller: await answer(), again: await answer() },
      expected: { anyCaller: DISABLED, again: DISABLED },
    };
  };
}

export const proveBoundaryPublicationRefusal = refusesEveryone(
  OfflineBoundariesController,
  'publish',
);
export const proveRetainedReportRefusal = refusesEveryone(
  SyncRetainedReportController,
  'create',
);
