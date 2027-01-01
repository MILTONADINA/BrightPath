/**
 * Feature 41 FR-009f (screens of a school-named approver): every family of the
 * one table puts its screen's list operation on the menu of the person the
 * acting school named, and of nobody else. Replaced: the database and
 * authentication; the capability route and the approver reader are the real ones.
 */
import { type ExecutionContext, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import {
  at,
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { policySnapshotFor } from '../learner-membership/testing/progression-policy-world';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { RECORD_SCREEN_APPROVER_LISTS } from './record-screen-publication.helper';
import { UxJourneysModule } from './ux-journeys.module';
import { listed } from './grant-rows.spec-helper';
import { buildProgressionPolicyWorld } from '../learner-membership/testing/progression-policy-world';
import { recordScreensPublishedTo } from './record-screen-publication.helper';

jest.setTimeout(300_000);

type Row = Record<string, unknown>;

interface Caller {
  students?: Row[];
  grants?: Row[];
  revoked?: boolean;
  actingAt?: string;
  /** No role row, no grant: nothing names the session's school. */
  labelFree?: boolean;
  user?: Row;
}

function database({
  students,
  grants = [],
  revoked,
  actingAt = SCHOOL,
  labelFree,
}: Caller) {
  const seeded = world();
  const held = grants.map((grant) =>
    seeded.seed({ role: null, principal_id: PERSON, ...grant }),
  );
  if (revoked)
    for (const row of held)
      seeded.db.access_grant_revocations.rows.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id: row.id,
        revoked_at: new Date(Date.now() - 1000),
      });
  if (!labelFree)
    seeded.seed({
      role: 'teacher',
      principal_id: PERSON,
      organization_id: actingAt,
      operations: [],
    });
  seeded.db.user_roles.rows.splice(0);
  const none = {
    findMany: () => Promise.resolve([]),
    findFirst: () => Promise.resolve(null),
    findUnique: () => Promise.resolve(null),
  };
  const profiles = seeded.db.profiles;
  return Object.assign(seeded.db, {
    profiles: {
      ...profiles,
      findUnique: (args: { where: Row }) => profiles.findFirst(args),
    },
    tenants: {
      ...none,
      findUnique: () => Promise.resolve({ status: 'active', is_active: true }),
    },
    students: listed(students ?? []),
    tenant_security_settings: none,
    public_users: none,
    user_sessions: none,
    user_mfa: none,
    tenant_owner_records: none,
    access_grants: listed(seeded.db.access_grants.rows as Row[]),
  });
}

async function menu(caller: Caller): Promise<string[]> {
  const built = await Test.createTestingModule({ imports: [UxJourneysModule] })
    .useMocker(() => ({}))
    .overrideProvider(PrismaService)
    .useValue(database(caller))
    .overrideProvider(ReleaseAuthorityProfileReader)
    .useValue({ installed: () => false })
    .overrideProvider(RELEASE_ADMISSION_SET)
    .useValue({ projection: new Set(['BP-REPORT-VIEW-001']) })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        attachSnapshot(
          context.switchToHttp().getRequest<object>(),
          policySnapshotFor({
            id: PERSON,
            tenantId: TENANT,
            schoolId: caller.labelFree
              ? (null as unknown as string)
              : (caller.actingAt ?? SCHOOL),
          }),
        );
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: PERSON,
          userId: PERSON,
          tenant_id: TENANT,
          ...caller.user,
        };
        return true;
      },
    })
    .compile();
  const app = built.createNestApplication();
  await app.init();
  try {
    const res = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    ).get('/me/capabilities?surface=portal');
    expect(res.status).toBe(200);
    return (res.body as { items: { operation_id: string }[] }).items.map(
      (item) => item.operation_id,
    );
  } finally {
    await app.close();
  }
}

it('J081 publishes mine only to an active linked learner in their own session', async () => {
  const link = {
    id: PERSON,
    profile_id: PERSON,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    current_status: 'active',
    deleted_at: null,
  };
  const mine = 'academic.options.mine';
  expect(await menu({ students: [link] })).toContain(mine);
  for (const changed of [
    { profile_id: 'other' },
    { tenant_id: 'foreign' },
    { organization_id: 'sibling' },
    { deleted_at: new Date() },
  ])
    expect(await menu({ students: [{ ...link, ...changed }] })).not.toContain(
      mine,
    );
  expect(
    await menu({
      students: [link],
      user: { impersonationSessionId: 'support' },
    }),
  ).not.toContain(mine);
});

