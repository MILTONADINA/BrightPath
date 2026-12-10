import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { EventsCronController } from './events-cron.controller';
import { cleanupExpiredEvents } from './event-feed-retention.helper';
import { CronOperationAdmissionGuard } from '../common/guards/cron-operation-admission.guard';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('./event-feed-retention.helper', () => ({
  cleanupExpiredEvents: jest.fn(),
}));
const cleanup = jest.mocked(cleanupExpiredEvents);

/**
 * AZ-053: the event-feed-retention cron route answers only to the CRON_SECRET
 * bearer. The admission guard is opened so CronSecretGuard is the only
 * barrier under test; the retention delete must never run on a refusal.
 */
const CRON = 'cron-secret-synthetic-0123456789';
const SERVICE = 'service-role-synthetic-012345678';
const PRINCIPAL_JWT = 'eyJhbG...dXJl';

describe('AZ-053: EventsCronController secret boundary', () => {
  let app: INestApplication;
  const saved = {
    cron: process.env.CRON_SECRET,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };

  beforeAll(async () => {
    process.env.CRON_SECRET = CRON;
    process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE;
    const moduleRef = await Test.createTestingModule({
      controllers: [EventsCronController],
      providers: [{ provide: PrismaService, useValue: {} }],
    })
      .overrideGuard(CronOperationAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    if (saved.cron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = saved.cron;
    if (saved.service === undefined)
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = saved.service;
  });

  beforeEach(() => {
    cleanup.mockReset();
    cleanup.mockResolvedValue({
      deleted: 0,
      backlog: false,
      oldest_expired_at: null,
    });
  });

  it.each([
    ['no secret', undefined],
    ['a tenant principal bearer', `Bearer ${PRINCIPAL_JWT}`],
    ['the service-role bearer', `Bearer ${SERVICE}`],
    ['an empty bearer', 'Bearer '],
  ])('AZ-053: refuses %s with no effect', async (_label, authorization) => {
    const call = request(app.getHttpServer()).get(
      '/internal/cron/event-feed-retention',
    );
    const res = await (authorization === undefined
      ? call
      : call.set('Authorization', authorization));
    expect(res.status).toBe(401);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it('AZ-053: admits the CRON_SECRET bearer', async () => {
    const res = await request(app.getHttpServer())
      .get('/internal/cron/event-feed-retention')
      .set('Authorization', `Bearer ${CRON}`);
    expect(res.status).toBe(200);
    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});
