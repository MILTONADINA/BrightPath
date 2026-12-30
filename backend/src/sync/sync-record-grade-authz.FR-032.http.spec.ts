/**
 * Feature 57 FR-032: the stored grade's own authorization is decided before
 * any answer about it. Through HTTP, the real RolesGuard, the real grade
 * grant and ownership checks, the real runner and error filter.
 *
 * Doubled: the provider sign-in (SupabaseGuard) and the release admission,
 * which the compiled profile denies for every sync route.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import {
  SECURITY_SCHOOL,
  SECURITY_TENANT,
  SECURITY_USER,
  securityRouteAuthentication,
} from '../common/testing/security-route-principal.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import * as admission from './sync-offline-admission.helper';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationService } from './sync-operation.service';
import { SyncRecordController } from './sync-record.controller';
import {
  gradeRouteWorld,
  ID,
  OTHER_SCHOOL,
  ownGradeBody,
  Row,
  SERVER,
  STALE,
} from './sync-record-grade-route.spec-helper';
import { SyncUpsertService } from './sync-upsert.service';

type World = ReturnType<typeof gradeRouteWorld>;

function services(w: World) {
  const audit = { log: jest.fn() };
  return {
    helper: new SyncHelperService(w.prisma),
    upsert: new SyncUpsertService(w.prisma, audit as never),
    deleteAuthz: new SyncDeleteAuthzService(w.prisma),
  };
}

async function appFor(w: World): Promise<INestApplication> {
  const s = services(w);
  const moduleRef = await Test.createTestingModule({
    controllers: [SyncRecordController],
    providers: [
      { provide: PrismaService, useValue: w.prisma },
      { provide: SyncHelperService, useValue: s.helper },
      { provide: SyncUpsertService, useValue: s.upsert },
      { provide: SyncDeleteAuthzService, useValue: s.deleteAuthz },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(securityRouteAuthentication)
    .overrideGuard(OfflineRecoveryAdmissionGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return app;
}

async function post(w: World, body: Row) {
  const app = await appFor(w);
  try {
    return await request(app.getHttpServer())
      .post('/sync/record/grades')
      .send(body);
  } finally {
    await app.close();
  }
}

/** Another class's grade id, with the caller's own valid context. */
const BORROWED = ownGradeBody({ id: ID.grade });
/** A world where a colleague entered the grade of the caller's own learner. */
async function colleagueGradeWorld(): Promise<World> {
  const w = gradeRouteWorld();
  Object.assign(w.grades.rows[0], {
    student_id: ID.student,
    class_section_id: ID.sectionMine,
    class_sections: await w.prisma.class_sections.findFirst({
      where: { id: ID.sectionMine },
    }),
  });
  return w;
}

