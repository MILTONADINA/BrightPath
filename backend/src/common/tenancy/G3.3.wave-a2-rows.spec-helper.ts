/**
 * INV-TENANCY-099: rows of the wiring wave a2 operations (academic programmes,
 * participation definitions). Each scenario
 * runs the real route guard and the real controller, service and named
 * approver check over doubles that apply the where the backend sends. Another
 * school's and another tenant's records are planted beside the caller's, so a
 * dropped school or tenant predicate changes the answer.
 */
import { HttpException, type Type } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../../approver-grants/approver-families';
import { ParticipationDefinitionController } from '../../analytics/participation-definition.controller';
import { ParticipationDefinitionLifecycleModule } from '../../analytics/participation-definition-lifecycle.module';
import { RolesGuard } from '../../auth/roles.guard';
import { AcademicProgrammeController } from '../../institution-rules/academic-programme.controller';
import { programmeDb } from '../../institution-rules/academic-programme.spec-helper';
import {
  INSTITUTION_RULES_CAPABILITY_KEY,
  InstitutionRulesCapabilityGuard,
} from '../../institution-rules/institution-rules-capability.guard';
import { InstitutionRulesModule } from '../../institution-rules/institution-rules.module';
import { compileWiring } from '../../institution-rules/wave-wiring.spec-helper';
import { memoryDb } from '../../locale-policy/locale-policy-memory-db.spec-helper';
import { INSTITUTION_RULES_CAPABILITY_GRANTS } from '../capabilities/institution-model-rules.capabilities';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  reflector,
  requireGuard,
  requireHandler,
  SESSION_ID,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const FOREIGN = '10000000-0000-4000-8000-000000000002';
const FOREIGN_SCHOOL = '20000000-0000-4000-8000-000000000003';
/** Record ids: the caller's school, the sibling school, the other tenant. */
export const IDS = {
  mine: '40000000-0000-4000-8000-00000000000a',
  sibling: '40000000-0000-4000-8000-00000000000b',
  foreign: '40000000-0000-4000-8000-00000000000c',
} as const;
type Whose = keyof typeof IDS;
/** Published definition versions have ids of their own, apart from drafts. */
const HELD_IDS: Readonly<Record<Whose, string>> = {
  mine: '50000000-0000-4000-8000-00000000000a',
  sibling: '50000000-0000-4000-8000-00000000000b',
  foreign: '50000000-0000-4000-8000-00000000000c',
};
const OWNERS: Readonly<Record<Whose, { tenant: string; school: string }>> = {
  mine: { tenant: TENANT, school: SCHOOL },
  sibling: { tenant: TENANT, school: SIBLING },
  // The other tenant's record carries the caller's school id: only the
  // tenant predicate keeps it out.
  foreign: { tenant: FOREIGN, school: SCHOOL },
};
const EVERY: readonly Whose[] = ['mine', 'sibling', 'foreign'];

const nameOf = (id: unknown): string =>
  EVERY.find((whose) => IDS[whose] === id || HELD_IDS[whose] === id) ?? 'new';
const schoolName = (id: unknown): string =>
  id === SCHOOL ? 'own-school' : 'OTHER-SCHOOL';
const listed = (rows: readonly { id?: unknown }[]): string =>
  `ADMIT:${rows.map((row) => nameOf(row.id)).join(',')}`;

interface Principal {
  sub: string;
  tenant_id: string;
  actorSub?: string;
  impersonationSessionId?: string;
}

export interface Call {
  /** The school the request names. */
  school: string;
  /** Which planted record the path names. */
  record: Whose;
  principal: Principal;
  /** The authority the route rests on is withdrawn before the request. */
  revoked: boolean;
  /** Publish or lift of a record the caller made. */
  ownWork: boolean;
}

