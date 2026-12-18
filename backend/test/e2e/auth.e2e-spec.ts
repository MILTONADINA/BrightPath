import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { EmailService } from '../../src/communication/email/email.service';
import { PrismaService } from '../../src/prisma/prisma.service';

// Common API envelope for typing the supertest response body.
interface ApiEnvelope<T = unknown> {
  success: boolean;
  data: T;
}
interface HealthData {
  status: string;
  timestamp: string;
}
interface DetailedHealthData {
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: Record<string, unknown>;
  uptime: number;
}
interface RootData {
  message: string;
}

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
          const body = res.body as ApiEnvelope<HealthData>;
          expect(body.data.status).toBe('ok');
          expect(body.data.timestamp).toBeDefined();
        });
    });
  });

  describe('GET /health/detailed', () => {
    it('should return detailed health with checks object', () => {
      return request(app.getHttpServer())
        .get('/health/detailed')
        .expect(200)
        .expect((res) => {
          const body = res.body as ApiEnvelope<DetailedHealthData>;
          expect(body.data.status).toMatch(/healthy|degraded|unhealthy/);
          expect(body.data.checks).toBeDefined();
          expect(body.data.uptime).toBeGreaterThanOrEqual(0);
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
          const body = res.body as ApiEnvelope<RootData>;
          expect(body.data.message).toBeDefined();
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
    // 503, not 410 (FR-017; src/contact/contact-form-paused.ts): the form is
    // unavailable while paused, not gone. src/app.controller.spec.ts:82 pins it.
    it('should refuse a valid submission with the 503 paused envelope and store nothing', async () => {
      const sendEmail = jest.spyOn(app.get(EmailService), 'sendEmail');
      const queryRaw = jest.spyOn(app.get(PrismaService), '$queryRaw');
      const executeRaw = jest.spyOn(app.get(PrismaService), '$executeRaw');

      const res = await request(app.getHttpServer())
        .post('/contact')
        .send({
          name: 'E2E Test User',
          email: 'e2e@test.example',
          schoolName: 'Test Academy',
          country: 'KE',
          message: 'This is an E2E test message.',
        })
        .expect(503);

      expect(res.body).toMatchObject({
        success: false,
        data: null,
        error: { code: 'CONTACT_FORM_PAUSED' },
      });
      expect(sendEmail).not.toHaveBeenCalled();
      const wroteSupportTickets = [
        ...queryRaw.mock.calls,
        ...executeRaw.mock.calls,
      ].some(([sql]) => JSON.stringify(sql).includes('support_tickets'));
      expect(wroteSupportTickets).toBe(false);
      jest.restoreAllMocks();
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
