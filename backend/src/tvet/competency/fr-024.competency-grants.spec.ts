/**
 * INV-AUTHZ-599 (feature 91 FR-024, J059): the competency routes over HTTP,
 * through the real grant guard and reader. Only SupabaseGuard is stood in, to
 * say who is signed in. Holders have access_grants rows only, never a
 * user_roles row.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { matches } from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { TvetCompetencyAttemptsController } from '../tvet-competency-attempts.controller';
import { TvetCompetencyAwardsController } from '../tvet-competency-awards.controller';
import { TvetCompetencyUnitsController } from '../tvet-competency-units.controller';
import { TvetCompetencyAccommodationsService } from './tvet-competency-accommodations.service';
import * as audit from './tvet-competency-audit.helper';
import { TvetCompetencyAttemptsService } from './tvet-competency-attempts.service';
import { TvetCompetencyAwardsService } from './tvet-competency-awards.service';
import { TvetCompetencyGrantGuard } from './tvet-competency-grant.guard';
import { TvetCompetencyOutcomesService } from './tvet-competency-outcomes.service';
import { TvetCompetencyProgressService } from './tvet-competency-progress.service';
import { TvetCompetencyUnitsService } from './tvet-competency-units.service';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = id(1);
const SCHOOL = id(2);
const SIBLING = id(3);
const LEARNER = id(4);
const UNIT = id(5);
const RULE = id(6);
const ATTEMPT = id(7);
const PROGRAM = id(8);
const ASSESSOR = id(11);
const DECIDER = id(12);
const NOBODY = id(13);
const PEOPLE = [ASSESSOR, DECIDER, NOBODY];
const staffIdOf = (user: string) => id(100 + PEOPLE.indexOf(user));

type Row = Record<string, unknown>;

const roleGrant = (user: string, school: string): Row => ({
  id: `role-${user}-${school}`,
  tenant_id: TENANT,
  organization_id: school,
  scope_kind: 'SCHOOL',
  principal_id: user,
  role: 'teacher',
  status: 'ACTIVE',
  effective_from: new Date(0),
  effective_to: null,
});
const namedGrant = (user: string, school: string, operation: string): Row => ({
  ...roleGrant(user, school),
  id: `named-${user}-${operation}`,
  role: null,
  delegable: false,
  operations: [operation],
  mfa_condition: 'REQUIRED',
});

const OPS = (name: string) => `tvet.competency.${name}`;
const GRANTS: Row[] = [
  ...PEOPLE.map((user) => roleGrant(user, SCHOOL)),
  namedGrant(ASSESSOR, SCHOOL, OPS('outcome.record')),
  namedGrant(ASSESSOR, SCHOOL, OPS('unit_version.read')),
  namedGrant(ASSESSOR, SCHOOL, OPS('unit_version.create')),
  namedGrant(ASSESSOR, SCHOOL, OPS('accommodation.approve')),
  namedGrant(ASSESSOR, SCHOOL, OPS('award.decide')),
  namedGrant(DECIDER, SCHOOL, OPS('award.decide')),
];

/** `operations: { has }` is not modelled by the shared matcher. */
function grantMatches(row: Row, where: Row): boolean {
  if (!matches(row, where)) return false;
  const text = JSON.stringify(where);
  const has = /"has":"([^"]+)"/.exec(text)?.[1];
  return (
    !has || row.role !== null || (row.operations as string[]).includes(has)
  );
}

const RULE_DEFINITION = {
  vocabulary: { competent: ['C'], notYetCompetent: ['NYC'] },
  components: [{ key: 'theory', evidenceForms: ['written'] }],
  composition: { kind: 'all', components: ['theory'] },
  accommodations: [],
  assessorAuthority: {
    requireQualification: false,
    requireIndependence: false,
    requireSecondAssessor: false,
  },
  attemptPolicy: null,
  awardRule: null,
};