it('J081 AC1 publishes mine to a linked learner with no role label and no grant', async () => {
  const link = {
    id: PERSON,
    profile_id: PERSON,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    current_status: 'active',
    deleted_at: null,
  };
  const mine = 'academic.options.mine';
  const own = (students: Row[], user?: Row) =>
    menu({ labelFree: true, students, user });
  await expect(own([link])).resolves.toContain(mine);
  for (const students of [
    [],
    [{ ...link, profile_id: 'other' }],
    [{ ...link, tenant_id: 'foreign' }],
    [{ ...link, current_status: 'withdrawn' }],
    [{ ...link, deleted_at: new Date() }],
  ])
    await expect(own(students)).resolves.not.toContain(mine);
  await expect(
    own([link], { impersonationSessionId: 'support' }),
  ).resolves.not.toContain(mine);
});

const day = 86_400_000;
const nomination = (family: string, over: Row = {}): Row => ({
  operations: [approverOperation(family)],
  effective_to: new Date(Date.now() + day),
  ...over,
});

const TABLE = Object.entries({
  'student-achievement': 'learner.record.version.list',
  'student-certificate': 'learner.record.version.list',
  'sports-team-membership': 'learner.record.version.list',
  staff_department: 'staffing.department_membership.version.list',
  staff_subject_assignment: 'staffing.subject_assignment.version.list',
  developmental_milestone: 'institution.milestone_definition.version.list',
  'analytics.participation_definition':
    'analytics.participation_definition.version_list',
  'security.entry_procedures': 'security.entry_procedure.draft.read',
  'security.retention_policy': 'security.retention_policy.draft.read',
  'security.round_assignments': 'security.round.assignment.read',
  'institution.programme': 'university.programme.draft_list',
  // J145/J146: both approver families share the learning access menu.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'lms.guardian_access': 'lms.access.list',
  'lms.accommodations': 'lms.access.list',
  'progression.policy': 'progression.policy.versions.list',
  'university.research_catalogue':
    'university.research_catalogue.activation_list',
  'access.duty_conflicts': 'access.duty_rules.school.draft_list',
  'academic.subject_catalogue': 'academic.subject_catalogue.draft_list',
  'lms.discussion_holds': 'lms.governed.record.list',
  'lms.discussion_retention': 'lms.governed.record.list',
  'lms.offline_quiz_proofs': 'lms.governed.record.list',
  // Feature 91 FR-022 (J161): the named approver of assessor qualifications.
  competency_assessor_qualifications:
    'tvet.assessor_qualification_request.list',
  'tvet.competency_rules': 'tvet.competency_rule_request.list',
  'tvet.evidence_invalidation': 'tvet.outcome_invalidation_request.list',
});

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('FR-009f the screens of a school-named approver', () => {
  it('J165 publishes the list for an issued drafting grant but not a bare operation', async () => {
    const p = buildProgressionPolicyWorld({ grantOnly: true });
    const { prisma, ids } = p.world;
    const writer = p.person();
    const other = p.person();
    p.grantDrafting(writer);
    p.grantRow(other, ids.school, {
      operations: ['progression.policy.approve'],
    });
    Object.assign(prisma, {
      access_grants: listed(prisma.rows('access_grants')),
    });
    const container = await Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    const screens = (id: string) =>
      recordScreensPublishedTo(
        container.get(PrismaService),
        ids.tenant,
        ids.school,
        id,
      );
    await expect(screens(writer.id)).resolves.toContain(
      'progression.policy.versions.list',
    );
    await expect(screens(other.id)).resolves.not.toContain(
      'progression.policy.versions.list',
    );
  });
  it('holds exactly the families that have a screen', () => {
    expect(RECORD_SCREEN_APPROVER_LISTS).toEqual(Object.fromEntries(TABLE));
  });

  it.each(TABLE)('the approver of %s is answered %s', async (family, list) => {
    await expect(menu({ grants: [nomination(family)] })).resolves.toContain(
      list,
    );
  });

  it.each(TABLE)('nobody else of %s is answered %s', async (family, list) => {
    const refused: Caller[] = [
      {},
      {
        grants: [nomination(family, { effective_to: at(-0.5) })],
      },
      { grants: [nomination(family)], revoked: true },
      { grants: [nomination(family)], actingAt: SIBLING },
      { grants: [nomination(family, { tenant_id: FOREIGN })] },
      { grants: [nomination(family)], user: { actorSub: 'support' } },
    ];
    const answered: number[] = [];
    for (const [index, caller] of refused.entries())
      if ((await menu(caller)).includes(list)) answered.push(index);
    expect(answered).toEqual([]);
  });

  it('answers the incident review to a holder of that grant alone', async () => {
    await expect(
      menu({ grants: [{ operations: ['security.incident.review'] }] }),
    ).resolves.toContain('security.incident.review');
    await expect(menu({})).resolves.not.toContain('security.incident.review');
  });
});
