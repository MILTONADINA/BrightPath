import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { world } from '../../approver-grants/approver-grants.spec-helper';
import { compileForRequest } from '../../departments/school-records/approver-binding.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { StudentsRecordsController } from '../students-records.controller';
import { LearnerRecordReader } from './learner-record-reader';
import { LearnerRecordsModule } from './learner-records.module';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DefaultLearnerRecordAuthority,
  LEARNER_RECORD_AUTHORITY,
  type LearnerRecordAuthorityPort,
} from './learner-record-authority.port';
import { undeclaredResponseKeys } from '../../common/validation/response-projection';
import {
  LearnerRecordListDto,
  LearnerRecordVersionViewDto,
} from './dto/learner-record-response.dto';
import { LearnerRecordListService } from './learner-record-list.service';
import { memoryPrisma } from './learner-record-memory.spec-helper';
import { LearnerRecordPublicationService } from './learner-record-publication.service';
import { newWorld, TestAuthority } from './learner-record-world.spec-helper';
import { LearnerRecordController } from './learner-record.controller';
import { LearnerRecordsService } from './learner-records.service';
import { RolesGuard } from '../../auth/roles.guard';
import { ParentChildGuard } from '../../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../../common/guards/school-scoped-resource.guards';
import { StudentsService } from '../students.service';

const env = { ...process.env };
afterEach(() => {
  process.env = { ...env };
});

