/**
 * INV-TENANCY-099: rows of the wiring wave a2 operations (legal holds, subject
 * catalogue, academic programmes, participation definitions). Each scenario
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
import { ROLES_KEY } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { BillingModule } from '../../billing/billing.module';
import { SubjectCatalogueController } from '../../billing/subject-catalogue.controller';
import { catalogueDb } from '../../billing/subject-catalogue.spec-helper';
import { AcademicProgrammeController } from '../../institution-rules/academic-programme.controller';
import { programmeDb } from '../../institution-rules/academic-programme.spec-helper';
import {
  INSTITUTION_RULES_CAPABILITY_KEY,
  InstitutionRulesCapabilityGuard,
} from '../../institution-rules/institution-rules-capability.guard';
import { InstitutionRulesModule } from '../../institution-rules/institution-rules.module';
import { compileWiring } from '../../institution-rules/wave-wiring.spec-helper';
import { LocalePolicyCapabilityGuard } from '../../locale-policy/locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from '../../locale-policy/locale-policy-capability.service';
import { LocalePolicyLegalHoldController } from '../../locale-policy/locale-policy-legal-hold.controller';
import { LocalePolicyLifecycleModule } from '../../locale-policy/locale-policy-lifecycle.module';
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
  liveSnapshotPrisma,
  reflector,
  requireGuard,
  requireHandler,
  SESSION_ID,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const FOREIGN = '10000000-0000-4000-8000-000000000002';
const FOREIGN_SCHOOL = '20000000-0000-4000-8000-000000000003';
/** Record ids: the caller's school, the sibling school, the other tenant. */
const IDS = {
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
const tenantName = (id: unknown): string =>
  id === TENANT ? 'own-tenant' : 'OTHER-TENANT';
const listed = (rows: readonly { id?: unknown }[]): string =>
  `ADMIT:${rows.map((row) => nameOf(row.id)).join(',')}`;

interface Principal {
  sub: string;
  tenant_id: string;
  actorSub?: string;
  impersonationSessionId?: string;
}

interface Call {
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

const BASE: Call = {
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

/** The school's approvers for one family: the publisher and the drafter. */
function approversOf(family: string, call: Call) {
  const approvers = world();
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

// ---------------------------------------------------------------- legal holds
const HOLD_WRITES = ['draft', 'publish', 'lift'] as const;
const HOLD_METHODS = [...HOLD_WRITES, 'list', 'drafts'] as const;

function legalHoldDatabase(call: Call) {
  const memory = memoryDb({ locale_policy_effect_intents: [['intent_id']] });
  for (const whose of EVERY) {
    const owned = {
      tenant_id: OWNERS[whose].tenant,
      organization_id: OWNERS[whose].school,
    };
    const fact = {
      id: IDS[whose],
      ...owned,
      subject_ref: OTHER,
      ground: 'synthetic ground',
      authority: 'synthetic authority',
      expires_at: null,
      created_at: new Date('2026-12-01T00:00:00Z'),
    };
    memory.rowsOf('privacy_legal_hold_drafts').push({
      ...fact,
      supersedes_hold_id: null,
      reason: 'synthetic test record',
      drafted_by: authored(call),
    });
    memory.rowsOf('privacy_legal_holds').push({
      ...fact,
      released_at: null,
      created_by: authored(call),
    });
  }
  const approvers = approversOf('privacy.legal_hold', call);
  const tables = Object.fromEntries(
    [
      'privacy_legal_hold_drafts',
      'privacy_legal_hold_publications',
      'privacy_legal_hold_lifts',
      'privacy_legal_holds',
      'locale_policy_effect_intents',
      'audit_facts',
    ].map((name): [string, unknown] => [name, memory.db[name]]),
  );
  return withTransaction({ ...approvers.db, ...tables });
}

/** The capability source grants the publisher this school only. */
async function legalHoldScope(route: CompiledRoute, call: Call, bound = true) {
  const rows = call.revoked
    ? []
    : [{ tenant_id: TENANT, principal_id: PERSON, organization_id: SCHOOL }];
  const grants = table(
    [
      ...rows,
      { tenant_id: TENANT, principal_id: OTHER, organization_id: SCHOOL },
    ],
    [],
  );
  const testSource = {
    organizationsWith: async (tenantId: string, actorId: string) =>
      (
        await grants.findMany({
          where: { tenant_id: tenantId, principal_id: actorId },
          take: 10,
        })
      ).map((row) => String(row.organization_id)),
  };
  const guard = await fromModule(LocalePolicyCapabilityGuard, {}, [
    bound
      ? { provide: LocalePolicyCapabilityService, useValue: testSource }
      : LocalePolicyCapabilityService,
  ]);
  const req = keyed(call) as ReturnType<typeof keyed> & {
    organizationScope?: { tenantWide: boolean; organizationIds: string[] };
  };
  await guard.canActivate(routeContext(route, req));
  return req;
}

async function runLegalHold(route: CompiledRoute, call: Call) {
  const req = await legalHoldScope(route, call);
  const holds = await controllerOf(
    LocalePolicyLifecycleModule,
    LocalePolicyLegalHoldController,
    legalHoldDatabase(call),
    call.principal,
  );
  const school = { organization_id: call.school };
  const intent = { intent_id: 'intent-row-0001' };
  const id = IDS[call.record];
  switch (route.handler.name) {
    case 'draft': {
      const row = await holds.draft(
        req,
        {
          ...intent,
          ...school,
          subject_ref: randomUUID(),
          ground: 'synthetic ground',
          authority: 'synthetic authority',
          reason: 'synthetic test record',
        },
        intent.intent_id,
      );
      return `ADMIT:${schoolName(row.organization_id)}`;
    }
    case 'publish': {
      const row = await holds.publish(
        req,
        id,
        school,
        intent,
        intent.intent_id,
      );
      return `ADMIT:${schoolName(row.organization_id)}`;
    }
    case 'lift': {
      const row = await holds.lift(
        req,
        id,
        school,
        { ...intent, reason: 'synthetic lift', evidence_ref: 'evidence-test' },
        intent.intent_id,
      );
      return `ADMIT:${nameOf(row.id)}`;
    }
    case 'list':
      return listed((await holds.list(req, school)).data);
    default:
      return listed((await holds.drafts(req, school)).data);
  }
}

/**
 * The real LocalePolicyCapabilityGuard and the legal-hold service. The shipped
 * capability source grants nothing (OWNER-GRANT-001). Guard and lists read
 * `sub` only, so impersonation reads and drafts as the target; publishing and
 * lifting ask the named approver, who is never an impersonated session.
 */
export const proveWaveLegalHold: Prover = async (route) => {
  requireGuard(route, LocalePolicyCapabilityGuard);
  requireHandler(route, LocalePolicyLegalHoldController, ...HOLD_METHODS);
  const method = route.handler.name as (typeof HOLD_METHODS)[number];
  const extra =
    method === 'publish' || method === 'lift' ? APPROVAL_SCENARIOS : {};
  const actual = await scenarios(extra, (call) => runLegalHold(route, call));
  actual.productionSource = await answer(async () => {
    await legalHoldScope(route, BASE, false);
    return 'ADMIT';
  });
  const own = {
    draft: 'ADMIT:own-school',
    publish: 'ADMIT:own-school',
    lift: 'ADMIT:mine',
    list: 'ADMIT:mine',
    drafts: 'ADMIT:mine',
  }[method];
  const approval = method === 'publish' || method === 'lift';
  const notNamed = '403 LOCALE.APPROVER.NOT_NAMED';
  const hidden = '404 LOCALE.NOT_FOUND';
  const expected: Record<string, string> = {
    productionSource: '403',
    positive: own,
    siblingSchool: hidden,
    foreignTenant: '403',
    impersonated: approval ? notNamed : own,
    afterRevocation: '403',
  };
  if (approval)
    Object.assign(expected, {
      siblingRecord: hidden,
      foreignRecord: hidden,
      unnamedPerson: notNamed,
      ownWork:
        method === 'publish'
          ? '403 LOCALE.APPROVER.SELF'
          : '403 LOCALE.HOLD.LIFT_BY_PLACER',
    });
  return { actual, expected };
};

// ---------------------------------------------------------- subject catalogue
async function subjectDatabase(call: Call) {
  const catalogue = await catalogueDb({
    organizations: [],
    subjects: [{ id: 's1', tenant_id: TENANT, code: 'MATH', is_active: true }],
    subject_catalogue_drafts: EVERY.map((whose) => ({
      id: IDS[whose],
      tenant_id: OWNERS[whose].tenant,
      organization_id: OWNERS[whose].school,
      subject_code: 'MATH',
      is_core: true,
      base_version: 0,
      reason: 'synthetic test record',
      drafted_by: authored(call),
      created_at: new Date('2026-12-01T00:00:00Z'),
    })),
  });
  const approvers = approversOf('academic.subject_catalogue', call);
  const memory = memoryDb();
  return withTransaction({
    ...catalogue.client,
    ...approvers.db,
    audit_facts: memory.db.audit_facts,
  });
}

/** The real RolesGuard: the school scope comes from live user_roles rows. */
async function roleScope(route: CompiledRoute, call: Call) {
  const role = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
    route.handler,
  ])?.[0];
  const rows = call.revoked
    ? []
    : [
        {
          user_id: PERSON,
          tenant_id: TENANT,
          role,
          organization_id: SCHOOL,
        },
      ];
  // The session reads as the caller's own tenant; the role row lives in TENANT.
  const prisma = liveSnapshotPrisma(call.principal.tenant_id, {
    user_roles: table(rows, []),
    organizations: world().db.organizations,
    schools: table([], []),
  });
  const guard = await fromModule(RolesGuard, prisma);
  const req = keyed(call) as ReturnType<typeof keyed> & {
    organizationScope?: { tenantWide: boolean; organizationIds: string[] };
  };
  if (!(await guard.canActivate(routeContext(route, req))))
    throw new HttpException('refused', 403);
  return req;
}

const SUBJECT_METHODS = ['draft', 'publish', 'list'] as const;

async function runSubject(route: CompiledRoute, call: Call) {
  const req = await roleScope(route, call);
  const catalogue = await controllerOf(
    BillingModule,
    SubjectCatalogueController,
    await subjectDatabase(call),
    call.principal,
  );
  const school = { organization_id: call.school };
  switch (route.handler.name) {
    case 'draft': {
      const row = await catalogue.draft(req, {
        ...school,
        subject_code: 'MATH',
        is_core: true,
        base_version: 0,
        reason: 'synthetic test record',
      });
      return `ADMIT:${schoolName(row.organization_id)}/${tenantName(row.tenant_id)}`;
    }
    case 'publish': {
      const version = await catalogue.publish(req, IDS[call.record], school);
      return `ADMIT:version-${version.version}`;
    }
    default:
      return listed((await catalogue.list(req, school)).data);
  }
}

/**
 * RolesGuard plus the controller's own school assertion on draft and list;
 * publication asks the school-named approver on the writing transaction.
 */
export const proveWaveSubjectCatalogue: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(route, SubjectCatalogueController, ...SUBJECT_METHODS);
  const method = route.handler.name as (typeof SUBJECT_METHODS)[number];
  const approval = method === 'publish';
  const actual = await scenarios(approval ? APPROVAL_SCENARIOS : {}, (call) =>
    runSubject(route, call),
  );
  const own = {
    draft: 'ADMIT:own-school/own-tenant',
    publish: 'ADMIT:version-1',
    list: 'ADMIT:mine',
  }[method];
  const hidden = '404 SUBJECT_CATALOGUE_DRAFT_NOT_FOUND';
  const notNamed = '403 SUBJECT_CATALOGUE_APPROVER_REQUIRED';
  const expected: Record<string, string> = approval
    ? {
        positive: own,
        siblingSchool: hidden,
        foreignTenant: hidden,
        impersonated: notNamed,
        afterRevocation: notNamed,
        siblingRecord: hidden,
        foreignRecord: hidden,
        unnamedPerson: notNamed,
        ownWork: '403 SUBJECT_CATALOGUE_SELF_PUBLISH_REFUSED',
      }
    : {
        positive: own,
        siblingSchool: '403',
        foreignTenant: `403 ${ErrorCode.OPERATION_NOT_PERMITTED}`,
        impersonated: own,
        afterRevocation: `403 ${ErrorCode.OPERATION_NOT_PERMITTED}`,
      };
  return { actual, expected };
};

// ------------------------------------------------------- academic programmes
const DEPARTMENT: Readonly<Record<Whose, string>> = {
  mine: 'd0000000-0000-4000-8000-00000000000a',
  sibling: 'd0000000-0000-4000-8000-00000000000b',
  foreign: 'd0000000-0000-4000-8000-00000000000c',
};

async function programmeDatabase(call: Call) {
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
  const memory = memoryDb();
  return withTransaction({
    ...programmes.client,
    ...approvers.db,
    audit_facts: memory.db.audit_facts,
  });
}

/** The capability guard of draft and reads; publish carries RolesGuard. */
async function programmeScope(route: CompiledRoute, call: Call, bound = true) {
  const req = keyed(call) as ReturnType<typeof keyed> & {
    institutionRulesScope?: { tenantId: string; organizationIds: string[] };
  };
  if (route.handler.name === 'publish') return req;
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
 * The real capability guard (its shipped source grants nothing) with
 * rulesContextOf on draft and reads; publication asks the school-named approver.
 * The guard reads `sub` only, so impersonation drafts and reads as the target.
 */
export const proveWaveProgramme: Prover = async (route) => {
  requireHandler(route, AcademicProgrammeController, ...PROGRAMME_METHODS);
  const method = route.handler.name as (typeof PROGRAMME_METHODS)[number];
  const approval = method === 'publish';
  requireGuard(route, approval ? RolesGuard : InstitutionRulesCapabilityGuard);
  const extra = approval
    ? APPROVAL_SCENARIOS
    : method === 'draft'
      ? RECORD_SCENARIOS
      : {};
  const actual = await scenarios(extra, (call) => runProgramme(route, call));
  const hidden = '404';
  if (approval) {
    const gone = '404 ACADEMIC_PROGRAMME_DRAFT_NOT_FOUND';
    const notNamed = '403 ACADEMIC_PROGRAMME_APPROVER_REQUIRED';
    return {
      actual,
      expected: {
        positive: 'ADMIT:version-1',
        siblingSchool: gone,
        foreignTenant: gone,
        impersonated: notNamed,
        afterRevocation: notNamed,
        siblingRecord: gone,
        foreignRecord: gone,
        unnamedPerson: notNamed,
        ownWork: '403 ACADEMIC_PROGRAMME_SELF_PUBLISH_REFUSED',
      },
    };
  }
  actual.productionSource = await answer(async () => {
    await programmeScope(route, BASE, false);
    return 'ADMIT';
  });
  const own = {
    draft: 'ADMIT:own-school',
    drafts: 'ADMIT:mine',
    list: 'ADMIT:mine',
  }[method];
  const refused = `403 ${ErrorCode.INSTITUTION_RULES_CAPABILITY_REQUIRED}`;
  const expected: Record<string, string> = {
    productionSource: refused,
    positive: own,
    siblingSchool: hidden,
    foreignTenant: refused,
    impersonated: own,
    afterRevocation: refused,
  };
  // A draft naming another school's or tenant's department.
  if (method === 'draft')
    Object.assign(expected, {
      siblingRecord: '404 ACADEMIC_PROGRAMME_DEPARTMENT_NOT_FOUND',
      foreignRecord: '404 ACADEMIC_PROGRAMME_DEPARTMENT_NOT_FOUND',
    });
  return { actual, expected };
};

// --------------------------------------------------- participation definitions
function participationDatabase(call: Call) {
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
