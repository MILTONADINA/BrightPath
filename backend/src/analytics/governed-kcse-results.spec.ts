import { HttpException, INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import {
  MemoryTable,
  asPrisma,
  governedMemory,
} from '../release-control/governed/testing/governed-memory.spec-helper';
import { GovernedKcseAnalyticsService } from './governed-kcse-analytics.service';
import { KcseAnalyticsService } from './kcse-analytics.service';
import {
  governedApp,
  servedInRelease,
} from '../release-control/governed/testing/governed-http.spec-helper';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import type { SchoolRecordAuthority } from '../release-control/governed/governed.ports';
import { PrismaService } from '../prisma/prisma.service';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { scopedKcseRows } from './kcse-analytics-scope.helper';
import { governedKcseRows } from './governed-kcse-rows.helper';
import { KcseResultsService } from './governed-kcse-results.service';
import { KcseResultsController } from './governed-kcse-results.controller';
import type { DraftKcseResultDto } from './dto/governed-kcse-results.dto';

const TENANT = randomUUID();
const OTHER_TENANT = randomUUID();
const SCHOOL_A = randomUUID();
const SCHOOL_B = randomUUID();
const STUDENT_A = randomUUID();
const STUDENT_B = randomUUID();
const LEFT = randomUUID();
const SUBJECT = randomUUID();
const FOREIGN_SUBJECT = randomUUID();
const DRAFTER = randomUUID();
const APPROVER = randomUUID();
const scopeA = { tenantId: TENANT, organizationId: SCHOOL_A };
const scopeB = { tenantId: TENANT, organizationId: SCHOOL_B };

const authority: SchoolRecordAuthority = {
  canDraft: async (_s, person) => person === DRAFTER,
  isNamedApprover: async (_s, _f, person) =>
    [APPROVER, DRAFTER].includes(person),
};

function setup(port: SchoolRecordAuthority | undefined = authority) {
  const tables = {
    students: new MemoryTable(),
    subjects: new MemoryTable(),
    kcse_results: new MemoryTable(),
    organizations: new MemoryTable(),
  };
  const student = (id: string, school: string, deleted: Date | null = null) =>
    tables.students.rows.push({
      id,
      tenant_id: TENANT,
      organization_id: school,
      deleted_at: deleted,
    });
  student(STUDENT_A, SCHOOL_A);
  student(STUDENT_B, SCHOOL_B);
  student(LEFT, SCHOOL_A, new Date());
  tables.subjects.rows.push(
    { id: SUBJECT, tenant_id: TENANT },
    { id: FOREIGN_SUBJECT, tenant_id: OTHER_TENANT },
  );
  tables.organizations.rows.push({ id: SCHOOL_A, tenant_id: TENANT });
  const db = governedMemory(tables);
  const prisma = asPrisma(db);
  const service = new KcseResultsService(
    prisma,
    new GovernedRecords(prisma),
    port,
  );
  return { db, prisma, service };
}

type Setup = ReturnType<typeof setup>;

const body = (over: Partial<DraftKcseResultDto> = {}): DraftKcseResultDto => ({
  organizationId: SCHOOL_A,
  action: 'RECORD',
  studentId: STUDENT_A,
  subjectId: SUBJECT,
  year: 2030,
  meanScore: 61.5,
  grade: 'G1',
  points: 7,
  ...over,
});

async function publish(s: Setup, over: Partial<DraftKcseResultDto> = {}) {
  const draft = await s.service.draft(
    scopeA,
    DRAFTER,
    randomUUID(),
    body(over),
  );
  return s.service.publish(scopeA, APPROVER, randomUUID(), draft.id);
}

const contextFor = (
  tenantId: string,
  school?: string,
): AnalyticsAccessContext => ({
  tenantId,
  userId: DRAFTER,
  authorizedRoleRows: [],
  organizationScope: {
    tenantWide: !school,
    organizationIds: school ? [school] : [],
  },
});

const read = (s: Setup, school?: string, tenant = TENANT) =>
  scopedKcseRows(
    s.prisma,
    tenant,
    2030,
    school ? contextFor(tenant, school) : undefined,
    governedKcseRows(s.prisma),
  );

const legacy = (student: string, grade: string) => ({
  tenant_id: TENANT,
  year: 2030,
  student_id: student,
  subject_id: SUBJECT,
  mean_score: null,
  grade,
  points: 1,
  stream: null,
});

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code: string }).code;
  }
  return 'NO_REFUSAL';
}