describe('INV-AUTHZ-599 competency routes follow the stored grant', () => {
  let app: INestApplication;
  let assigned: boolean;
  let outcomes: Row[];
  const writes: string[] = [];
  const reads: { name: string; where: Row }[] = [];

  const rows: Record<string, () => Row | null> = {
    profiles: () => ({ status: null, archived_at: null }),
    organizations: () => ({ id: SCHOOL }),
    competency_attempts: () => ({
      id: ATTEMPT,
      student_id: LEARNER,
      unit_version_id: UNIT,
      rule_version_id: RULE,
    }),
    competency_unit_versions: () => ({ unit_key: 'WELD-1' }),
    competency_rule_versions: () => ({
      id: RULE,
      version_no: 1,
      definition: RULE_DEFINITION,
    }),
    students: () => ({ id: LEARNER }),
    programs: () => ({ id: PROGRAM }),
    student_enrollments: () => (assigned ? { id: id(50) } : null),
    competency_component_outcomes: () => outcomes[0] ?? null,
  };
  const model = (name: string) => ({
    findFirst: ({ where }: { where: { user_id?: string } & Row }) => {
      reads.push({ name, where });
      return Promise.resolve(
        name === 'staff'
          ? { id: staffIdOf(String(where.user_id)) }
          : name === 'competency_component_outcomes' && where.intent_id
            ? null
            : name === 'competency_component_outcomes' &&
                outcomes[0]?.assessor_staff_id !== where.assessor_staff_id
              ? null
              : (rows[name]?.() ?? null),
      );
    },
    findMany: ({ where }: { where: Row }) =>
      Promise.resolve(
        name === 'access_grants'
          ? GRANTS.filter((row) => grantMatches(row, where))
          : [],
      ),
    count: () => Promise.resolve(0),
    create: ({ data }: { data: Row }) => {
      writes.push(name);
      return Promise.resolve({ id: id(60), ...data });
    },
  });
  const prisma: unknown = new Proxy(
    {},
    {
      get: (_target, name: string) => {
        if (name === 'then') return undefined;
        if (name === '$transaction')
          return (work: (tx: unknown) => unknown) => work(prisma);
        return model(name);
      },
    },
  );

  beforeAll(async () => {
    jest.spyOn(audit, 'writeTvetCompetencyAudit').mockResolvedValue(undefined);
    const moduleRef = await Test.createTestingModule({
      controllers: [
        TvetCompetencyAttemptsController,
        TvetCompetencyAwardsController,
        TvetCompetencyUnitsController,
      ],
      providers: [
        TvetCompetencyAttemptsService,
        TvetCompetencyOutcomesService,
        TvetCompetencyAccommodationsService,
        TvetCompetencyAwardsService,
        TvetCompetencyProgressService,
        TvetCompetencyUnitsService,
        TvetCompetencyGrantGuard,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: object;
          }>();
          const sub = req.headers['x-actor'];
          req.user = {
            sub,
            tenant_id: TENANT,
            ...(req.headers['x-support']
              ? { actorSub: id(99), impersonationSessionId: id(98) }
              : {}),
          };
          attachSnapshot(req, {
            kind: 'request',
            subjectId: sub,
            principalTenantId: TENANT,
            mfa: {
              requireMfa: false,
              factor: null,
              sessionProven: !req.headers['x-no-factor'],
              hasVerifiedFactor: true,
            },
          } as never);
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    assigned = true;
    outcomes = [];
    writes.length = 0;
    reads.length = 0;
  });

  const outcome = (
    actor: string,
    headers: Record<string, string> = {},
    school = SCHOOL,
  ) =>
    request(app.getHttpServer())
      .post(`/tvet/attempts/${ATTEMPT}/components`)
      .set({ 'x-actor': actor, ...headers })
      .send({
        organization_id: school,
        intent_id: id(70),
        component_key: 'theory',
        value: 'C',
        evidence_form: 'written',
        evidence_refs: [id(72)],
      });
  const decide = (actor: string) =>
    request(app.getHttpServer())
      .post(`/tvet/students/${LEARNER}/awards/decisions`)
      .set({ 'x-actor': actor })
      .send({
        organization_id: SCHOOL,
        intent_id: id(71),
        program_id: PROGRAM,
        rule_version_id: RULE,
        decision: 'award',
        reason: 'complete',
      });

  it('a grant-only holder records an outcome for an assigned learner', async () => {
    await outcome(ASSESSOR).expect(201);
    expect(writes).toContain('competency_component_outcomes');
  });

  it('refuses without the grant, at another school and for support', async () => {
    await outcome(NOBODY).expect(403);
    await outcome(ASSESSOR, {}, SIBLING).expect(403);
    await outcome(ASSESSOR, { 'x-support': '1' }).expect(403);
    expect(writes).toEqual([]);
  });

  it('asks for the second factor before any write, then admits', async () => {
    const stale = await outcome(ASSESSOR, { 'x-no-factor': '1' });
    expect(stale.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(writes).toEqual([]);
    await outcome(ASSESSOR).expect(201);
  });

  it('refuses a learner outside the assigned classes', async () => {
    assigned = false;
    await outcome(ASSESSOR).expect(403);
    expect(writes).toEqual([]);
  });

  it("whoever recorded an outcome does not decide that learner's award", async () => {
    outcomes = [{ id: id(61), assessor_staff_id: staffIdOf(ASSESSOR) }];
    const res = await decide(ASSESSOR).expect(403);
    expect(res.body.message).toContain('assessor of this learner');
    expect(writes).toEqual([]);
    expect(
      reads.find((read) => read.name === 'competency_component_outcomes'),
    ).toMatchObject({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        assessor_staff_id: staffIdOf(ASSESSOR),
      },
    });
  });

  it('the assigned-class read is scoped to the school and the recorder', async () => {
    await outcome(ASSESSOR).expect(201);
    const where = reads.find((read) => read.name === 'student_enrollments')
      ?.where as { class_sections: { classes: { OR: unknown[] } & Row } };
    expect(where).toMatchObject({ tenant_id: TENANT, student_id: LEARNER });
    expect(where.class_sections.classes).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(where.class_sections.classes.OR[0]).toEqual({
      class_teacher_id: staffIdOf(ASSESSOR),
    });
  });

  it('another holder reaches the award rule (none is in force)', async () => {
    outcomes = [{ id: id(61), assessor_staff_id: staffIdOf(ASSESSOR) }];
    const res = await decide(DECIDER);
    expect(res.body.code).toBe('COMPETENCY.AWARD_NO_RULE');
  });

  it('unit versions are read with the grant', async () => {
    await request(app.getHttpServer())
      .get('/tvet/competency-unit-versions')
      .query({ organization_id: SCHOOL })
      .set({ 'x-actor': ASSESSOR })
      .expect(200);
  });

  it('the one-person create routes stay refused even with the grant', async () => {
    for (const path of [
      '/tvet/competency-units/WELD-1/versions',
      '/tvet/accommodations',
    ]) {
      await request(app.getHttpServer())
        .post(path)
        .set({ 'x-actor': ASSESSOR })
        .send({ organization_id: SCHOOL })
        .expect(403);
    }
    expect(writes).toEqual([]);
  });
});
