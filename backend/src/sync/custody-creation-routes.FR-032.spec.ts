import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { carryRequest } from '../auth/role-grants/session-second-factor';
import { SyncRetainedReportController } from './sync-retained-report.controller';
import { SyncRetainedReportService } from './sync-retained-report.service';
import { SyncRetainedReportAccessService } from './sync-retained-report-access.service';
import { RetainedReportAudit } from './retained-report-audit.port';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineBoundariesController } from '../offline/offline-boundaries.controller';
import { OfflineBoundariesHelper } from '../offline/offline-boundaries.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DeliveryTestPrisma } from '../record-boundaries/report-cards/report-card-delivery.spec-helper';

describe('feature-27 FR-012 refusal routes', () => {
  let app: INestApplication;
  const db = new DeliveryTestPrisma();
  const transaction = jest.spyOn(db, '$transaction');

  beforeAll(async () => {
    jest.spyOn(db, 'onModuleInit').mockResolvedValue();
    const module = await Test.createTestingModule({
      controllers: [OfflineBoundariesController],
      providers: [
        OfflineBoundariesHelper,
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

  it.each(['/offline/boundaries'])(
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

describe('FR-032 no published rule', () => {
  const world = grantWorld();
  const audit = jest.fn();
  let app: INestApplication;
  const dto = {
    report_kind: 'finance.export',
    as_of_identity: randomUUID(),
    intent_id: randomUUID(),
  };
  beforeAll(async () => {
    world.named('reports.retained.read');
    world.named('finance.export.retrieve');
    world.db.$queryRaw = async () => [
      { epoch_ms: Date.now(), isolation: 'read committed' },
    ];
    const module = await Test.createTestingModule({
      controllers: [SyncRetainedReportController],
      providers: [
        SyncRetainedReportService,
        SyncRetainedReportAccessService,
        { provide: PrismaService, useValue: world.db },
        { provide: RetainedReportAudit, useValue: { logAwait: audit } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          const req = ctx.switchToHttp().getRequest<{ user: object }>();
          req.user = { sub: PERSON, tenant_id: TENANT };
          const snapshot = {
            kind: 'request',
            subjectId: PERSON,
            tenantId: TENANT,
            leafSchoolId: SCHOOL,
            userActive: true,
            tenantActive: true,
            subscriptionActive: true,
            assurance: 'aal2' as const,
            revoked: false,
            capabilities: new Set<string>(),
            takenAt: new Date().toISOString(),
            mfa: { sessionProven: true },
          };
          attachSnapshot(req, snapshot);
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.use(carryRequest);
    await app.init();
  });
  afterAll(() => app.close());
  it('POST /sync/retained-reports refuses before writing', async () => {
    const res = await request(app.getHttpServer())
      .post('/sync/retained-reports')
      .send(dto)
      .expect(404);
    expect(res.body).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
      details: { reason: 'COUNSEL_POLICY_REQUIRED' },
    });
  });
  it('service leaves no report, intent or audit write', async () => {
    const actor = {
      tenantId: TENANT,
      userId: PERSON,
      scope: { tenantWide: false, organizationIds: [SCHOOL] },
    };
    await new Promise<void>((resolve, reject) => {
      const req = { user: { sub: PERSON } };
      const snapshot = {
        kind: 'request',
        subjectId: PERSON,
        tenantId: TENANT,
        leafSchoolId: SCHOOL,
        userActive: true,
        tenantActive: true,
        subscriptionActive: true,
        assurance: 'aal2' as const,
        revoked: false,
        capabilities: new Set<string>(),
        takenAt: new Date().toISOString(),
        mfa: { sessionProven: true },
      };
      attachSnapshot(req, snapshot);
      carryRequest(req, null, () => {
        void expect(
          app.get(SyncRetainedReportAccessService).retain(dto, actor, SCHOOL),
        )
          .rejects.toMatchObject({
            provenNoEffect: true,
            code: 'RELEASE.OPERATION.DISABLED',
          })
          .then(resolve, reject);
      });
    });
    expect(world.rows('sync_retained_reports')).toEqual([]);
    expect(world.rows('sync_retention_intents')).toEqual([]);
    expect(audit).not.toHaveBeenCalled();
  });
});
