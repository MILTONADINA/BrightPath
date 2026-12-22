import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DefaultLearnerRecordAuthority,
  LEARNER_RECORD_AUTHORITY,
  type LearnerRecordAuthorityPort,
} from './learner-record-authority.port';
import { LearnerRecordListService } from './learner-record-list.service';
import { memoryPrisma } from './learner-record-memory.spec-helper';
import { LearnerRecordPublicationService } from './learner-record-publication.service';
import { newWorld, TestAuthority } from './learner-record-world.spec-helper';
import { LearnerRecordController } from './learner-record.controller';
import { LearnerRecordsService } from './learner-records.service';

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
    expect(t.tables.learner_record_versions.rows).toHaveLength(1);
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
    const school = `school_id=${t.world.school}`;
    await t.http.get(`${url}?${school}&limit=101`).expect(400);
    await t.http.get(`${url}`).expect(400);
    await t.http.get(`/learner-records/other/versions?${school}`).expect(400);
    const page = await t.http.get(`${url}?${school}&limit=100`).expect(200);
    expect(page.body).toEqual({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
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
      .send({ intent_id: randomUUID(), school_id: t.world.school })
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
      .get(
        `/learner-records/student-achievement/versions?school_id=${t.world.school}`,
      )
      .expect((res) => expect([404, 503]).toContain(res.status));
    expect(response.body.error.code).toMatch(/RELEASE/);
    await t.app.close();
  });
});