describe('J116 governed national exam results', () => {
  it('GR-09 only the governed analytics service reads published results', async () => {
    const s = setup();
    await publish(s);
    const context = contextFor(TENANT);
    const year = (service: KcseAnalyticsService) =>
      service.getYear(DRAFTER, 2030, context);
    expect(await year(new KcseAnalyticsService(s.prisma))).toBeNull();
    const governed = new GovernedKcseAnalyticsService(
      s.prisma,
      governedKcseRows(s.prisma),
    );
    expect((await year(governed))?.totalCandidates).toBe(1);
    const unbound = new GovernedKcseAnalyticsService(s.prisma);
    expect(await year(unbound)).toBeNull();
  });

  it('GR-AC3 a draft is not read and none in force reads as before', async () => {
    const s = setup();
    s.db.kcse_results.rows.push(legacy(STUDENT_A, 'OLD'));
    await s.service.draft(scopeA, DRAFTER, randomUUID(), body());
    expect((await read(s)).map((r) => r.grade)).toEqual(['OLD']);
  });

  it('GR-09 an upper-case learner or subject id replaces and withdraws the legacy row', async () => {
    const s = setup();
    s.db.kcse_results.rows.push(legacy(STUDENT_A, 'OLD'));
    // A uuid column matches any letter case; the memory table does not.
    for (const table of [s.db.students, s.db.subjects]) {
      const find = table.findFirst.bind(table);
      jest.spyOn(table, 'findFirst').mockImplementation((args) =>
        find({
          ...args,
          where: { ...args?.where, id: String(args?.where?.id).toLowerCase() },
        }),
      );
    }
    const app: INestApplication = await governedApp(
      KcseResultsController,
      [
        { provide: KcseResultsService, useValue: s.service },
        { provide: PrismaService, useValue: s.db },
      ],
      () => ({
        user: { sub: actor, tenant_id: TENANT },
        organizationScope: { tenantWide: true, organizationIds: [] },
      }),
    );
    let actor = DRAFTER;
    const send = async (over: object) => {
      actor = DRAFTER;
      const draft = await request(app.getHttpServer())
        .post('/kcse-results/drafts')
        .set('Idempotency-Key', randomUUID())
        .send({
          ...body(),
          studentId: STUDENT_A.toUpperCase(),
          subjectId: SUBJECT.toUpperCase(),
          ...over,
        })
        .expect(201);
      actor = APPROVER;
      const { id } = draft.body as { id: string };
      await request(app.getHttpServer())
        .post(`/kcse-results/drafts/${id}/publication`)
        .set('Idempotency-Key', randomUUID())
        .send({ organizationId: SCHOOL_A })
        .expect(201);
    };
    await send({});
    expect((await read(s, SCHOOL_A)).map((r) => r.grade)).toEqual(['G1']);
    await send({
      action: 'WITHDRAW',
      meanScore: undefined,
      grade: undefined,
      points: undefined,
    });
    expect(await read(s)).toEqual([]);
    await app.close();
  });

  it('GR-09 publish, supersede and withdraw decide what is read', async () => {
    const s = setup();
    s.db.kcse_results.rows.push(legacy(STUDENT_A, 'OLD'));
    await publish(s);
    const first = await read(s);
    expect(first.map((r) => r.grade)).toEqual(['G1']);
    expect(first[0].mean_score?.toNumber()).toBe(61.5);
    await publish(s, { grade: 'G2' });
    await s.service.draft(
      scopeA,
      DRAFTER,
      randomUUID(),
      body({ grade: 'DRAFT' }),
    );
    expect((await read(s)).map((r) => r.grade)).toEqual(['G2']);
    await publish(s, {
      action: 'WITHDRAW',
      meanScore: undefined,
      grade: undefined,
      points: undefined,
    });
    expect(await read(s)).toEqual([]);
  });

  it('GR-AC4 the student scope and tenant rules apply to published results', async () => {
    const s = setup();
    await publish(s);
    expect(await read(s, SCHOOL_A)).toHaveLength(1);
    expect(await read(s, SCHOOL_B)).toEqual([]);
    expect(await read(s, undefined, OTHER_TENANT)).toEqual([]);
  });

  it('GR-AC4 only a current learner and subject of this school and tenant are accepted', async () => {
    const s = setup();
    const draft = (over: Partial<DraftKcseResultDto>) =>
      code(s.service.draft(scopeA, DRAFTER, randomUUID(), body(over)));
    expect(await draft({ studentId: STUDENT_B })).toBe(
      'EXAM_RESULT_LEARNER_UNKNOWN',
    );
    expect(await draft({ studentId: LEFT })).toBe(
      'EXAM_RESULT_LEARNER_UNKNOWN',
    );
    expect(await draft({ subjectId: FOREIGN_SUBJECT })).toBe(
      'EXAM_RESULT_SUBJECT_UNKNOWN',
    );
    expect(s.db.school_record_drafts.rows).toEqual([]);
  });

  it('GR-AC2 refuses the drafter, unnamed people and the default port', async () => {
    const s = setup();
    const draft = await s.service.draft(scopeA, DRAFTER, randomUUID(), body());
    const by = (person: string) =>
      code(s.service.publish(scopeA, person, randomUUID(), draft.id));
    expect(await by(DRAFTER)).toBe('GOVERNED_SELF_APPROVAL_REFUSED');
    expect(await by(randomUUID())).toBe('GOVERNED_APPROVER_NOT_NAMED');
    expect(
      await code(s.service.publish(scopeB, APPROVER, randomUUID(), draft.id)),
    ).toBe('GOVERNED_RECORD_NOT_FOUND');
    const unbound = new KcseResultsService(
      s.prisma,
      new GovernedRecords(s.prisma),
    );
    expect(
      await code(unbound.draft(scopeA, DRAFTER, randomUUID(), body())),
    ).toBe('GOVERNED_DRAFTER_NOT_AUTHORIZED');
    expect(await code(unbound.list(scopeA, DRAFTER, {}))).toBe(
      'GOVERNED_DRAFTER_NOT_AUTHORIZED',
    );
    expect((await s.service.list(scopeA, APPROVER, {})).items).toHaveLength(1);
  });

  it('GR-AC5 routes validate, page at 100 and are refused in a release', async () => {
    const s = setup();
    let actor = DRAFTER;
    const app: INestApplication = await governedApp(
      KcseResultsController,
      [
        { provide: KcseResultsService, useValue: s.service },
        { provide: PrismaService, useValue: s.db },
      ],
      () => ({
        user: { sub: actor, tenant_id: TENANT },
        organizationScope: { tenantWide: true, organizationIds: [] },
      }),
    );
    const http = () => request(app.getHttpServer());
    const draft = (payload: object) =>
      http()
        .post('/kcse-results/drafts')
        .set('Idempotency-Key', randomUUID())
        .send(payload);
    await draft({ ...body(), year: 'x' }).expect(400);
    await draft({ ...body(), points: -1 }).expect(400);
    await draft({ ...body(), tenantId: TENANT }).expect(400);
    const first = await draft(body()).expect(201);
    actor = APPROVER;
    const { id } = first.body as { id: string };
    await http()
      .post(`/kcse-results/drafts/${id}/publication`)
      .set('Idempotency-Key', randomUUID())
      .send({ organizationId: SCHOOL_A })
      .expect(201);
    await http()
      .get(`/kcse-results?organizationId=${SCHOOL_A}&limit=101`)
      .expect(400);
    await http().get(`/kcse-results?organizationId=${SCHOOL_A}`).expect(200);
    await app.close();
    expect(await servedInRelease(KcseResultsController)).toEqual([]);
  });
});
