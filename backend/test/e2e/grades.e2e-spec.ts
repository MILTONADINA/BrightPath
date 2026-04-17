import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';

/**
 * Grades E2E Tests
 *
 * Tests grade CRUD endpoints.
 * All grades endpoints require auth, so unauthenticated requests return 401.
 * Authenticated flow tests require a valid Supabase JWT.
 */
describe('Grades (e2e)', () => {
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
    it('GET /grades should return 401', () => {
      return request(app.getHttpServer())
        .get('/grades')
        .expect(401);
    });

    it('POST /grades should return 401', () => {
      return request(app.getHttpServer())
        .post('/grades')
        .send({
          student_id: '66666666-6666-6666-6666-666666666666',
          subject_id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
          assessment_id: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
          class_section_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          term_id: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
          marks_obtained: 75,
          max_marks: 100,
        })
        .expect(401);
    });

    it('POST /grades/bulk should return 401', () => {
      return request(app.getHttpServer())
        .post('/grades/bulk')
        .send([])
        .expect(401);
    });

    // NOTE: No `GET /grades/:id` route exists. GradesController exposes
    // `GET /grades/student/:studentId` and `GET /grades/average/...`, but
    // not a direct `:id` lookup. The PATCH/DELETE tests below do hit real
    // routes and continue to verify guard behavior.

    it('PATCH /grades/:id should return 401', () => {
      return request(app.getHttpServer())
        .patch('/grades/aaaa5555-bbbb-cccc-dddd-eeeeeeeeeeee')
        .send({ marks_obtained: 90 })
        .expect(401);
    });

    it('DELETE /grades/:id should return 401', () => {
      return request(app.getHttpServer())
        .delete('/grades/aaaa5555-bbbb-cccc-dddd-eeeeeeeeeeee')
        .expect(401);
    });
  });

  // ── Authenticated Flow ────────────────────────────────
  // TODO: Enable these tests when Supabase test project is created
  //
  // describe('Authenticated grade CRUD', () => {
  //   const TEACHER_JWT = 'TODO: generate from Supabase test project';
  //
  //   it('POST /grades should create a grade entry', () => {
  //     return request(app.getHttpServer())
  //       .post('/grades')
  //       .set('Authorization', `Bearer ${TEACHER_JWT}`)
  //       .send({
  //         tenant_id: '11111111-1111-1111-1111-111111111111',
  //         student_id: '66666666-6666-6666-6666-666666666666',
  //         subject_id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
  //         assessment_id: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
  //         class_section_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  //         term_id: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
  //         marks_obtained: 78,
  //         max_marks: 100,
  //       })
  //       .expect(201)
  //       .expect((res) => {
  //         expect(res.body.id).toBeDefined();
  //         expect(res.body.marks_obtained).toBe(78);
  //       });
  //   });
  //
  //   it('GET /grades should list grades with pagination', () => {
  //     return request(app.getHttpServer())
  //       .get('/grades')
  //       .set('Authorization', `Bearer ${TEACHER_JWT}`)
  //       .query({ page: 1, limit: 10 })
  //       .expect(200)
  //       .expect((res) => {
  //         expect(Array.isArray(res.body.data || res.body)).toBe(true);
  //       });
  //   });
  //
  //   it('GET /grades/:id should return a specific grade', () => {
  //     return request(app.getHttpServer())
  //       .get('/grades/aaaa5555-bbbb-cccc-dddd-eeeeeeeeeeee')
  //       .set('Authorization', `Bearer ${TEACHER_JWT}`)
  //       .expect(200)
  //       .expect((res) => {
  //         expect(res.body.marks_obtained).toBeDefined();
  //       });
  //   });
  // });
});
