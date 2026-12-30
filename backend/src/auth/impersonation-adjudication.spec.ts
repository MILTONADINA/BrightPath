import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthImpersonationController } from './auth-impersonation.controller';
import { ImpersonationService } from './impersonation.service';
import { ImpersonationAuditService } from './impersonation-audit.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';

// auth-13: a malformed impersonation session id must be a client error (400),
// not a 500 from Postgres rejecting the uuid. Both sessionId routes validate it.
describe('impersonation sessionId boundary (auth-13)', () => {
  let app: INestApplication;
  const endImpersonation = jest.fn(async () => ({ success: true }));
  const logImpersonationAction = jest.fn(async () => ({ success: true }));
  const validSessionId = '6f1c2f0e-4b8a-4c1e-9d3a-2b7e5f9a1c00';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthImpersonationController],
      providers: [
        {
          provide: ImpersonationService,
          useValue: { endImpersonation, logImpersonationAction },
        },
        { provide: ImpersonationAuditService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.use((req, _res, next) => {
      req.user = { sub: 'user-1', tenant_id: 'tenant-1', role: 'admin' };
      next();
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    endImpersonation.mockClear();
    logImpersonationAction.mockClear();
  });

  it('end: a non-uuid session id is refused with 400 before the service runs', async () => {
    await request(app.getHttpServer())
      .post('/auth/impersonation/not-a-uuid/end')
      .set('Idempotency-Key', 'idem-end-1')
      .send({})
      .expect(400);
    expect(endImpersonation).not.toHaveBeenCalled();
  });

  it('end: a valid session id reaches the service (positive control)', async () => {
    await request(app.getHttpServer())
      .post(`/auth/impersonation/${validSessionId}/end`)
      .set('Idempotency-Key', 'idem-end-2')
      .send({})
      .expect(201);
    expect(endImpersonation).toHaveBeenCalledWith(
      validSessionId,
      expect.anything(),
      'tenant-1',
      undefined,
      false,
    );
  });

  it('log-action: a non-uuid session id is refused with 400 before the service runs', async () => {
    await request(app.getHttpServer())
      .post('/auth/impersonation/not-a-uuid/log-action')
      .set('Idempotency-Key', 'idem-log-1')
      .send({})
      .expect(400);
    expect(logImpersonationAction).not.toHaveBeenCalled();
  });
});
