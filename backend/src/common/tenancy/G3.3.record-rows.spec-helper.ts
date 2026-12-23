/**
 * INV-TENANCY-099: the wave a1 rows (feature 62 SR-001..SR-008, feature 03
 * FR-011..FR-017). Authority is decided inside the handler's service, so the
 * real controller and service run.
 *
 * - The publisher is the shipped school-named approver over stored nominations.
 * - No drafting source is shipped: `shippedSource` proves that refusal, and the
 *   positive drafting answers come from a revocable test source bound to the
 *   drafting port only.
 * - A support impersonation session is refused on every drafting route and by
 *   the publisher check. MEASURED, not a refusal: the version list still
 *   answers an impersonated drafter (`impersonatedDrafter`, a read).
 */
import { HttpException } from '@nestjs/common';
import { DenyAllActivityCapabilityGrants } from '../../activities/activities-capability-grants.port';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DepartmentCapabilityDrafters } from '../../departments/school-records/department-capability.drafters';
import { DepartmentMembershipController } from '../../departments/school-records/department-membership.controller';
import { DepartmentMembershipService } from '../../departments/school-records/department-membership.service';
import type { ActorRequest } from '../../departments/school-records/school-record-actor.helper';
import { W } from '../../departments/school-records/school-record-world.spec-helper';
import {
  DenyAllSchoolRecordDrafters,
  type SchoolRecordDrafters,
  type SchoolRecordFamily,
} from '../../departments/school-records/school-record.types';
import { SubjectAssignmentController } from '../../hod/subject-assignments/subject-assignment.controller';
import { SubjectAssignmentService } from '../../hod/subject-assignments/subject-assignment.service';
import { MilestoneDefinitionController } from '../../institution/services/milestone-definitions/milestone-definition.controller';
import { MilestoneDefinitionService } from '../../institution/services/milestone-definitions/milestone-definition.service';
import {
  DefaultLearnerRecordAuthority,
  type LearnerRecordAuthorityPort,
} from '../../students/learner-records/learner-record-authority.port';
import { LearnerRecordListService } from '../../students/learner-records/learner-record-list.service';
import { NamedLearnerRecordAuthority } from '../../students/learner-records/learner-record-named-authority';
import { LearnerRecordPublicationService } from '../../students/learner-records/learner-record-publication.service';
import { LearnerRecordController } from '../../students/learner-records/learner-record.controller';
import { LearnerRecordsService } from '../../students/learner-records/learner-records.service';
import type { CompiledRoute } from '../testing/app-module-routes.spec-helper';
import {
  FOREIGN_APPROVER,
  TEAM,
  recordWorld,
  requestOf,
  type Caller,
  type RecordWorld,
} from './G3.3.record-world.spec-helper';
import {
  requireGuard,
  requireHandler,
  type Prover,
  type RowResult,
} from './G3.3.row-kit.spec-helper';

const DRAFTER: Caller = { userId: W.drafterUser };
const APPROVER: Caller = { userId: W.approverUser };
const FOREIGN: Caller = { userId: W.otherUser, tenantId: W.otherTenant };
const NAMED_ELSEWHERE: Caller = {
  userId: FOREIGN_APPROVER,
  tenantId: W.otherTenant,
};
/** A drafting source that wrongly answers school A for the other tenant. */
const MISLED: Caller = { userId: W.drafterUser, tenantId: W.otherTenant };

async function answer(run: () => unknown): Promise<string> {
  try {
    await run();
    return 'ADMIT';
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const body: unknown = error.getResponse();
    const code =
      typeof body === 'object' && body !== null && 'code' in body
        ? ` ${String(body.code)}`
        : '';
    return `${error.getStatus()}${code}`;
  }
}

/** The revocable test source: the schools each `tenant|person` drafts for. */
function draftingRights(withdrawn: boolean) {
  return (tenantId: string, userId: string): string[] =>
    !withdrawn && userId === W.drafterUser ? [W.schoolA] : [];
}

interface Build {
  readonly shipped?: boolean;
  readonly withdrawn?: boolean;
}

let intents = 0;
const intent = () =>
  `abcdef00-0000-4000-8000-${String(8000 + intents++).padStart(12, '0')}`;

// ---------------------------------------------------------------- school records