async function appWith(authority: LearnerRecordAuthorityPort, release = false) {
  const world = newWorld();
  const { prisma, tables } = memoryPrisma(world);
  const actor = { sub: randomUUID(), tenant_id: world.tenant };
  const moduleRef = await Test.createTestingModule({
    controllers: [LearnerRecordController],
    providers: [
      LearnerRecordsService,
      LearnerRecordPublicationService,
      LearnerRecordListService,
      { provide: PrismaService, useValue: prisma },
      { provide: LEARNER_RECORD_AUTHORITY, useValue: authority },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app: INestApplication = moduleRef.createNestApplication({
    logger: false,
  });
  app.use((req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = actor;
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  if (release) app.useGlobalGuards(new ReleaseAdmissionGuard(new Reflector()));
  await app.init();
  return { app, http: request(app.getHttpServer()), world, actor, tables };
}

const achievement = {
  achievement_type: 'academic',
  title: 'Prize',
  achievement_date: '2026-03-01',
};

describe('LR-AC-4 learner record routes', () => {
  it('refuses malformed drafts before anything is written', async () => {
    const authority = new TestAuthority();
    const t = await appWith(authority);
    authority.drafters.set(
      `${t.actor.sub}|student-achievement`,
      t.world.school,
    );
    const good = {
      intent_id: randomUUID(),
      student_id: t.world.learner,
      achievement,
    };
    for (const body of [
      { ...good, intent_id: undefined },
      { ...good, student_id: 'x' },
      { ...good, achievement: undefined },
      { ...good, achievement: { ...achievement, title: ' ' } },
      { ...good, achievement: { ...achievement, title: 'x'.repeat(256) } },
      {
        ...good,
        achievement: { ...achievement, achievement_date: '2026-02-30' },
      },
      { ...good, achievement: { ...achievement, is_public: true } },
      { ...good, action: 'DELETE' },
    ]) {
      await t.http
        .post('/learner-records/student-achievement/versions')
        .send(body)
        .expect(400);
    }
    expect(t.tables.learner_record_versions.rows).toHaveLength(0);
    const first = await t.http
      .post('/learner-records/student-achievement/versions')
      .send(good)
      .expect(201);
    const again = await t.http
      .post('/learner-records/student-achievement/versions')
      .send(good)
      .expect(201);
    expect(again.body).toEqual(first.body);
    // FR-006: the declared response DTOs drop nothing the routes answer.
    const listed = await t.http
      .get(`/learner-records/student-achievement/versions`)
      .expect(200);
    expect(undeclaredResponseKeys(LearnerRecordListDto, listed.body)).toEqual(
      [],
    );
    expect(
      undeclaredResponseKeys(LearnerRecordVersionViewDto, first.body),
    ).toEqual([]);
    expect(t.tables.learner_record_versions.rows).toHaveLength(1);
    await t.app.close();
  });

  it('drafts certificates and memberships through their own DTOs', async () => {
    const authority = new TestAuthority();
    const t = await appWith(authority);
    for (const name of [
      'student-certificate',
      'sports-team-membership',
    ] as const) {
      authority.drafters.set(`${t.actor.sub}|${name}`, t.world.school);
    }
    const team = await t.tables.sports_teams.create({
      data: { tenant_id: t.world.tenant },
    });
    const body = () => ({
      intent_id: randomUUID(),
      student_id: t.world.learner,
    });
    const certificate = { certificate_type: 'leaving', title: 'C' };
    const membership = { team_id: team.id, jersey_number: 9 };
    const certificates = '/learner-records/student-certificate/versions';
    const memberships = '/learner-records/sports-team-membership/versions';
    for (const [url, content] of [
      [
        certificates,
        { certificate: { ...certificate, issued_date: '2026-01-01' } },
      ],
      [certificates, { achievement }],
      [memberships, { membership: { ...membership, jersey_number: -1 } }],
      [memberships, {}],
    ] as const) {
      await t.http
        .post(url)
        .send({ ...body(), ...content })
        .expect(400);
    }
    await t.http
      .post(certificates)
      .send({ ...body(), certificate })
      .expect(201);
    await t.http
      .post(memberships)
      .send({ ...body(), membership })
      .expect(201);
    expect(t.tables.learner_certificate_details.rows).toEqual([
      expect.objectContaining(certificate),
    ]);
    expect(t.tables.learner_team_membership_details.rows).toEqual([
      expect.objectContaining(membership),
    ]);
    await t.app.close();
  });

  it('pages the list at 100 at most and refuses an unknown family', async () => {
    const authority = new TestAuthority();
    const t = await appWith(authority);
    authority.drafters.set(
      `${t.actor.sub}|student-achievement`,
      t.world.school,
    );
    const url = '/learner-records/student-achievement/versions';
    await t.http.get(`${url}?limit=101`).expect(400);
    // The school is derived by the server: naming one is refused.
    await t.http.get(`${url}?school_id=${t.world.school}`).expect(400);
    await t.http.get('/learner-records/other/versions').expect(400);
    const page = await t.http.get(`${url}?limit=100`).expect(200);
    expect(page.body).toEqual({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      pagination: 'LIVE_KEYSET',
    });
    await t.app.close();
  });

  it('refuses by default and carries the approver prompt to the client', async () => {
    const t = await appWith(
      new DefaultLearnerRecordAuthority({
        grantedOrganizationId: async () => null,
      }),
    );
    const draft = await t.http
      .post('/learner-records/student-achievement/versions')
      .send({
        intent_id: randomUUID(),
        student_id: t.world.learner,
        achievement,
      })
      .expect(403);
    expect(draft.body.error.code).toBe('LEARNER_RECORD.AUTHORITY.NOT_GRANTED');
    const publish = await t.http
      .post(
        `/learner-records/student-achievement/versions/${randomUUID()}/publication`,
      )
      .send({ intent_id: randomUUID() })
      .expect(403);
    expect(publish.body.error).toMatchObject({
      code: 'LEARNER_RECORD.APPROVER.NOT_NAMED',
      details: { next_step: 'INVITE_AND_NAME_APPROVER' },
    });
    await t.app.close();
  });

  it('is refused in a release runtime before the service runs', async () => {
    process.env.VERCEL = '1';
    const t = await appWith(new TestAuthority(), true);
    const response = await t.http
      .get(`/learner-records/student-achievement/versions`)
      .expect((res) => expect([404, 503]).toContain(res.status));
    expect(response.body.error.code).toMatch(/RELEASE/);
    await t.app.close();
  });
});

describe('learner record wiring', () => {
  it('hands the student routes to the reader with the caller tenant', async () => {
    const reader = {
      certificates: jest.fn().mockResolvedValue('certificates'),
      achievements: jest.fn().mockResolvedValue('achievements'),
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [StudentsRecordsController],
      providers: [
        { provide: StudentsService, useValue: {} },
        { provide: LearnerRecordReader, useValue: reader },
        { provide: PrismaService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const controller = moduleRef.get(StudentsRecordsController);
    const request = Object.assign(Object.create(null), {
      user: { tenant_id: 'tenant-a' },
    });
    const page = { limit: 5 };
    await expect(
      controller.getCertificates('student-1', request, page),
    ).resolves.toBe('certificates');
    await expect(
      controller.getAchievements('student-1', request, page),
    ).resolves.toBe('achievements');
    expect(reader.certificates).toHaveBeenCalledWith(
      'student-1',
      'tenant-a',
      page,
    );
    expect(reader.achievements).toHaveBeenCalledWith(
      'student-1',
      'tenant-a',
      page,
    );
  });

  it('builds the module with every authority refusing', async () => {
    // The approver check reads the request, so one is registered.
    const scoped = await compileForRequest(LearnerRecordsModule, world().db);
    // Request-scoped since the approver grant is bound: resolved per request.
    const authority = await scoped.resolve<LearnerRecordAuthorityPort>(
      LEARNER_RECORD_AUTHORITY,
    );
    await expect(
      authority.draftingSchoolId('t', 'a', 'student-achievement'),
    ).resolves.toBeNull();
    await expect(
      authority.isNamedApprover('s', 'student-achievement', 'p'),
    ).resolves.toBe(false);
    expect(scoped.moduleRef.get(LearnerRecordReader)).toBeInstanceOf(
      LearnerRecordReader,
    );
  });
});