export const BASE: Call = {
  school: SCHOOL,
  record: 'mine',
  principal: { sub: PERSON, tenant_id: TENANT },
  revoked: false,
  ownWork: false,
};
const IMPERSONATED: Principal = {
  ...BASE.principal,
  actorSub: ADMIN,
  impersonationSessionId: 'imp-1',
};
const SCENARIOS = {
  positive: {},
  siblingSchool: { school: SIBLING },
  foreignTenant: { principal: { sub: PERSON, tenant_id: FOREIGN } },
  impersonated: { principal: IMPERSONATED },
  afterRevocation: { revoked: true },
} satisfies Record<string, Partial<Call>>;
/** Routes that name one record also try another school's and tenant's. */
const RECORD_SCENARIOS = {
  siblingRecord: { record: 'sibling' },
  foreignRecord: { record: 'foreign' },
} satisfies Record<string, Partial<Call>>;
const APPROVAL_SCENARIOS = {
  ...RECORD_SCENARIOS,
  unnamedPerson: { principal: { sub: OTHER, tenant_id: TENANT } },
  ownWork: { ownWork: true },
} satisfies Record<string, Partial<Call>>;

async function answer(run: () => Promise<string>): Promise<string> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof DomainException)
      return `${error.getStatus()} ${error.code}`;
    if (!(error instanceof HttpException)) throw error;
    const body = error.getResponse();
    const code =
      typeof body === 'object' && 'code' in body ? String(body.code) : '';
    return `${error.getStatus()} ${code}`.trim();
  }
}

async function scenarios(
  extra: Readonly<Record<string, Partial<Call>>>,
  run: (call: Call) => Promise<string>,
): Promise<Record<string, string>> {
  const actual: Record<string, string> = {};
  for (const [name, change] of Object.entries({ ...SCENARIOS, ...extra }))
    actual[name] = await answer(() => run({ ...BASE, ...change }));
  return actual;
}

/**
 * The school's approvers for one family: the publisher and the drafter. Each
 * holds access_grants rows only: a nomination and a live staff role grant at the
 * school (the grant makes them a member). No user_roles row exists.
 */