/** The three handlers every governed school record controller serves. */
interface RecordController {
  draft(school: string, dto: never, req: ActorRequest): Promise<{ id: string }>;
  publish(
    school: string,
    id: string,
    dto: never,
    req: ActorRequest,
  ): Promise<unknown>;
  list(
    school: string,
    query: never,
    req: ActorRequest,
  ): Promise<{ data: { id: string }[] }>;
}

interface SchoolFamily {
  readonly family: SchoolRecordFamily;
  readonly content: Record<string, unknown>;
  controller(w: RecordWorld, caller: Caller, build: Build): RecordController;
}

function drafters(build: Build): SchoolRecordDrafters {
  if (build.shipped) return new DenyAllSchoolRecordDrafters();
  const held = draftingRights(build.withdrawn === true);
  return {
    draftingSchools: (tenantId, userId) =>
      Promise.resolve(held(tenantId, userId)),
  };
}

function departmentDrafters(build: Build): SchoolRecordDrafters {
  if (build.shipped) return new DepartmentCapabilityDrafters();
  const held = draftingRights(build.withdrawn === true);
  return new DepartmentCapabilityDrafters({
    grantsFor: (tenantId, userId) =>
      Promise.resolve(
        held(tenantId, userId).map((organization_id) => ({
          capability: 'department.manage' as const,
          organization_id,
        })),
      ),
  });
}

const SCHOOL_FAMILIES = new Map<unknown, SchoolFamily>([
  [
    DepartmentMembershipController,
    {
      family: 'staff_department',
      content: { staff_id: W.member, department_id: W.deptA },
      controller: (w, caller, build) =>
        new DepartmentMembershipController(
          new DepartmentMembershipService(
            w.prisma,
            w.approversFor(caller),
            departmentDrafters(build),
          ),
        ),
    },
  ],
  [
    SubjectAssignmentController,
    {
      family: 'staff_subject_assignment',
      content: { staff_id: W.member, subject_id: W.subject },
      controller: (w, caller, build) =>
        new SubjectAssignmentController(
          new SubjectAssignmentService(
            w.prisma,
            w.approversFor(caller),
            drafters(build),
          ),
        ),
    },
  ],
  [
    MilestoneDefinitionController,
    {
      family: 'developmental_milestone',
      content: {
        domain: 'motor',
        milestone_name: 'Hops on one foot',
        age_range_months_min: 36,
        age_range_months_max: 48,
        indicators: [],
      },
      controller: (w, caller, build) =>
        new MilestoneDefinitionController(
          new MilestoneDefinitionService(
            w.prisma,
            w.approversFor(caller),
            drafters(build),
          ),
        ),
    },
  ],
]);

function schoolCalls(spec: SchoolFamily, w: RecordWorld) {
  const draft = (caller: Caller, school: string, build: Build = {}) =>
    spec.controller(w, caller, build).draft(
      school,
      {
        intent_id: intent(),
        effective_from: '2026-01-01T00:00:00.000Z',
        reason: 'Authority row',
        ...spec.content,
      } as never,
      requestOf(caller),
    );
  const publish = (caller: Caller, id: string, school: string) =>
    spec
      .controller(w, caller, {})
      .publish(school, id, { intent_id: intent() } as never, requestOf(caller));
  const list = (caller: Caller, school: string, build: Build = {}) =>
    spec
      .controller(w, caller, build)
      .list(school, {} as never, requestOf(caller));
  return { draft, publish, list };
}

async function proveSchoolDraft(spec: SchoolFamily): Promise<RowResult> {
  const cases: Record<string, [Caller, string, Build?]> = {
    positive: [DRAFTER, W.schoolA],
    siblingSchool: [DRAFTER, W.schoolB],
    foreignTenant: [MISLED, W.schoolA],
    impersonated: [{ ...DRAFTER, impersonated: true }, W.schoolA],
    afterRevocation: [DRAFTER, W.schoolA, { withdrawn: true }],
    shippedSource: [DRAFTER, W.schoolA, { shipped: true }],
  };
  const actual: Record<string, string> = {};
  for (const [key, [caller, school, build]] of Object.entries(cases)) {
    const w = await recordWorld();
    const result = await answer(() =>
      schoolCalls(spec, w).draft(caller, school, build),
    );
    actual[key] = `${result} rows=${w.rows('school_record_versions')}`;
  }
  const refused = '403 SCHOOL_RECORD.DRAFT_NOT_ALLOWED rows=0';
  return {
    actual,
    expected: {
      positive: 'ADMIT rows=1',
      siblingSchool: refused,
      foreignTenant: '403 SCHOOL_RECORD.NOT_SCHOOL_STAFF rows=0',
      impersonated: refused,
      afterRevocation: refused,
      shippedSource: refused,
    },
  };
}

