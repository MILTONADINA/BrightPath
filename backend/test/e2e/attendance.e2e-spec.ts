import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';

/**
 * Attendance E2E Tests
 *
 * Tests attendance marking endpoints.
 * All attendance endpoints require auth (SupabaseGuard), so unauthenticated
 * requests should return 401. Authenticated flow tests require a valid JWT
 * which will be available when the Supabase test project is created.
 */
describe('Attendance (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  // ── Guard Behavior (Unauthenticated) ──────────────────

  describe('Unauthenticated requests', () => {
    it('GET /attendance/records should return 401', () => {
      return request(app.getHttpServer())
        .get('/attendance/records')
        .expect(401);
    });

    it('POST /attendance/records should return 401', () => {
      return request(app.getHttpServer())
        .post('/attendance/records')
        .send({})
        .expect(401);
    });

    // FR-012: the single-status bulk mark route is absent, so it is not found.
    it('POST /attendance/records/bulk should not exist (404)', () => {
      return request(app.getHttpServer())
        .post('/attendance/records/bulk')
        .send({})
        .expect(404);
    });

    it('POST /attendance/entries should return 401', () => {
      return request(app.getHttpServer())
        .post('/attendance/entries')
        .send({})
        .expect(401);
    });

    it('POST /attendance/entries/bulk should return 401', () => {
      return request(app.getHttpServer())
        .post('/attendance/entries/bulk')
        .send([])
        .expect(401);
    });
  });

  // ── Authenticated Flow ────────────────────────────────
  // TODO: Enable these tests when Supabase test project is created
  // and a test JWT can be generated for the seeded teacher user.
  //
  // describe('Authenticated attendance marking', () => {
  //   const TEACHER_JWT = 'TODO: generate from Supabase test project';
  //
  //   it('POST /attendance/records/bulk should mark attendance for a class', () => {
  //     return request(app.getHttpServer())
  //       .post('/attendance/records/bulk')
  //       .set('Authorization', `Bearer ${TEACHER_JWT}`)
  //       .send({
  //         class_id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  //         date: '2025-10-15',
  //         entries: [
  //           { student_id: '66666666-6666-6666-6666-666666666666', status: 'present' },
  //           { student_id: '77777777-7777-7777-7777-777777777777', status: 'absent', notes: 'Family emergency' },
  //         ],
  //       })
  //       .expect(201)
  //       .expect((res) => {
  //         expect(res.body).toBeDefined();
  //       });
  //   });
  //
  //   it('GET /attendance/records should return attendance list', () => {
  //     return request(app.getHttpServer())
  //       .get('/attendance/records')
  //       .set('Authorization', `Bearer ${TEACHER_JWT}`)
  //       .query({ class_id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' })
  //       .expect(200)
  //       .expect((res) => {
  //         expect(Array.isArray(res.body.data || res.body)).toBe(true);
  //       });
  //   });
  //
  //   it('GET /attendance/stats/class/:classId should return class stats', () => {
  //     return request(app.getHttpServer())
  //       .get('/attendance/stats/class/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')
  //       .set('Authorization', `Bearer ${TEACHER_JWT}`)
  //       .expect(200);
  //   });
  // });
});