beforeEach(() => {
  jest
    .spyOn(admission, 'assertSyncReplayAdmitted')
    .mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('FR-032 POST /sync/record/grades: another teacher’s grade', () => {
  it.each([
    ['its id in my context, no base', BORROWED],
    [
      'its id in my context, stale base',
      { ...BORROWED, _base_updated_at: STALE },
    ],
  ])('%s: refused, nothing disclosed or stored', async (_name, body) => {
    const w = gradeRouteWorld();

    const res = await post(w, body);

    expect(res.status).toBe(403);
    expect(res.text).not.toContain('PRIVATE');
    expect(res.text).not.toContain('conflict_id');
    expect(w.conflicts.rows).toEqual([]);
    expect(w.grades.update).not.toHaveBeenCalled();
  });

  it('a colleague’s grade for my own learner, stale base: refused, nothing disclosed or stored', async () => {
    const w = await colleagueGradeWorld();

    const res = await post(w, { ...BORROWED, _base_updated_at: STALE });

    expect(res.status).toBe(403);
    expect(res.text).not.toContain('PRIVATE');
    expect(w.conflicts.rows).toEqual([]);
  });

  it('the caller’s own grade without a base: 409 naming the stored conflict', async () => {
    const w = await colleagueGradeWorld();
    w.grades.rows[0].entered_by = SECURITY_USER;

    const res = await post(w, BORROWED);

    expect(res.status).toBe(409);
    expect(res.body.error.details.conflict_id).toBe(w.conflicts.rows[0].id);
    expect(res.body.error.details.server_updated_at).toBe(SERVER.toISOString());
  });

  it('a holder of the stored grant alone, with no role row, is refused', async () => {
    const w = gradeRouteWorld({ roleRow: false });

    const res = await post(w, ownGradeBody());

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('OPERATION.NOT_PERMITTED');
    expect(w.conflicts.rows).toEqual([]);
  });
});

/** The caller is a school administrator of their own school only. */
function schoolAdminWorld(stored: Row): World {
  const w = gradeRouteWorld();
  Object.assign(w.roleRows[0], { role: 'school_admin' });
  Object.assign(w.grades.rows[0], stored);
  return w;
}

/** The stored grade, moved to a second school of the same tenant. */
const elsewhere = (over: Row): Row => ({
  organization_id: OTHER_SCHOOL,
  class_sections: {
    classes: { organization_id: OTHER_SCHOOL },
    programs: null,
  },
  ...over,
});

const DELETED = { deleted_at: SERVER };
const WITHDRAWN = { deleted_at: SERVER, withdrawn_at: SERVER };

describe('FR-032 a deleted grade of another school is not answered', () => {
  it.each([
    ['soft-deleted', DELETED],
    ['withdrawn', WITHDRAWN],
  ])('%s: refused, nothing disclosed or stored', async (_name, state) => {
    const w = schoolAdminWorld(elsewhere(state));

    const res = await post(w, BORROWED);

    expect(res.status).toBe(403);
    expect(res.text).not.toContain('PRIVATE');
    expect(res.text).not.toContain('server_');
    expect(res.text).not.toContain('conflict_id');
    expect(w.conflicts.rows).toEqual([]);
    expect(w.grades.update).not.toHaveBeenCalled();
  });

  it.each([
    ['soft-deleted', DELETED],
    ['withdrawn', WITHDRAWN],
  ])(
    '%s in the administrator’s own school: a conflict with no content',
    async (_name, state) => {
      // The stored grade is the body's own learner and section.
      const w = schoolAdminWorld({
        ...state,
        student_id: ID.student,
        class_section_id: ID.sectionMine,
      });

      const res = await post(w, BORROWED);

      expect(res.status).toBe(409);
      expect(res.body.error.details).not.toHaveProperty('server_record');
      expect(res.text).not.toContain('PRIVATE');
    },
  );
});

describe('FR-032 a programme-section grade conflict is filed in its school', () => {
  it('stores the programme’s school, never none', async () => {
    const w = schoolAdminWorld({
      organization_id: null,
      class_sections: {
        classes: null,
        programs: { organization_id: SECURITY_SCHOOL },
      },
    });

    const res = await post(w, BORROWED);

    expect(res.status).toBe(409);
    expect(w.conflicts.rows[0].organization_id).toBe(SECURITY_SCHOOL);
  });
});

describe('FR-032 POST /sync/intents: another teacher’s grade', () => {
  it.each([
    ['its id in my context, stale base', () => gradeRouteWorld()],
    ['a colleague’s grade for my learner, stale base', colleagueGradeWorld],
  ])('%s: refused, no conflict stored', async (_name, build) => {
    const w = await build();
    const body = BORROWED;
    const s = services(w);
    const operations = new SyncOperationService(
      s.helper,
      s.upsert,
      s.deleteAuthz,
      w.prisma,
    );

    await expect(
      operations.submit(
        {
          operation_id: 'grades.upsert',
          intent_id: ID.fresh,
          idempotency_key: 'intent-grade-authz',
          semantic_digest: semanticDigest('grades.upsert', ID.grade, body),
          sequence: 1,
          dependencies: [],
          record_id: ID.grade,
          payload: body,
          base_version: STALE,
        },
        SECURITY_USER,
        SECURITY_TENANT,
        ['teacher'],
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(w.conflicts.rows).toEqual([]);
  });
});
