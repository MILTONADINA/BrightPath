/** INV-TENANCY-099: the LMS rows. The governed records have a real predicate
 * (school staff draft; only the school-named approver publishes and reads).
 * Every other LMS route is refused by its shipped admission binding.
 */
import { randomUUID } from 'node:crypto';
import { HttpException, type Type } from '@nestjs/common';
import { ContextIdFactory, Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { approverOperation } from '../../approver-grants/approver-families';
import { LMS_APPROVER_FAMILIES } from '../../lms/lms-approver-families';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { LmsAccessDecisionReadsController } from '../../lms/access-grants/lms-access-decision-reads.controller';
import { LmsAccessGrantsModule } from '../../lms/access-grants/lms-access-grants.module';
import { LmsAccessPolicyReadsController } from '../../lms/access-grants/lms-access-policy-reads.controller';
import { LmsAccessController } from '../../lms/access-grants/lms-access.controller';
import {
  LmsAccessPolicyPublishDto,
  LmsAccommodationDecisionDto,
  LmsGuardianDecisionDto,
  LmsGuardianHistoryQueryDto,
  LmsGuardianTargetDto,
} from '../../lms/access-grants/lms-access.dto';
import { LmsCompletionReadsController } from '../../lms/evidence/lms-completion-reads.controller';
import { LmsDiscussionReadsController } from '../../lms/evidence/lms-discussion-reads.controller';
import { LmsEvidenceController } from '../../lms/evidence/lms-evidence.controller';
import { LmsEvidenceModule } from '../../lms/evidence/lms-evidence.module';
import { LmsMediaReadsController } from '../../lms/evidence/lms-media-reads.controller';
import { LmsGovernanceController } from '../../lms/governance/lms-governance.controller';
import { LmsGovernanceModule } from '../../lms/governance/lms-governance.module';
import { GOVERNED } from '../../lms/governed-records/lms-governed-records.contract';
import { LmsGovernedRecordsController } from '../../lms/governed-records/lms-governed-records.controller';
import { LmsGovernedRecordsModule } from '../../lms/governed-records/lms-governed-records.module';
import { LmsGovernedRecordsReadsController } from '../../lms/governed-records/lms-governed-records-reads.controller';
import { governedWorld } from '../../lms/governed-records/lms-governed-records.spec-helper';
import { memoryTable } from '../../lms/lms-lifecycle.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import {
  fromModule,
  liveSnapshotPrisma,
  requireGuard,
  sessionRequest,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const STUDENT = '40000000-0000-4000-8000-000000000001';
const POST = '40000000-0000-4000-8000-000000000002';
const STRANGER = '40000000-0000-4000-8000-000000000003';

export interface Caller {
  person?: string;
  tenant?: string;
  school?: string;
  impersonated?: boolean;
}

/** ADMIN drafts and is staff; PERSON is staff and named for every family. */
export function school() {
  const approvers = world();
  const records = governedWorld();
  records.tables.schools.rows.push({
    tenant_id: TENANT,
    organization_id: SCHOOL,
  });
  for (const row of approvers.db.user_roles.rows)
    Object.assign(row, { role: 'teacher' });
  // Staff is a stored teacher grant (OWNER-GRANT-001), never a role label.
  for (const principal_id of [ADMIN, PERSON, OTHER])
    approvers.seed({ principal_id, role: 'teacher', operations: [] });
  for (const family of [
    ...Object.values(GOVERNED).map((governed) => governed.approver),
    LMS_APPROVER_FAMILIES.lms_transfer_limits,
  ])
    approvers.nominated({
      principal_id: PERSON,
      operations: [approverOperation(family)],
      effective_to: null,
    });
  const queryRaw = (
    query: { text: string; values: unknown[] } | readonly string[],
    ...values: unknown[]
  ) => {
    if ('text' in query) return approvers.db.$queryRaw(query);
    const [id, tenant] = values;
    const schools = values.at(-1);
    const found =
      query.join('?').includes('FROM forum_posts p') &&
      id === POST &&
      tenant === TENANT &&
      Array.isArray(schools) &&
      schools.includes(SCHOOL);
    return Promise.resolve(
      found
        ? [
            {
              id: POST,
              forum_id: 'forum-1',
              topic_id: POST,
              parent_post_id: null,
              author_id: OTHER,
              organization_id: SCHOOL,
              class_id: 'class-1',
              is_locked: false,
              created_at: new Date(0),
            },
          ]
        : [],
    );
  };
  const client: Record<string, unknown> = {
    ...approvers.db,
    ...records.tables,
    organizations: approvers.db.organizations,
    profiles: approvers.db.profiles,
    user_roles: approvers.db.user_roles,
    $queryRaw: queryRaw,
  };
  // Nothing is published: every governed-version read finds no row.
  client.lms_governance_versions = memoryTable([]);
  client.audit_facts = {
    findFirst: () => Promise.resolve(null),
    create: ({ data }: { data: unknown }) => Promise.resolve(data),
  };
  client.$transaction = (work: (tx: unknown) => unknown) => work(client);
  return { approvers, records, prisma: asPrisma(client) };
}

export async function controllerOf<T>(
  module: Type<unknown>,
  controller: Type<T>,
  prisma: object,
): Promise<T> {
  const moduleRef = await Test.createTestingModule({ imports: [module] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({})
    .compile();
  const context = ContextIdFactory.create();
  moduleRef.registerRequestByContextId(
    { user: { tenant_id: TENANT } },
    context,
  );
  return moduleRef.resolve(controller, context, { strict: false });
}

export const requestOf = <T>(caller: Caller): T =>
  new ExecutionContextHost([
    {
      user: {
        sub: caller.person ?? ADMIN,
        tenant_id: caller.tenant ?? TENANT,
        ...(caller.impersonated ? { actorSub: OTHER } : {}),
      },
      headers: {},
    },
  ])
    .switchToHttp()
    .getRequest<T>();

const decision = (schoolId: string) => ({
  schoolId,
  intentId: randomUUID(),
  baseVersion: 0,
  requestedBy: PERSON,
  reason: 'School review',
  evidenceRef: 'evidence-1',
  provenanceRef: 'provenance-1',
  effectiveFrom: new Date(),
  effectiveUntil: new Date(Date.now() + 60_000),
});
const chain = {
  materialId: 'material-1',
  studentId: STUDENT,
  guardianUserId: ADMIN,
  purpose: 'learning',
};
const evidence = (schoolId: string, caller: Caller) => ({
  schoolId,
  intentId: randomUUID(),
  baseVersion: 0,
  preparedBy: caller.person === PERSON ? ADMIN : PERSON,
  reason: 'School review',
  evidenceRef: 'evidence-1',
});
const completion = {
  courseId: POST,
  moduleId: POST,
  learnerId: STUDENT,
};
const media = { materialId: POST, profileId: 'profile-1' };

/** '<status>[ <code>]' of a refusal; anything else fails the test. */
export async function answer(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
    return 'ADMIT';
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const body = error.getResponse();
    return typeof body === 'object' && 'code' in body
      ? `${error.getStatus()} ${String(body.code)}`
      : `${error.getStatus()}`;
  }
}

type Lms = (prisma: object, caller: Caller) => Promise<unknown>;

/** The governance reads take their scope from the real RolesGuard. */
async function roleScoped(
  route: CompiledRoute,
  prisma: object,
  caller: Caller,
): Promise<RoleScopedRequest> {
  requireGuard(route, RolesGuard);
  const tenant = caller.tenant ?? TENANT;
  const req = requestOf<RoleScopedRequest & Record<string, unknown>>(caller);
  const session = sessionRequest(route);
  Object.assign(req, session, { user: { ...session.user, ...req.user } });
  const models = prisma as Record<string, unknown>;
  const guard = await fromModule(
    RolesGuard,
    liveSnapshotPrisma(tenant, {
      user_roles: models.user_roles,
      organizations: models.organizations,
      schools: models.schools,
    }),
    [Reflector],
  );
  await guard.canActivate(routeContext(route, req));
  return req;
}

/** One call per refused route, with enough input to reach the admission. */
function refusedCall(route: CompiledRoute): Lms {
  const access = (prisma: object) =>
    controllerOf(LmsAccessGrantsModule, LmsAccessController, prisma);
  const policies = (prisma: object) =>
    controllerOf(LmsAccessGrantsModule, LmsAccessPolicyReadsController, prisma);
  const decisions = (prisma: object) =>
    controllerOf(
      LmsAccessGrantsModule,
      LmsAccessDecisionReadsController,
      prisma,
    );
  const writes = (prisma: object) =>
    controllerOf(LmsEvidenceModule, LmsEvidenceController, prisma);
  const completions = (prisma: object) =>
    controllerOf(LmsEvidenceModule, LmsCompletionReadsController, prisma);
  const medias = (prisma: object) =>
    controllerOf(LmsEvidenceModule, LmsMediaReadsController, prisma);
  const governance = (prisma: object) =>
    controllerOf(LmsGovernanceModule, LmsGovernanceController, prisma);
  const auth = (caller: Caller) => requestOf<AuthenticatedRequest>(caller);
  const roles = (caller: Caller) => requestOf<RoleScopedRequest>(caller);
  const scoped = (prisma: object, caller: Caller) =>
    roleScoped(route, prisma, caller);
  const name = `${route.controller.name}.${route.handler.name}`;
  const at = (caller: Caller) => ({ schoolId: caller.school ?? SCHOOL });
  const discussions = (prisma: object) =>
    controllerOf(LmsEvidenceModule, LmsDiscussionReadsController, prisma);
  const calls: Record<string, Lms> = {
    'LmsEvidenceController.publishDiscussionPolicy': async (p, c) =>
      (await writes(p)).publishDiscussionPolicy(auth(c), {
        ...evidence(at(c).schoolId, c),
        appealWindowDays: 7,
        quarantineHidesDescendants: true,
      }),
    'LmsDiscussionReadsController.current': async (p, c) =>
      (await discussions(p)).current(auth(c), at(c)),
    'LmsDiscussionReadsController.history': async (p, c) =>
      (await discussions(p)).history(auth(c), at(c)),
    'LmsDiscussionReadsController.version': async (p, c) =>
      (await discussions(p)).version(auth(c), 1, at(c)),
    'LmsAccessController.publishPolicy': async (p, c) =>
      (await access(p)).publishPolicy(
        auth(c),
        Object.assign(new LmsAccessPolicyPublishDto(), {
          ...decision(at(c).schoolId),
          family: 'lms_guardian_material',
          values: {
            purposes: ['learning'],
            projections: ['summary'],
            accommodationRules: [],
          },
        }),
      ),
    'LmsAccessController.decideGuardian': async (p, c) =>
      (await access(p)).decideGuardian(
        auth(c),
        Object.assign(new LmsGuardianDecisionDto(), {
          ...decision(at(c).schoolId),
          state: 'approved',
          target: {
            ...chain,
            projection: 'summary',
            publicationVersion: 1,
            releaseProfileVersion: 'profile-1',
          },
        }),
      ),
    'LmsAccessController.decideAccommodation': async (p, c) =>
      (await access(p)).decideAccommodation(
        auth(c),
        Object.assign(new LmsAccommodationDecisionDto(), {
          ...decision(at(c).schoolId),
          state: 'approved',
          target: {
            studentId: STUDENT,
            rule: 'school-rule',
            evidenceState: 'clear',
            evidence: {},
          },
        }),
      ),
    // The school is the material's own: the caller names none.
    'LmsAccessController.guardianAccess': async (p, c) => {
      Object.assign(p, {
        course_materials: {
          findFirst: ({ where }: { where: { tenant_id: string } }) =>
            Promise.resolve(
              where.tenant_id === TENANT
                ? { organization_id: at(c).schoolId }
                : null,
            ),
        },
      });
      return (await access(p)).guardianAccess(
        auth(c),
        Object.assign(new LmsGuardianTargetDto(), {
          ...chain,
          guardianUserId: c.person ?? ADMIN,
          projection: 'summary',
          publicationVersion: 1,
          releaseProfileVersion: 'profile-1',
        }),
      );
    },
    'LmsAccessPolicyReadsController.current': async (p, c) =>
      (await policies(p)).current(auth(c), 'lms_guardian_material', at(c)),
    'LmsAccessPolicyReadsController.history': async (p, c) =>
      (await policies(p)).history(auth(c), 'lms_guardian_material', at(c)),
    'LmsAccessPolicyReadsController.version': async (p, c) =>
      (await policies(p)).version(auth(c), 'lms_guardian_material', 1, at(c)),
    'LmsAccessDecisionReadsController.currentAccommodation': async (p, c) =>
      (await decisions(p)).currentAccommodation(auth(c), STUDENT, at(c)),
    'LmsAccessDecisionReadsController.accommodationHistory': async (p, c) =>
      (await decisions(p)).accommodationHistory(auth(c), STUDENT, at(c)),
    'LmsAccessDecisionReadsController.accommodationVersion': async (p, c) =>
      (await decisions(p)).accommodationVersion(auth(c), STUDENT, 1, at(c)),
    'LmsAccessDecisionReadsController.guardianHistory': async (p, c) =>
      (await decisions(p)).guardianHistory(
        auth(c),
        Object.assign(new LmsGuardianHistoryQueryDto(), { ...at(c), ...chain }),
      ),
    'LmsAccessDecisionReadsController.guardianDecision': async (p, c) =>
      (await decisions(p)).guardianDecision(auth(c), POST, at(c)),
    'LmsEvidenceController.recordCompletion': async (p, c) =>
      (await writes(p)).recordCompletion(auth(c), {
        ...evidence(at(c).schoolId, c),
        ...completion,
        outcomeRef: 'outcome-1',
        criterionVersion: '1',
        sourceVersion: '1',
      }),
    'LmsEvidenceController.recordRepresentation': async (p, c) =>
      (await writes(p)).recordRepresentation(auth(c), {
        ...evidence(at(c).schoolId, c),
        ...media,
        artifactHash: 'a'.repeat(64),
        measurementId: POST,
      }),
    'LmsCompletionReadsController.current': async (p, c) =>
      (await completions(p)).current(auth(c), { ...at(c), ...completion }),
    'LmsCompletionReadsController.history': async (p, c) =>
      (await completions(p)).history(auth(c), { ...at(c), ...completion }),
    'LmsCompletionReadsController.version': async (p, c) =>
      (await completions(p)).version(auth(c), 1, { ...at(c), ...completion }),
    'LmsMediaReadsController.current': async (p, c) =>
      (await medias(p)).current(auth(c), { ...at(c), ...media }),
    'LmsMediaReadsController.history': async (p, c) =>
      (await medias(p)).history(auth(c), { ...at(c), ...media }),
    'LmsMediaReadsController.version': async (p, c) =>
      (await medias(p)).version(auth(c), 1, { ...at(c), ...media }),
    'LmsGovernanceController.publish': async (p, c) =>
      (await governance(p)).publish(roles(c), 'lms_transfer_limits', {
        schoolId: at(c).schoolId,
        intentId: randomUUID(),
        baseVersion: 0,
        sourceRef: 'source-1',
        reason: 'School review',
      }),
    'LmsGovernanceController.current': async (p, c) =>
      (await governance(p)).current(
        await scoped(p, c),
        'lms_transfer_limits',
        at(c),
      ),
    'LmsGovernanceController.history': async (p, c) =>
      (await governance(p)).history(
        await scoped(p, c),
        'lms_transfer_limits',
        at(c),
      ),
    'LmsGovernanceController.version': async (p, c) =>
      (await governance(p)).version(
        await scoped(p, c),
        'lms_transfer_limits',
        1,
        at(c),
      ),
  };
  const call = calls[name];
  if (!call) throw new Error(`no LMS call for ${name}`);
  return call;
}

const CALLERS: Record<string, Caller> = {
  positive: {},
  namedPerson: { person: PERSON },
  siblingSchool: { school: SIBLING },
  foreignTenant: { tenant: FOREIGN },
  impersonated: { impersonated: true },
};

export const proveLmsRefusal: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const call = refusedCall(route);
  const actual: Record<string, string> = {};
  for (const [name, caller] of Object.entries(CALLERS))
    actual[name] = await answer(() => call(school().prisma, caller));
  const area = route.controller.name;
  // The governance reads are bound: only the family's named approver passes
  // the school scope; with nothing published, one version is a plain 404.
  if (
    route.controller === LmsGovernanceController &&
    route.handler.name !== 'publish'
  )
    return {
      actual,
      expected: {
        positive: '404',
        namedPerson:
          {
            history: 'ADMIT',
            current: '409 GOVERNANCE_POLICY_NOT_PUBLISHED',
          }[route.handler.name] ?? '404',
        siblingSchool: '404',
        foreignTenant: '404',
        impersonated: '403',
      },
    };
  // Publication is bound: the named approver passes, and no draft is stored.
  if (route.controller === LmsGovernanceController)
    return {
      actual,
      expected: {
        positive: '403 APPROVER_NOT_NAMED',
        namedPerson: '409 PUBLISHED_SOURCE_REQUIRED',
        siblingSchool: '404',
        foreignTenant: '404',
        impersonated: '403',
      },
    };
  const closed = area.startsWith('LmsAccess')
    ? '409 LMS.ACCESS.OPERATION_NOT_AVAILABLE'
    : '409 LMS_EVIDENCE_OPERATION_NOT_AVAILABLE';
  return {
    actual,
    expected: {
      positive: closed,
      namedPerson: closed,
      siblingSchool: '404',
      foreignTenant: '404',
      impersonated: '403',
    },
  };
};

const written = (schoolId: string) => ({
  schoolId,
  intentId: randomUUID(),
  baseVersion: 0,
  reason: 'School review',
  evidenceRef: 'evidence-1',
});
const hold = (schoolId: string) => ({
  ...written(schoolId),
  action: 'place' as const,
  contributionId: POST,
  holdRef: 'case-1',
});

/** One call of a governed route, after the records it needs are stored. */
async function governedCall(
  route: CompiledRoute,
  caller: Caller,
  change: 'none' | 'ownDraft' | 'revoked',
): Promise<string> {
  const data = school();
  const writes = await controllerOf(
    LmsGovernedRecordsModule,
    LmsGovernedRecordsController,
    data.prisma,
  );
  const reads = await controllerOf(
    LmsGovernedRecordsModule,
    LmsGovernedRecordsReadsController,
    data.prisma,
  );
  const as = (who: Caller) => requestOf<AuthenticatedRequest>(who);
  const schoolId = caller.school ?? SCHOOL;
  const drafter = change === 'ownDraft' ? { person: PERSON } : {};
  const draft = await writes.draftHold(as(drafter), hold(SCHOOL));
  const publish = (who: Caller, at: string) =>
    writes.publish(as(who), 'discussion-holds', draft.id, {
      schoolId: at,
      intentId: randomUUID(),
    });
  const method = route.handler.name;
  const drafting = method.startsWith('draft') && method !== 'draft';
  if (!drafting && method !== 'publish')
    await publish({ person: PERSON }, SCHOOL);
  // Teacher grants and nominations are both rows of the one grant store.
  if (change === 'revoked') data.approvers.db.access_grants.rows.splice(0);
  const req = as(caller);
  const query = { schoolId };
  const calls: Record<string, () => Promise<unknown>> = {
    pending: () =>
      reads.pending(req, 'offline-quiz-proofs', { ...query, limit: 20 }),
    draftHold: () => writes.draftHold(req, hold(schoolId)),
    draftPlan: () =>
      writes.draftPlan(req, {
        ...written(schoolId),
        action: 'approve',
        planKey: 'plan-1',
        policyRef: 'policy-v1',
        items: [{ kind: 'contribution', contributionId: POST }],
      }),
    draftProof: () =>
      writes.draftProof(req, {
        ...written(schoolId),
        action: 'record',
        profileId: 'profile-1',
        proofKind: 'anti_replay',
        receiptRef: 'receipt-1',
      }),
    publish: () => publish(caller, schoolId),
    draft: () => reads.draft(req, 'discussion-holds', draft.id, query),
    current: () => reads.current(req, 'discussion-holds', POST, query),
    history: () => reads.history(req, 'discussion-holds', POST, query),
    version: () => reads.version(req, 'discussion-holds', POST, 1, query),
  };
  const call = calls[method];
  if (!call) throw new Error(`no governed call for ${method}`);
  return answer(call);
}

export const proveLmsGoverned: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const method = route.handler.name;
  const drafting = method.startsWith('draft') && method !== 'draft';
  // Staff draft; only the school-named approver publishes or reads.
  const allowed: Caller = drafting ? {} : { person: PERSON };
  const callers: Record<string, Caller> = {
    positive: allowed,
    stranger: { person: STRANGER },
    siblingSchool: { ...allowed, school: SIBLING },
    foreignTenant: { ...allowed, tenant: FOREIGN },
    impersonated: { ...allowed, impersonated: true },
    ...(drafting ? {} : { staffNotNamed: { person: OTHER } }),
  };
  const actual: Record<string, string> = {};
  for (const [name, caller] of Object.entries(callers))
    actual[name] = await governedCall(route, caller, 'none');
  actual.afterRevocation = await governedCall(route, allowed, 'revoked');
  if (method === 'publish')
    actual.ownDraft = await governedCall(route, allowed, 'ownDraft');
  // The queue hides itself from anyone not named, as the school scope does.
  const hidden = method === 'pending';
  const unnamed = hidden ? '404' : '403 APPROVER_NOT_NAMED';
  const gone = hidden ? '404' : '403 APPROVER_NOT_NAMED_YET';
  // A drafter is refused by the teaching check before the school is resolved.
  const outsider = drafting ? '403 LMS.GOVERNED.DRAFTER_NOT_AUTHORISED' : '404';
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      stranger: outsider,
      siblingSchool: outsider,
      foreignTenant: outsider,
      impersonated: '403',
      ...(drafting ? {} : { staffNotNamed: unnamed }),
      afterRevocation: drafting ? outsider : gone,
      ...(method === 'publish'
        ? { ownDraft: '403 LMS.GOVERNED.SELF_APPROVAL_DENIED' }
        : {}),
    },
  };
};
