import { intake } from './options-session.spec-helper';
import { Test } from '@nestjs/testing';
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { OptionsController } from './options.controller';
import { OptionsService } from './options.service';
import { validateChoice } from './option-rules.helper';

const tenant = randomUUID(),
  school = randomUUID(),
  actor = randomUUID(),
  id = randomUUID();
const user = { sub: actor, tenant_id: tenant, impersonationSessionId: '' };
const grants = jest.fn(
  async ({
    where,
  }: {
    where: { tenant_id: string; principal_id: string; role: { in: string[] } };
  }) =>
    where.tenant_id === tenant &&
    where.principal_id === actor &&
    where.role.in.includes('school_administrator')
      ? [{ id, organization_id: school, role: 'school_administrator' }]
      : [],
);
const query = jest.fn();
const db = {
  subject_catalogue_versions: { findMany: jest.fn().mockResolvedValue([]) },
  students: { findFirst: jest.fn().mockResolvedValue({ profile_id: null }) },
  student_subject_enrollments: {
    findMany: jest.fn().mockResolvedValue([]),
    createManyAndReturn: jest
      .fn()
      .mockResolvedValue([{ id, subject_code: 'Art' }]),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  },
  $executeRaw: jest.fn().mockResolvedValue(1),
  access_grants: { findMany: grants },
  access_grant_revocations: { findMany: async () => [] },
  schools: { findMany: async () => [] },
  organizations: {
    findMany: async () => [
      { id: school, type: 'school', is_active: true, archived_at: null },
    ],
  },
  // The re-reads inside the write are answered apart from the queued rows.
  $queryRaw: (strings: TemplateStringsArray | { sql: string }, ...args: []) => {
    const sql = 'sql' in strings ? strings.sql : strings.join('?');
    if (sql.includes('auth_mfa_elevations'))
      return Promise.resolve([
        { factor_id: 'factor', elevated_at: new Date(), principal_epoch: 1 },
      ]);
    if (sql.includes('from school_option_intents')) return Promise.resolve([]);
    return query(strings, ...args) as Promise<object[]>;
  },
  $transaction: async (fn: (tx: object) => Promise<object>) => fn(db),
};
let app: INestApplication;
beforeAll(async () => {
  const session = intake(tenant, actor, () => 'fresh');
  const mod = await Test.createTestingModule({
    controllers: [OptionsController],
    providers: [
      OptionsService,
      session.provider,
      { provide: PrismaService, useValue: db },
      {
        provide: NamedApproverService,
        useValue: { isNamedApprover: async () => true },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      async canActivate(ctx: ExecutionContext) {
        await session.guard.canActivate(ctx);
        Object.assign(ctx.switchToHttp().getRequest().user, user);
        return true;
      },
    })
    .compile();
  app = mod.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();
});
afterAll(async () => app.close());
const list = (organizationId = school) =>
  request(app.getHttpServer())
    .get('/subject-options')
    .query({ organizationId, kind: 'students' });
it('AC1 lists named learners with only a school grant', async () => {
  query.mockResolvedValueOnce([{ id, name: 'Learner' }]);
  const res = await list().expect(200);
  expect(res.body).toEqual({
    data: [{ id, name: 'Learner' }],
    pagination: 'LIVE_KEYSET',
    meta: { limit: 50, hasMore: false, nextCursor: null },
  });
});
it('AC2 picker takes current school version names from the academic publication', async () => {
  query.mockResolvedValueOnce([{ id: 'FR', name: 'French' }]);
  const result = await request(app.getHttpServer())
    .get('/subject-options')
    .query({ organizationId: school, kind: 'subjects' })
    .expect(200);
  expect(result.body.data).toEqual([{ id: 'FR', name: 'French' }]);
  const [strings, inner] = query.mock.calls.at(-1);
  expect(strings.join('')).toContain('limit');
  expect(inner.sql).toContain('academic_subject_versions');
  expect(inner.sql).toContain('effective_to is null');
  expect(inner.values).toEqual(expect.arrayContaining([school, tenant]));
});
it('AC2 refuses missing, foreign, sibling and support authority before reads', async () => {
  query.mockClear();
  grants.mockResolvedValueOnce([]);
  await list().expect(403);
  user.tenant_id = randomUUID();
  await list().expect(403);
  user.tenant_id = tenant;
  await list(randomUUID()).expect(404);
  grants.mockClear();
  user.impersonationSessionId = 'support';
  await list().expect(403);
  user.impersonationSessionId = '';
  expect(grants).not.toHaveBeenCalled();
  expect(query).not.toHaveBeenCalled();
});
it('AC3 refuses the drafter even when named', async () => {
  query.mockResolvedValueOnce([{ id, drafted_by: actor }]);
  await request(app.getHttpServer())
    .post('/subject-options/publish')
    .set('Idempotency-Key', id)
    .send({ organizationId: school, id, intent_id: id, reason: 'Reviewed' })
    .expect(403)
    .expect(({ body }) => expect(body.message).toBe('SELF_PUBLICATION'));
});
const selection = {
  organizationId: school,
  id,
  groupId: randomUUID(),
  studentId: randomUUID(),
  subjects: ['Art'],
};
const post = (act: string, body: object) => {
  const intent_id = randomUUID();
  return request(app.getHttpServer())
    .post(`/subject-options/${act}`)
    .set('Idempotency-Key', intent_id)
    .send({ ...body, intent_id });
};
const groupRow = {
  id: selection.groupId,
  grade_id: randomUUID(),
  program_id: null,
  year_id: randomUUID(),
  name: 'Arts',
  minimum: 1,
  maximum: 1,
  subjects: ['Art'],
  exclusions: [],
  prerequisites: [],
};
function eligible() {
  query
    .mockResolvedValueOnce([groupRow])
    .mockResolvedValueOnce([{ id }])
    .mockResolvedValueOnce([{ code: 'Art', is_core: false }])
    .mockResolvedValueOnce([]);
}
it('AC2 denies the same selection write without a grant, across scope and in support', async () => {
  grants.mockResolvedValueOnce([]);
  await post('select', selection).expect(403);
  user.tenant_id = randomUUID();
  await post('select', selection).expect(403);
  user.tenant_id = tenant;
  await post('select', { ...selection, organizationId: randomUUID() }).expect(
    404,
  );
  grants.mockClear();
  user.impersonationSessionId = 'support';
  await post('select', selection).expect(403);
  await post('propose', selection).expect(403);
  user.impersonationSessionId = '';
  expect(grants).not.toHaveBeenCalled();
  expect(db.students.findFirst).not.toHaveBeenCalled();
});
it('AC1 creates exactly one membership and withdraws only that membership', async () => {
  const { studentId } = selection;
  eligible();
  await post('select', selection).expect(201, { id });
  const ref = { organizationId: school, id };
  const confirmed = {
    student_id: studentId,
    confirmed_at: new Date(),
    withdrawn_at: null,
  };
  query.mockResolvedValueOnce([confirmed]);
  await post('confirm', ref).expect(201);
  expect(
    db.student_subject_enrollments.createManyAndReturn,
  ).toHaveBeenCalledTimes(1);
  expect(
    db.student_subject_enrollments.createManyAndReturn,
  ).toHaveBeenCalledWith(
    expect.objectContaining({
      data: [{ tenant_id: tenant, student_id: studentId, subject_code: 'Art' }],
    }),
  );
  query
    .mockResolvedValueOnce([confirmed])
    .mockResolvedValueOnce([{ enrollment_id: id }]);
  await post('withdraw', ref).expect(201);
  expect(db.student_subject_enrollments.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        tenant_id: tenant,
        student_id: studentId,
        id: { in: [id] },
        locked: false,
        deleted_at: null,
        withdrawn_at: null,
      },
    }),
  );
});
it('AC1 learner proposals are own-record only and never enrol directly', async () => {
  db.student_subject_enrollments.createManyAndReturn.mockClear();
  db.students.findFirst.mockResolvedValueOnce(null);
  await post('propose', selection).expect(403);
  expect(db.students.findFirst).toHaveBeenLastCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        organization_id: school,
        tenant_id: tenant,
        profile_id: actor,
        id: selection.studentId,
      }),
    }),
  );
  db.students.findFirst.mockResolvedValueOnce({ profile_id: actor });
  eligible();
  await post('propose', selection).expect(201);
  expect(
    db.student_subject_enrollments.createManyAndReturn,
  ).not.toHaveBeenCalled();
});
it('AC1 drafts and independently publishes through the named approver', async () => {
  const ref = { organizationId: school, id };
  const subjects = [{ code: 'Art', is_core: false }];
  query
    .mockResolvedValueOnce([{ id }])
    .mockResolvedValueOnce(subjects)
    .mockResolvedValueOnce([{ version: 0 }]);
  await post('draft', {
    ...ref,
    gradeId: groupRow.grade_id,
    yearId: groupRow.year_id,
    name: 'Arts',
    subjects: ['Art'],
    minimum: 1,
    maximum: 1,
    exclusions: [],
    prerequisites: [],
  }).expect(201, { id });
  query
    .mockResolvedValueOnce([
      { ...groupRow, drafted_by: randomUUID(), base_version: 0 },
    ])
    .mockResolvedValueOnce([{ version: 0 }])
    .mockResolvedValueOnce(subjects);
  await post('publish', { ...ref, reason: 'Reviewed' }).expect(201, { id });
});
it('AC1 names each broken rule and accepts a satisfied prerequisite', () => {
  const group = {
    minimum: 1,
    maximum: 2,
    subjects: ['A', 'B', 'C'],
    exclusions: [{ subject: 'A', other: 'B' }],
    prerequisites: [{ subject: 'A', other: 'D' }],
  };
  for (const [codes, rule] of [
    [[], 'MINIMUM'],
    [['A', 'B', 'C'], 'MAXIMUM'],
    [['D'], 'MEMBERSHIP'],
    [['A', 'B'], 'EXCLUSION'],
    [['A'], 'PREREQUISITE'],
  ] as const)
    expect(() => validateChoice(group, [...codes], [])).toThrow(rule);
  expect(() => validateChoice(group, ['A'], ['D'])).not.toThrow();
});
it('STRUCT-SUBJ-009 refuses a subject that is core for the cohort, at draft and at publish', async () => {
  const core = [
    {
      id: 'v1',
      subject_code: 'Art',
      is_core: true,
      version_no: 1,
      grade_level_id: groupRow.grade_id,
    },
  ];
  const ref = { organizationId: school, id: randomUUID() };
  db.subject_catalogue_versions.findMany.mockResolvedValueOnce(core);
  query
    .mockResolvedValueOnce([{ id }])
    .mockResolvedValueOnce([{ code: 'Art', is_core: false }]);
  const drafted = await post('draft', {
    ...ref,
    gradeId: groupRow.grade_id,
    yearId: groupRow.year_id,
    name: 'Arts',
    subjects: ['Art'],
    minimum: 1,
    maximum: 1,
    exclusions: [],
    prerequisites: [],
  }).expect(422);
  expect(JSON.stringify(drafted.body)).toContain('CORE_SUBJECT_NOT_OPTIONAL');
  db.subject_catalogue_versions.findMany.mockResolvedValueOnce(core);
  query
    .mockResolvedValueOnce([
      { ...groupRow, drafted_by: randomUUID(), base_version: 0 },
    ])
    .mockResolvedValueOnce([{ version: 0 }])
    .mockResolvedValueOnce([{ code: 'Art', is_core: false }]);
  const published = await post('publish', {
    ...ref,
    intent_id: randomUUID(),
    reason: 'Reviewed',
  }).expect(422);
  expect(JSON.stringify(published.body)).toContain('CORE_SUBJECT_NOT_OPTIONAL');
});
