import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';

/**
 * Finance E2E Tests
 *
 * Tests payment creation and invoice endpoints.
 * All finance endpoints require auth, so unauthenticated requests return 401.
 * Authenticated flow tests require a valid Supabase JWT.
 */
describe('Finance (e2e)', () => {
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
    it('GET /finance/invoices should return 401', () => {
      return request(app.getHttpServer())
        .get('/finance/invoices')
        .expect(401);
    });

    it('POST /finance/invoices should return 401', () => {
      return request(app.getHttpServer())
        .post('/finance/invoices')
        .send({})
        .expect(401);
    });

    it('GET /finance/payments should return 401', () => {
      return request(app.getHttpServer())
        .get('/finance/payments')
        .expect(401);
    });

    it('POST /finance/payments should return 401', () => {
      return request(app.getHttpServer())
        .post('/finance/payments')
        .send({
          student_id: '66666666-6666-6666-6666-666666666666',
          amount: 10000,
          payment_method: 'mpesa',
          payment_date: '2025-10-01',
        })
        .expect(401);
    });

    it('GET /finance/fee-structures should return 401', () => {
      return request(app.getHttpServer())
        .get('/finance/fee-structures')
        .expect(401);
    });

    it('POST /finance/fee-structures should return 401', () => {
      return request(app.getHttpServer())
        .post('/finance/fee-structures')
        .send({})
        .expect(401);
    });

    // NOTE: No `GET /finance/payments/:id/receipt` route exists. FinancePaymentsController
    // exposes `GET /finance/payments/:id` and `POST /finance/payments/verify-receipt`
    // but not a `/:id/receipt` retrieval endpoint. The guarded payment routes above
    // already verify the 401 contract.
  });

  // ── Authenticated Flow ────────────────────────────────
  // TODO: Enable these tests when Supabase test project is created
  //
  // describe('Authenticated payment creation', () => {
  //   const ADMIN_JWT = 'TODO: generate from Supabase test project';
  //
  //   it('POST /finance/payments should create a payment', () => {
  //     return request(app.getHttpServer())
  //       .post('/finance/payments')
  //       .set('Authorization', `Bearer ${ADMIN_JWT}`)
  //       .send({
  //         tenant_id: '11111111-1111-1111-1111-111111111111',
  //         student_id: '66666666-6666-6666-6666-666666666666',
  //         invoice_id: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
  //         amount: 15000,
  //         payment_method: 'mpesa',
  //         payment_reference: 'MPESA-E2E-TEST-001',
  //         phone_number: '+254712345678',
  //         payment_date: '2025-10-15',
  //         receipt_number: 'RCT-E2E-001',
  //       })
  //       .expect(201)
  //       .expect((res) => {
  //         expect(res.body.id).toBeDefined();
  //         expect(res.body.amount).toBe(15000);
  //         expect(res.body.status).toBe('completed');
  //       });
  //   });
  //
  //   it('GET /finance/payments should list payments', () => {
  //     return request(app.getHttpServer())
  //       .get('/finance/payments')
  //       .set('Authorization', `Bearer ${ADMIN_JWT}`)
  //       .expect(200)
  //       .expect((res) => {
  //         expect(Array.isArray(res.body.data || res.body)).toBe(true);
  //       });
  //   });
  //
  //   it('GET /finance/invoices should list invoices', () => {
  //     return request(app.getHttpServer())
  //       .get('/finance/invoices')
  //       .set('Authorization', `Bearer ${ADMIN_JWT}`)
  //       .expect(200)
  //       .expect((res) => {
  //         expect(Array.isArray(res.body.data || res.body)).toBe(true);
  //       });
  //   });
  // });
});