async function proveSchoolPublish(spec: SchoolFamily): Promise<RowResult> {
  const cases: Record<
    string,
    { caller: Caller; school?: string; revoked?: boolean }
  > = {
    positive: { caller: APPROVER },
    siblingSchool: { caller: APPROVER, school: W.schoolB },
    foreignTenant: { caller: NAMED_ELSEWHERE, school: W.otherSchool },
    impersonated: { caller: { ...APPROVER, impersonated: true } },
    afterRevocation: { caller: APPROVER, revoked: true },
    ownWork: { caller: DRAFTER },
  };
  const actual: Record<string, string> = {};
  for (const [key, attempt] of Object.entries(cases)) {
    const w = await recordWorld();
    const grant = w.name(spec.family, W.approverUser);
    w.name(spec.family, W.approverUser, W.schoolB);
    w.name(spec.family, W.drafterUser);
    w.name(spec.family, FOREIGN_APPROVER, W.otherSchool, W.otherTenant);
    const drafted = await schoolCalls(spec, w).draft(DRAFTER, W.schoolA);
    if (attempt.revoked) w.revoke(grant);
    const result = await answer(() =>
      schoolCalls(spec, w).publish(
        attempt.caller,
        drafted.id,
        attempt.school ?? W.schoolA,
      ),
    );
    actual[key] =
      `${result} publications=${w.rows('school_record_publications')}`;
  }
  const unnamed = '403 SCHOOL_RECORD.APPROVER_NOT_NAMED publications=0';
  return {
    actual,
    expected: {
      positive: 'ADMIT publications=1',
      siblingSchool: '404 SCHOOL_RECORD.NOT_FOUND publications=0',
      foreignTenant: '404 SCHOOL_RECORD.NOT_FOUND publications=0',
      impersonated: unnamed,
      afterRevocation: unnamed,
      ownWork: '403 SCHOOL_RECORD.SELF_PUBLISH publications=0',
    },
  };
}

async function proveSchoolList(spec: SchoolFamily): Promise<RowResult> {
  const cases: Record<
    string,
    { caller: Caller; school?: string; build?: Build; revoked?: boolean }
  > = {
    positive: { caller: DRAFTER },
    namedApprover: { caller: APPROVER },
    siblingSchool: { caller: DRAFTER, school: W.schoolB },
    foreignTenant: { caller: FOREIGN },
    foreignScope: { caller: MISLED },
    impersonatedDrafter: { caller: { ...DRAFTER, impersonated: true } },
    impersonatedApprover: { caller: { ...APPROVER, impersonated: true } },
    afterRevocation: { caller: APPROVER, revoked: true },
    draftingWithdrawn: { caller: DRAFTER, build: { withdrawn: true } },
    shippedSource: { caller: DRAFTER, build: { shipped: true } },
  };
  const actual: Record<string, string> = {};
  for (const [key, attempt] of Object.entries(cases)) {
    const w = await recordWorld();
    const grant = w.name(spec.family, W.approverUser);
    const drafted = await schoolCalls(spec, w).draft(DRAFTER, W.schoolA);
    const elsewhere = {
      tenant_id: W.tenant,
      organization_id: W.schoolB,
      family: spec.family,
      record_key: 'elsewhere',
      version_no: 1,
      effective_from: new Date('2026-01-01T00:00:00Z'),
      drafted_by: W.drafterBUser,
    };
    w.push('school_record_versions', { ...elsewhere, id: intent() });
    if (attempt.revoked) w.revoke(grant);
    let listed: string[] = [];
    const result = await answer(async () => {
      const page = await schoolCalls(spec, w).list(
        attempt.caller,
        attempt.school ?? W.schoolA,
        attempt.build,
      );
      listed = page.data.map((row) => row.id);
    });
    const own = listed.filter((id) => id === drafted.id).length;
    actual[key] =
      result === 'ADMIT' ? `ADMIT rows=${listed.length} own=${own}` : result;
  }
  const denied = '403 SCHOOL_RECORD.READ_NOT_ALLOWED';
  return {
    actual,
    expected: {
      positive: 'ADMIT rows=1 own=1',
      namedApprover: 'ADMIT rows=1 own=1',
      siblingSchool: denied,
      foreignTenant: denied,
      foreignScope: 'ADMIT rows=0 own=0',
      impersonatedDrafter: 'ADMIT rows=1 own=1',
      impersonatedApprover: denied,
      afterRevocation: denied,
      draftingWithdrawn: denied,
      shippedSource: denied,
    },
  };
}

