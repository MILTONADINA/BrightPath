import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { FilesCronController } from './files-cron.controller';
import { FilesCleanupService } from './usage/files-cleanup.service';
import { FilesUseProfileGuard } from './usage/files-use-profile.guard';
import { CronOperationAdmissionGuard } from '../common/guards/cron-operation-admission.guard';

/**
 * AZ-053: the file-purge cron route answers only to the CRON_SECRET bearer.
 * The profile and admission guards are opened here so CronSecretGuard is the
 * only barrier under test; the cleanup service must never run on a refusal.
 */
const CRON = 'cron-secret-synthetic-0123456789';
const SERVICE = 'service-role-synthetic-012345678';
const PRINCIPAL_JWT = 'eyJhbG...dXJl';

describe('AZ-053: FilesCronController secret boundary', () => {
  let app: INestApplication;
  const runOnce = jest.fn().mockResolvedValue({ outcome: 'idle' });
  const saved = {
    cron: process.env.CRON_SECRET,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };

  beforeAll(async () => {
    process.env.CRON_SECRET = CRON;
    process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE;
    const moduleRef = await Test.createTestingModule({
      controllers: [FilesCronController],
      providers: [{ provide: FilesCleanupService, useValue: { runOnce } }],
    })
      .overrideGuard(FilesUseProfileGuard)
      .useValue({ canActivate: () => true })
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

  beforeEach(() => runOnce.mockClear());

  it.each([
    ['no secret', undefined],
    ['a tenant principal bearer', `Bearer ${PRINCIPAL_JWT}`],
    ['the service-role bearer', `Bearer ${SERVICE}`],
    ['an empty bearer', 'Bearer '],
  ])('AZ-053: refuses %s with no effect', async (_label, authorization) => {
    const call = request(app.getHttpServer()).get('/internal/cron/file-purge');
    const res = await (authorization === undefined
      ? call
      : call.set('Authorization', authorization));
    expect(res.status).toBe(401);
    expect(runOnce).not.toHaveBeenCalled();
  });

  it('AZ-053: admits the CRON_SECRET bearer', async () => {
    const res = await request(app.getHttpServer())
      .get('/internal/cron/file-purge')
      .set('Authorization', `Bearer ${CRON}`);
    expect(res.status).toBe(200);
    expect(runOnce).toHaveBeenCalledTimes(1);
  });
});