export function approversOf(family: string, call: Call) {
  const approvers = world();
  approvers.db.user_roles.rows.splice(0);
  // The default world grant already makes ADMIN a school administrator.
  approvers.seed({ principal_id: PERSON, role: 'teacher' });
  approvers.db.organizations.rows.push({
    id: FOREIGN_SCHOOL,
    tenant_id: FOREIGN,
    type: 'school',
    is_active: true,
  });
  for (const principal_id of [PERSON, ADMIN]) {
    const nomination = approvers.nominated({
      principal_id,
      operations: [approverOperation(family)],
    });
    if (call.revoked)
      approvers.db.access_grant_revocations.rows.push({
        grant_id: nomination.id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
  }
  return approvers;
}

function withTransaction(tables: Record<string, unknown>) {
  const database: Record<string, unknown> = {
    ...tables,
    $transaction: (work: (tx: object) => Promise<unknown>) => work(database),
  };
  return database;
}

/** The real controller, built by the feature module for this principal. */
async function controllerOf<T>(
  module: Type<object>,
  controller: Type<T>,
  database: object,
  principal: Principal,
): Promise<T> {
  const wiring = await compileWiring(module, database);
  return wiring.resolve(controller, principal);
}

const keyed = (call: Call) => ({
  user: { ...call.principal, sessionId: SESSION_ID },
  headers: { 'idempotency-key': 'intent-row-0001' },
});

const authored = (call: Call) => (call.ownWork ? call.principal.sub : ADMIN);

// ------------------------------------------------------- academic programmes
const DEPARTMENT: Readonly<Record<Whose, string>> = {
  mine: 'd0000000-0000-4000-8000-00000000000a',
  sibling: 'd0000000-0000-4000-8000-00000000000b',
  foreign: 'd0000000-0000-4000-8000-00000000000c',
};

export async function programmeDatabase(call: Call) {
  const content = {
    name: 'Programme',
    program_type: 'degree',
    duration_years: '3.0',
    total_credits: 360,
    description: null,
    requirements: null,
  };
  const programmes = await programmeDb({
    organizations: [],
    faculties: EVERY.map((whose) => ({
      id: `faculty-${whose}`,
      tenant_id: OWNERS[whose].tenant,
      organization_id: OWNERS[whose].school,
    })),
    academic_departments: EVERY.map((whose) => ({
      id: DEPARTMENT[whose],
      tenant_id: OWNERS[whose].tenant,
      faculty_id: `faculty-${whose}`,
    })),
    academic_programs: EVERY.map((whose) => ({
      id: IDS[whose],
      ...content,
      tenant_id: OWNERS[whose].tenant,
      department_id: DEPARTMENT[whose],
      code: `CODE-${whose}`,
      is_active: true,
    })),
    academic_programme_drafts: EVERY.map((whose) => ({
      id: IDS[whose],
      ...content,
      tenant_id: OWNERS[whose].tenant,
      organization_id: OWNERS[whose].school,
      programme_id: randomUUID(),
      department_id: DEPARTMENT.mine,
      code: `NEW-${whose}`,
      is_offered: true,
      base_version: 0,
      effective_from: new Date('2026-01-01T00:00:00Z'),
      drafted_by: authored(call),
    })),
    academic_programme_versions: [],
  });
  const approvers = approversOf('institution.programme', call);
  // STRUCT-PROG-006: the stored named grants of draft and publish.
  for (const capability of [
    'academic.programme.draft',
    'academic.programme.publish',
  ]) {
    const grant = approvers.seed({
      principal_id: PERSON,
      role: null,
      operations: [capability],
    });
    if (call.revoked)
      approvers.db.access_grant_revocations.rows.push({
        grant_id: grant.id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
  }
  const memory = memoryDb();
  return withTransaction({
    ...programmes.client,
    ...approvers.db,
    audit_facts: memory.db.audit_facts,
    // The second factor proof; every other raw read is the world's own.
    $queryRaw: async (...query: unknown[]) => {
      if (JSON.stringify(query[0]).includes('mfa_factors'))
        return [
          {
            factor_id: 'f',
            elevated_at: new Date(),
            principal_epoch: 0,
            has_verified_factor: true,
          },
        ];
      return (
        approvers.db.$queryRaw as (...args: unknown[]) => Promise<unknown>
      )(...query);
    },
  });
}

/** The grant door of draft and publish; the capability guard of the reads. */
async function programmeScope(route: CompiledRoute, call: Call, bound = true) {
  const req = keyed(call) as ReturnType<typeof keyed> & {
    institutionRulesScope?: { tenantId: string; organizationIds: string[] };
  };
  if (['draft', 'publish'].includes(route.handler.name)) {
    const db = await programmeDatabase(call);
    // The rows the request snapshot reads about the caller.
    const roles = await fromModule(RolesGuard, {
      ...db,
      profiles: {
        ...(db.profiles as object),
        findUnique: () =>
          Promise.resolve({
            id: PERSON,
            tenant_id: call.principal.tenant_id,
            organization_id:
              call.principal.tenant_id === TENANT ? SCHOOL : FOREIGN_SCHOOL,
            status: 'active',
            updated_at: new Date(0),
            must_change_password: false,
          }),
      },
      tenants: {
        findUnique: () =>
          Promise.resolve({ status: 'active', is_active: true }),
      },
      tenant_security_settings: { findUnique: () => Promise.resolve(null) },
      public_users: { findFirst: () => Promise.resolve(null) },
      user_sessions: { findMany: () => Promise.resolve([]) },
    });
    await roles.canActivate(routeContext(route, req));
    return req;
  }
  const capability = reflector.get<string>(
    INSTITUTION_RULES_CAPABILITY_KEY,
    route.handler,
  );
  const source = {
    grantsFor: (tenantId: string, actorId: string) =>
      Promise.resolve(
        tenantId === TENANT && actorId === PERSON && !call.revoked
          ? [{ capability, organization_id: SCHOOL }]
          : [],
      ),
  };
  const guard = await fromModule(
    InstitutionRulesCapabilityGuard,
    {},
    bound
      ? [{ provide: INSTITUTION_RULES_CAPABILITY_GRANTS, useValue: source }]
      : [],
  );
  await guard.canActivate(routeContext(route, req));
  return req;
}

const PROGRAMME_METHODS = ['draft', 'publish', 'drafts', 'list'] as const;

async function runProgramme(route: CompiledRoute, call: Call) {
  const req = await programmeScope(route, call);
  const programmes = await controllerOf(
    InstitutionRulesModule,
    AcademicProgrammeController,
    await programmeDatabase(call),
    call.principal,
  );
  const school = { organization_id: call.school };
  switch (route.handler.name) {
    case 'draft': {
      const row = await programmes.draft(req, {
        ...school,
        department_id: DEPARTMENT[call.record],
        code: 'BSC-ROW',
        name: 'Programme',
        program_type: 'degree',
        duration_years: '3.0',
        total_credits: 360,
        is_offered: true,
        effective_from: '2026-01-01T00:00:00Z',
        base_version: 0,
        reason: 'synthetic test record',
      });
      return `ADMIT:${schoolName(row.organization_id)}`;
    }
    case 'publish': {
      const version = await programmes.publish(req, IDS[call.record], school);
      return `ADMIT:version-${version.version_no}`;
    }
    case 'drafts':
      return listed((await programmes.drafts(req, school)).items);
    default:
      return listed((await programmes.list(req, school)).items);
  }
}

/**
 * Draft and publish: the real RolesGuard grant door over stored access_grants
 * rows, the acting school, and (publish) the school-named approver. The draft
 * list and list keep the capability guard, whose shipped source grants nothing:
 * their positive answers come through a test source bound to its port.
 * Draft and publish moved to the grant door (J084): no accepted review on
 * file; ledger BM-402.
 */
export const proveWaveProgramme: Prover = async (route) => {
  requireHandler(route, AcademicProgrammeController, ...PROGRAMME_METHODS);
  const method = route.handler.name as (typeof PROGRAMME_METHODS)[number];
  const approval = method === 'publish';
  const door = approval || method === 'draft';
  requireGuard(route, door ? RolesGuard : InstitutionRulesCapabilityGuard);
  const extra = approval
    ? APPROVAL_SCENARIOS
    : method === 'draft'
      ? RECORD_SCENARIOS
      : {};
  const actual = await scenarios(extra, (call) => runProgramme(route, call));
  // The grant door answers without a code; another school is not acting.
  const shut = '403';
  const elsewhere = '403 ACADEMIC_PROGRAMME_NOT_ACTING_SCHOOL';
  if (door) {
    const gone = approval
      ? '404 ACADEMIC_PROGRAMME_DRAFT_NOT_FOUND'
      : '404 ACADEMIC_PROGRAMME_DEPARTMENT_NOT_FOUND';
    const expected: Record<string, string> = {
      positive: approval ? 'ADMIT:version-1' : 'ADMIT:own-school',
      siblingSchool: elsewhere,
      foreignTenant: shut,
      impersonated: shut,
      afterRevocation: shut,
      siblingRecord: gone,
      foreignRecord: gone,
    };
    if (approval)
      Object.assign(expected, {
        unnamedPerson: shut,
        ownWork: '403 ACADEMIC_PROGRAMME_SELF_PUBLISH_REFUSED',
      });
    return { actual, expected };
  }
  actual.productionSource = await answer(async () => {
    await programmeScope(route, BASE, false);
    return 'ADMIT';
  });
  const own = 'ADMIT:mine';
  const refused = `403 ${ErrorCode.INSTITUTION_RULES_CAPABILITY_REQUIRED}`;
  return {
    actual,
    expected: {
      productionSource: refused,
      positive: own,
      siblingSchool: '404',
      foreignTenant: refused,
      impersonated: own,
      afterRevocation: refused,
    },
  };
};

// --------------------------------------------------- participation definitions
export function participationDatabase(call: Call) {
  const memory = memoryDb({
    participation_definition_drafts: [
      ['tenant_id', 'organization_id', 'intent_id'],
    ],
  });
  for (const whose of EVERY) {
    const owned = {
      tenant_id: OWNERS[whose].tenant,
      organization_id: OWNERS[whose].school,
    };
    memory.rowsOf('participation_definition_drafts').push({
      id: IDS[whose],
      ...owned,
      intent_id: `seed-${whose}`,
      created_by: authored(call),
      code: `count-${whose}`,
      inputs: ['materials_opened'],
      window_days: 7,
      formula_ref: 'raw_count_sum',
      permitted_use: 'school review',
      effective_from: new Date('2027-01-01T00:00:00Z'),
      effective_to: null,
      base_definition_id: null,
      reason: 'proposal',
      evidence_ref: 'record-1',
      evidence_provenance: 'minutes',
      created_at: new Date('2026-12-01T00:00:00Z'),
    });
    memory.rowsOf('participation_indicator_definitions').push({
      id: HELD_IDS[whose],
      ...owned,
      code: `held-${whose}`,
      version_no: 1,
      inputs: ['materials_opened'],
      window_days: 7,
      formula_ref: 'raw_count_sum',
      permitted_use: 'school review',
      approved_by: ADMIN,
      effective_from: new Date('2027-01-01T00:00:00Z'),
      effective_to: null,
      created_at: new Date('2026-12-01T00:00:00Z'),
    });
  }
  memory
    .rowsOf('schools')
    .push(
      { tenant_id: TENANT, organization_id: SCHOOL },
      { tenant_id: TENANT, organization_id: SIBLING },
      { tenant_id: FOREIGN, organization_id: FOREIGN_SCHOOL },
    );
  const approvers = approversOf('analytics.participation_definition', call);
  const tables = Object.fromEntries(
    [
      'participation_definition_drafts',
      'participation_definition_publications',
      'participation_indicator_definitions',
      'schools',
      'audit_facts',
    ].map((name): [string, unknown] => [name, memory.db[name]]),
  );
  return withTransaction({ ...approvers.db, ...tables });
}

const DEFINITION_METHODS = [
  'draft',
  'publish',
  'listDrafts',
  'listVersions',
] as const;

async function runDefinition(route: CompiledRoute, call: Call) {
  const definitions = await controllerOf(
    ParticipationDefinitionLifecycleModule,
    ParticipationDefinitionController,
    participationDatabase(call),
    call.principal,
  );
  const req = keyed(call);
  const query = { schoolId: call.school };
  const evidence = {
    intent_id: randomUUID(),
    reason: 'reviewed',
    evidence_ref: 'review-1',
    evidence_provenance: 'school reviewer record',
  };
  switch (route.handler.name) {
    case 'draft': {
      const created = await definitions.draft(
        query,
        {
          ...evidence,
          code: 'row-count',
          inputs: ['materials_opened'],
          window_days: 7,
          formula_ref: 'raw_count_sum',
          permitted_use: 'school review',
          effective_from: '2027-01-01T00:00:00Z',
        },
        req,
      );
      return created.draftId ? 'ADMIT:drafted' : 'ADMIT:nothing';
    }
    case 'publish': {
      const version = await definitions.publish(
        IDS[call.record],
        query,
        evidence,
        req,
      );
      return `ADMIT:${nameOf(version.definitionId)}`;
    }
    case 'listDrafts': {
      const page = await definitions.listDrafts(query, req);
      return listed(page.data.map((row) => ({ id: row.draftId })));
    }
    default: {
      const page = await definitions.listVersions(query, req);
      return listed(page.data.map((row) => ({ id: row.definitionId })));
    }
  }
}

/**
 * The session's tenant, the school looked up inside it, and the school-named
 * approver in every method (asked again on the publishing transaction). No
 * role or capability admits, and an impersonated session is never named.
 */
export const proveWaveDefinition: Prover = async (route) => {
  requireHandler(
    route,
    ParticipationDefinitionController,
    ...DEFINITION_METHODS,
  );
  const method = route.handler.name as (typeof DEFINITION_METHODS)[number];
  const approval = method === 'publish';
  const actual = await scenarios(approval ? APPROVAL_SCENARIOS : {}, (call) =>
    runDefinition(route, call),
  );
  const own = {
    draft: 'ADMIT:drafted',
    publish: 'ADMIT:mine',
    listDrafts: 'ADMIT:mine',
    listVersions: 'ADMIT:mine',
  }[method];
  const noSchool = '404 INDICATOR.DEFINITION.SCHOOL_NOT_FOUND';
  const unnamed = '403 INDICATOR.DEFINITION.APPROVER_NOT_NAMED';
  const notYou = '403 INDICATOR.DEFINITION.APPROVER_REQUIRED';
  const expected: Record<string, string> = {
    positive: own,
    siblingSchool: unnamed,
    foreignTenant: noSchool,
    impersonated: notYou,
    afterRevocation: unnamed,
  };
  if (approval)
    Object.assign(expected, {
      siblingRecord: '404 INDICATOR.DEFINITION.NOT_FOUND',
      foreignRecord: '404 INDICATOR.DEFINITION.NOT_FOUND',
      unnamedPerson: notYou,
      ownWork: '403 INDICATOR.DEFINITION.SELF_APPROVAL',
    });
  return { actual, expected };
};