export const proveSchoolRecord: Prover = (route: CompiledRoute) => {
  requireGuard(route, SupabaseGuard);
  const spec = SCHOOL_FAMILIES.get(route.controller);
  if (!spec)
    throw new Error(`${route.binding}: no governed school record serves it`);
  const method = route.handler.name;
  if (method === 'draft') return proveSchoolDraft(spec);
  if (method === 'publish') return proveSchoolPublish(spec);
  if (method === 'list') return proveSchoolList(spec);
  throw new Error(`${route.binding}: the proven handler no longer serves it`);
};

// --------------------------------------------------------------- learner records

function learnerController(w: RecordWorld, caller: Caller, build: Build = {}) {
  const shipped = new NamedLearnerRecordAuthority(
    new DefaultLearnerRecordAuthority(new DenyAllActivityCapabilityGrants()),
    w.approversFor(caller),
  );
  const held = draftingRights(build.withdrawn === true);
  const authority: LearnerRecordAuthorityPort = build.shipped
    ? shipped
    : {
        draftingSchoolId: (tenantId, userId) =>
          Promise.resolve(held(tenantId, userId)[0] ?? null),
        isNamedApprover: (school, family, person, tx) =>
          shipped.isNamedApprover(school, family, person, tx),
      };
  return new LearnerRecordController(
    new LearnerRecordsService(w.prisma, authority),
    new LearnerRecordPublicationService(w.prisma, authority),
    new LearnerRecordListService(w.prisma, authority),
  );
}

const LEARNER_DRAFTS: Readonly<
  Record<
    string,
    (
      w: RecordWorld,
      caller: Caller,
      student: string,
      build?: Build,
    ) => Promise<{ version_id: string }>
  >
> = {
  draftAchievement: (w, caller, student_id, build) =>
    learnerController(w, caller, build).draftAchievement(
      {
        intent_id: intent(),
        student_id,
        achievement: {
          achievement_type: 'sport',
          title: 'Relay',
          achievement_date: '2026-03-01',
        },
      },
      requestOf(caller),
    ),
  draftCertificate: (w, caller, student_id, build) =>
    learnerController(w, caller, build).draftCertificate(
      {
        intent_id: intent(),
        student_id,
        certificate: { certificate_type: 'completion', title: 'Term one' },
      },
      requestOf(caller),
    ),
  draftMembership: (w, caller, student_id, build) =>
    learnerController(w, caller, build).draftMembership(
      { intent_id: intent(), student_id, membership: { team_id: TEAM } },
      requestOf(caller),
    ),
};

async function proveLearnerDraft(method: string): Promise<RowResult> {
  const cases: Record<string, [Caller, string, Build?]> = {
    positive: [DRAFTER, W.studentA],
    siblingSchool: [DRAFTER, W.studentB],
    foreignTenant: [MISLED, W.studentA],
    impersonated: [{ ...DRAFTER, impersonated: true }, W.studentA],
    afterRevocation: [DRAFTER, W.studentA, { withdrawn: true }],
    shippedSource: [DRAFTER, W.studentA, { shipped: true }],
  };
  const actual: Record<string, string> = {};
  for (const [key, [caller, student, build]] of Object.entries(cases)) {
    const w = await recordWorld();
    const result = await answer(() =>
      LEARNER_DRAFTS[method](w, caller, student, build),
    );
    actual[key] = `${result} rows=${w.rows('learner_record_versions')}`;
  }
  const refused = '403 LEARNER_RECORD.AUTHORITY.NOT_GRANTED rows=0';
  return {
    actual,
    expected: {
      positive: 'ADMIT rows=1',
      siblingSchool: '404 rows=0',
      foreignTenant: '404 rows=0',
      impersonated: refused,
      afterRevocation: refused,
      shippedSource: refused,
    },
  };
}

const FAMILY = 'student-achievement';

