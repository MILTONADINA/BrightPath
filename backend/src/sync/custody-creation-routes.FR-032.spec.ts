import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineBoundariesController } from '../offline/offline-boundaries.controller';
import { OfflineBoundariesHelper } from '../offline/offline-boundaries.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DeliveryTestPrisma } from '../record-boundaries/report-cards/report-card-delivery.spec-helper';
import { SyncRetainedReportController } from './sync-retained-report.controller';
import { SyncRetainedReportService } from './sync-retained-report.service';

describe('feature-27 FR-012 and feature-57 FR-032 refusal routes', () => {
  let app: INestApplication;
  const db = new DeliveryTestPrisma();
  const transaction = jest.spyOn(db, '$transaction');

  beforeAll(async () => {
    jest.spyOn(db, 'onModuleInit').mockResolvedValue();
    const module = await Test.createTestingModule({
      controllers: [OfflineBoundariesController, SyncRetainedReportController],
      providers: [
        OfflineBoundariesHelper,
        SyncRetainedReportService,
        { provide: PrismaService, useValue: db },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(() => app.close());

  it.each(['/offline/boundaries', '/sync/retained-reports'])(
    'POST %s answers the counsel refusal and ignores supplied values',
    async (path) => {
      const response = await request(app.getHttpServer())
        .post(path)
        .send({ retention_rule: 'forever', lawful_basis: 'consent' })
        .expect(404);
      expect(response.body).toMatchObject({
        code: 'RELEASE.OPERATION.DISABLED',
        details: { reason: 'COUNSEL_POLICY_REQUIRED' },
      });
      expect(transaction).not.toHaveBeenCalled();
    },
  );
});
