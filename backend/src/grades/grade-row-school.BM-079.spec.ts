/**
 * BM-079: a legacy grade row is stored with the school of its class section.
 * The real controllers run behind their declared guards over one strict
 * store; only `SupabaseGuard` (the session) and the two release admissions of
 * offline replay, which the release profile keeps disabled, are replaced. Today every one of these routes admits by role
 * label, so the writers carry a role row; the grant-only refusal is recorded.
 * The `user_roles` rows are allowed here (CTO, 12-23): this work opens no
 * route, every one is label-gated, and it counts for no item.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { PrismaService } from '../prisma/prisma.service';
import * as admission from '../sync/sync-offline-admission.helper';
import { SyncRecordController } from '../sync/sync-record.controller';
import { SyncUpsertService } from '../sync/sync-upsert.service';
import { TeacherAssessmentsController } from '../teacher/teacher-assessments.controller';
import { TeacherAssessmentsService } from '../teacher/teacher-assessments.service';
import { TeacherGradesService } from '../teacher/teacher-grades.service';
import { TeacherService } from '../teacher/teacher.service';
import { GradesCrudService } from './grades-crud.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesReadController } from './grades-read.controller';
import { GradesReadsService } from './grades-reads.service';
import { requireGradeRowOrganizations } from './grades-row-organization.helper';
import { GradesWorkflowController } from './grades-workflow.controller';
import { GradesController } from './grades.controller';
import { GradesService } from './grades.service';
import {
  ID,
  T,
  gradeSchoolPrisma,
  seedGradeSchools,
  type Row,
} from './grade-row-school.spec-helper';

async function boot(tables: Record<string, Row[]>): Promise<INestApplication> {
  const prisma = gradeSchoolPrisma(tables) as never;
  const audit = { log: jest.fn(), logAction: jest.fn() } as never;
  const ownership = new GradesOwnershipService(prisma);
  const crud = new GradesCrudService(prisma, audit, {} as never, ownership);
  const none = {} as never;
  const grades = new GradesService(
    crud,
    new GradesReadsService(prisma),
    none,
    none,
    none,
  );
  const saving = new TeacherAssessmentsService(
    prisma,
    none,
    new TeacherGradesService(prisma, ownership, audit),
    none,
  );
  const module = await Test.createTestingModule({
    controllers: [
      TeacherAssessmentsController,
      SyncRecordController,
      GradesReadController,
      GradesController,
      GradesWorkflowController,
    ],
    providers: [
      { provide: PrismaService, useValue: prisma },
      { provide: AuditService, useValue: audit },
      {
        provide: TeacherService,
        useValue: {
          saveGrades: saving.saveGrades.bind(saving),
        },
      },
      { provide: GradesService, useValue: grades },
      { provide: GradesOwnershipService, useValue: ownership },
      {
        provide: SyncUpsertService,
        useValue: new SyncUpsertService(prisma, audit),
      },
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(OfflineRecoveryAdmissionGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user?: object;
          tenantId?: string;
        }>();
        req.user = { sub: req.headers['x-who'], tenant_id: T };
        req.tenantId = T;
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  await app.init();
  return app;
}

describe('BM-079 a legacy grade row carries the school of its class section', () => {
  let tables: Record<string, Row[]>;
  let app: INestApplication;

  beforeEach(async () => {
    jest
      .spyOn(admission, 'assertSyncReplayAdmitted')
      .mockImplementation(() => undefined);
    tables = seedGradeSchools();
    app = await boot(tables);
  });
  afterEach(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  const http = () => request(app.getHttpServer());
  const save = (who: string) =>
    http()
      .post(`/teacher/assessments/${ID.assessment}/grades`)
      .set('x-who', who)
      .send({ grades: [{ student_id: ID.learner, marks: 71 }] });
  const push = (who: string, section = ID.sectionA) =>
    http().post('/sync/record/grades').set('x-who', who).send({
      id: ID.syncGrade,
      student_id: ID.otherLearner,
      subject_id: ID.subject,
      assessment_id: ID.assessmentSync,
      class_section_id: section,
      term_id: ID.term,
      marks_obtained: 64,
      max_marks: 100,
    });
  const headSees = async () => {
    const res = await http().get('/grades').set('x-who', ID.head);
    expect(res.status).toBe(200);
    const body = res.body as { data?: { id: string }[] };
    return (body.data ?? (res.body as { id: string }[])).map((row) => row.id);
  };

  it('BM-079 a saved grade carries its school and the leadership list, update and publish reach it', async () => {
    const saved = await save(ID.teacher);
    expect([saved.status, saved.body]).toEqual([201, expect.anything()]);
    const [row] = tables.grades;
    expect(row.organization_id).toBe(ID.schoolA);
    const id = String(row.id);
    expect(await headSees()).toContain(id);

    const patched = await http()
      // PATCH is a draft edit: it needs the draft grant, which the teacher holds.
      .patch(`/grades/${id}`)
      .set('x-who', ID.teacher)
      .send({ remarks: 'Checked' });
    expect(patched.status).toBe(200);
    const published = await http()
      .post(`/grades/${id}/publish`)
      .set('x-who', ID.head);
    expect(published.status).toBe(201);
    expect(row.verified_by).toBe(ID.head);
    // DELETE /grades/:id is closed to everyone: feature 01 names no capability
    // for erasing a grade, so no school predicate is reachable through it.
    const removed = await http()
      .delete(`/grades/${id}`)
      .set('x-who', ID.teacher);
    expect(removed.status).toBe(403);
    expect(row.deleted_at).toBeNull();
  }, 60_000);

  it('BM-079 a sync-created grade carries its school and the leadership list sees it', async () => {
    const res = await push(ID.teacher);
    expect([res.status, res.body]).toEqual([201, expect.anything()]);
    const [row] = tables.grades;
    expect(row.organization_id).toBe(ID.schoolA);
    expect(await headSees()).toContain(String(row.id));
  }, 60_000);

  it('BM-079 a sibling section in a sync push never decides the school', async () => {
    // The server replaces the client's section with the learner's enrolment.
    expect((await push(ID.teacher, ID.sectionB)).status).toBe(201);
    const [row] = tables.grades;
    expect([row.class_section_id, row.organization_id]).toEqual([
      ID.sectionA,
      ID.schoolA,
    ]);
  }, 60_000);

  it('BM-079 an assessment of a sibling school is refused and nothing is stored', async () => {
    tables.assessments.forEach((row) => {
      row.organization_id = ID.schoolB;
      row.class_section_id = ID.classB;
      row.subjects = {
        tenant_id: T,
        departments: { tenant_id: T, organization_id: ID.schoolB },
      };
    });
    const statuses = [
      (await save(ID.teacher)).status,
      (await push(ID.teacher, ID.sectionB)).status,
    ];
    expect(statuses.every((status) => status >= 400 && status < 500)).toBe(
      true,
    );
    expect(tables.grades).toEqual([]);
  }, 60_000);

  it('BM-079 a section that names no school is refused, never stored without one', async () => {
    const refused = requireGradeRowOrganizations(
      gradeSchoolPrisma(tables) as never,
      T,
      [ID.sectionA, ID.sectionOrphan],
    );
    await expect(refused).rejects.toMatchObject({
      code: 'VALIDATION.FIELD_INVALID',
    });
  });

  it('BM-079 today a grant-only teacher is refused by the role guard on both write routes', async () => {
    const saved = await save(ID.grantOnly);
    const pushed = await push(ID.grantOnly);
    expect([saved.status, pushed.status]).toEqual([403, 403]);
    expect(tables.grades).toEqual([]);
  }, 60_000);
});