async function proveLearnerPublish(): Promise<RowResult> {
  const cases: Record<
    string,
    { caller: Caller; namedAt?: string; revoked?: boolean }
  > = {
    positive: { caller: APPROVER },
    siblingSchool: { caller: APPROVER, namedAt: W.schoolB },
    foreignTenant: { caller: NAMED_ELSEWHERE },
    impersonated: { caller: { ...APPROVER, impersonated: true } },
    afterRevocation: { caller: APPROVER, revoked: true },
    ownWork: { caller: DRAFTER },
  };
  const actual: Record<string, string> = {};
  for (const [key, attempt] of Object.entries(cases)) {
    const w = await recordWorld();
    const grant = w.name(FAMILY, W.approverUser, attempt.namedAt ?? W.schoolA);
    w.name(FAMILY, W.drafterUser);
    w.name(FAMILY, FOREIGN_APPROVER, W.otherSchool, W.otherTenant);
    const drafted = await LEARNER_DRAFTS.draftAchievement(
      w,
      DRAFTER,
      W.studentA,
    );
    if (attempt.revoked) w.revoke(grant);
    const result = await answer(() =>
      learnerController(w, attempt.caller).publish(
        FAMILY,
        drafted.version_id,
        { intent_id: intent() },
        requestOf(attempt.caller),
      ),
    );
    actual[key] =
      `${result} publications=${w.rows('learner_record_publications')}`;
  }
  const unnamed = '403 LEARNER_RECORD.APPROVER.NOT_NAMED publications=0';
  return {
    actual,
    expected: {
      positive: 'ADMIT publications=1',
      siblingSchool: unnamed,
      foreignTenant: unnamed,
      impersonated: unnamed,
      afterRevocation: unnamed,
      ownWork: '403 LEARNER_RECORD.PUBLISH.SELF publications=0',
    },
  };
}

async function proveLearnerList(): Promise<RowResult> {
  const cases: Record<
    string,
    { caller: Caller; namedAt?: string; build?: Build; revoked?: boolean }
  > = {
    positive: { caller: DRAFTER },
    namedApprover: { caller: APPROVER },
    siblingSchool: { caller: APPROVER, namedAt: W.schoolB },
    foreignTenant: { caller: FOREIGN },
    foreignScope: { caller: MISLED },
    impersonatedDrafter: { caller: { ...DRAFTER, impersonated: true } },
    impersonatedApprover: { caller: { ...APPROVER, impersonated: true } },
    afterRevocation: { caller: APPROVER, revoked: true },
    shippedSource: { caller: DRAFTER, build: { shipped: true } },
  };
  const actual: Record<string, string> = {};
  for (const [key, attempt] of Object.entries(cases)) {
    const w = await recordWorld();
    const grant = w.name(FAMILY, W.approverUser, attempt.namedAt ?? W.schoolA);
    const drafted = await LEARNER_DRAFTS.draftAchievement(
      w,
      DRAFTER,
      W.studentA,
    );
    const sibling = intent();
    w.push('learner_record_versions', {
      id: sibling,
      tenant_id: W.tenant,
      organization_id: W.schoolB,
      family: FAMILY,
      record_id: intent(),
      record_version: 1,
      student_id: W.studentB,
    });
    if (attempt.revoked) w.revoke(grant);
    let listed: string[] = [];
    const result = await answer(async () => {
      const page = await learnerController(
        w,
        attempt.caller,
        attempt.build,
      ).list(FAMILY, {}, requestOf(attempt.caller));
      listed = page.data.map((row) => row.version_id);
    });
    actual[key] =
      result === 'ADMIT'
        ? `ADMIT ${listed
            .map((id) =>
              id === drafted.version_id ? 'A' : id === sibling ? 'B' : '?',
            )
            .sort()
            .join('')}`
        : result;
  }
  const denied = '403 LEARNER_RECORD.AUTHORITY.NOT_GRANTED';
  return {
    actual,
    expected: {
      positive: 'ADMIT A',
      namedApprover: 'ADMIT A',
      siblingSchool: 'ADMIT B',
      foreignTenant: denied,
      foreignScope: 'ADMIT ',
      impersonatedDrafter: 'ADMIT A',
      impersonatedApprover: denied,
      afterRevocation: denied,
      shippedSource: denied,
    },
  };
}

export const proveLearnerRecord: Prover = (route: CompiledRoute) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(
    route,
    LearnerRecordController,
    'draftAchievement',
    'draftCertificate',
    'draftMembership',
    'publish',
    'list',
  );
  const method = route.handler.name;
  if (method === 'publish') return proveLearnerPublish();
  if (method === 'list') return proveLearnerList();
  return proveLearnerDraft(method);
};
