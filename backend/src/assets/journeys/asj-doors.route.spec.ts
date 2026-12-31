/**
 * P5-39 through the real routes, door, grant reader and journey services, from
 * a school with no asset grant. Only the database, authentication and the
 * session's authorization snapshot (the proven factor) are replaced.
 */
import { APP_INTERCEPTOR, Reflector } from '@nestjs/core';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as snapshot from '../../auth/request-authorization-snapshot.helper';
import {
  grantWorld,
  moduleOver,
  PERSON,
  SCHOOL,
  SIBLING,
  type GrantWorld,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import { AssetJourneyAdmissionGuard } from './asj-admission.guard';
import { AssetJourneyDisposalController } from './asj-disposal.controller';
import { AssetJourneyDisposalService } from './asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from './asj-disposal-corrections.service';
import { AssetJourneyCustodyReportService } from './asj-reports-custody.service';
import { AssetJourneyReportsController } from './asj-reports.controller';
import { AssetJourneyReportsService } from './asj-reports.service';
import { AssetJourneyScanIntentsService } from './asj-scan-intents.service';

const disposals = { approve: jest.fn().mockResolvedValue({ ok: true }) };

class JourneyRoutes {}
const routes = {
  module: JourneyRoutes,
  controllers: [AssetJourneyReportsController, AssetJourneyDisposalController],
  providers: [
    { provide: PrismaService, useValue: {} },
    AssetJourneyAdmissionGuard,
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    AssetJourneyReportsService,
    { provide: AssetJourneyCustodyReportService, useValue: {} },
    { provide: AssetJourneyScanIntentsService, useValue: {} },
    { provide: AssetJourneyDisposalService, useValue: disposals },
    { provide: AssetJourneyDisposalCorrectionsService, useValue: {} },
  ],
};

let factorProven = false;
let app: INestApplication;
let world: GrantWorld;

/** The school's staff member holds no asset grant: the empty school. */
async function start(user: Row = {}) {
  world = grantWorld();
  app = await moduleOver(world, [routes], user);
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  return app;
}

const register = (school: string) =>
  request(app.getHttpServer()).get(
    `/assets/reports/register?organizationId=${school}`,
  );

beforeEach(() => {
  factorProven = false;
  disposals.approve.mockClear();
  jest.spyOn(snapshot, 'requireRequestSnapshot').mockImplementation(
    () =>
      ({
        subjectId: PERSON,
        mfa: { sessionProven: factorProven },
      }) as never,
  );
});
afterEach(async () => {
  await app.close();
  jest.restoreAllMocks();
});

describe('asset journey doors (feature 58; default 21 of 2026-12-31)', () => {
  it('refuses the empty school, admits the named holder of asset.report.view, and ends with the grant', async () => {
    await start();
    expect((await register(SCHOOL)).status).toBe(404);

    const grant = world.named('asset.report.view');
    const admitted = await register(SCHOOL);
    expect(admitted.status).toBe(200);
    expect((await register(SIBLING)).status).toBe(404);

    world.revoke(grant);
    expect((await register(SCHOOL)).status).toBe(404);
  });

  it('refuses a grant of another stage, and a grant at another school', async () => {
    await start();
    world.named('asset.receipt.record');
    world.named('asset.report.view', { organization_id: SIBLING });
    expect((await register(SCHOOL)).status).toBe(404);
  });

  it('refuses a support session of a holder', async () => {
    await start({
      actorSub: '30000000-0000-4000-8000-00000000000f',
      impersonationSessionId: 'support-1',
    });
    world.named('asset.report.view');
    expect((await register(SCHOOL)).status).toBe(403);
  });

  it('approval: without the factor a step-up refusal before anything runs; the same key then runs once', async () => {
    await start();
    world.named('asset.disposal.approve');
    const approve = () =>
      request(app.getHttpServer())
        .post(`/assets/disposals/${PERSON}/approval`)
        .set('Idempotency-Key', 'approve-once-1')
        .send({ organizationId: SCHOOL, intent_id: SIBLING });

    const refused = await approve();
    expect(refused.status).toBe(403);
    expect(JSON.stringify(refused.body)).toContain('SECURITY.STEP_UP.REQUIRED');
    expect(disposals.approve).not.toHaveBeenCalled();

    factorProven = true;
    expect((await approve()).status).toBe(201);
    expect(disposals.approve).toHaveBeenCalledTimes(1);
  });
});
