import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';

/**
 * Auth & Health E2E Tests
 *
 * Tests public endpoints (health, root) and auth-related flows.
 * These tests boot a real NestJS app against the test database.
 */
describe('Auth & Health (e2e)', () => {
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

  // ── Health Endpoints ───────────────────────────────────

  // All successful responses flow through ResponseInterceptor (CommonModule)
  // which wraps payloads as { success, data, meta }. Assertions read .data.*

  describe('GET /health', () => {
    it('should return status ok', () => {
      return request(app.getHttpServer())
        .get('/health')
        .expect(200)
        .expect((res) => {
          expect(res.body.data.status).toBe('ok');
          expect(res.body.data.timestamp).toBeDefined();
        });
    });
  });

  describe('GET /health/detailed', () => {
    it('should return detailed health with checks object', () => {
      return request(app.getHttpServer())
        .get('/health/detailed')
        .expect(200)
        .expect((res) => {
          expect(res.body.data.status).toMatch(/healthy|degraded|unhealthy/);
          expect(res.body.data.checks).toBeDefined();
          expect(res.body.data.uptime).toBeGreaterThanOrEqual(0);
        });
    });
  });

  // ── Root Endpoint ──────────────────────────────────────

  describe('GET /', () => {
    it('should return API welcome message', () => {
      return request(app.getHttpServer())
        .get('/')
        .expect(200)
        .expect((res) => {
          expect(res.body.data.message).toBeDefined();
        });
    });
  });

  // ── Auth Guard Behavior ────────────────────────────────

  describe('Protected endpoints without token', () => {
    // NOTE: No `GET /auth/me` route exists — permissions are checked via
    // `POST /auth/permissions/check` below. Dropping the obsolete /auth/me
    // assertion keeps the guard contract tested without claiming a route
    // that the controllers never exposed.

    it('POST /auth/permissions/check should return 401 without bearer token', () => {
      return request(app.getHttpServer())
        .post('/auth/permissions/check')
        .send({ permission: 'read', resource: 'students' })
        .expect(401);
    });
  });

  // ── Contact Form (Public) ──────────────────────────────

  describe('POST /contact', () => {
    it('should accept a valid contact form submission', () => {
      return request(app.getHttpServer())
        .post('/contact')
        .send({
          name: 'E2E Test User',
          email: 'e2e@test.example',
          schoolName: 'Test Academy',
          country: 'KE',
          message: 'This is an E2E test message.',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.success).toBe(true);
        });
    });

    it('should reject missing required fields', () => {
      return request(app.getHttpServer())
        .post('/contact')
        .send({ email: 'bad@test.example' })
        .expect(400);
    });

    it('should reject invalid email', () => {
      return request(app.getHttpServer())
        .post('/contact')
        .send({
          name: 'Test',
          email: 'not-an-email',
          message: 'Hello',
        })
        .expect(400);
    });
  });
});
