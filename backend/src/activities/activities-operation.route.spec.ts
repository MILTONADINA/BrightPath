import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import { ActivitiesRecordsService } from './activities-records.service';
import { ActivitiesEventsService } from './activities-events.service';
import { ActivityOperationGuard } from './activities-operation.guard';
import {
  ACTIVITY_ENABLED_OPERATIONS,
  ActivityOperationId,
  ENABLED_ACTIVITY_OPERATIONS,
} from './activities-operations';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const ALLOW = { canActivate: () => true };
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const ACTIVITY_UUID = '22222222-2222-4222-8222-222222222222';
const LEARNER_UUID = '33333333-3333-4333-8333-333333333333';

async function appWith(
  enabled: ReadonlySet<ActivityOperationId>,
): Promise<INestApplication> {
  const records = {
    enrolLearner: jest.fn().mockResolvedValue({ id: 'participation-1' }),
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [
      ActivitiesRecordsController,
      ActivitiesEventScheduleController,
    ],
    providers: [
      ActivityOperationGuard,
      {
        provide: ActivitiesLeafScopeService,
        useValue: {
          resolve: jest
            .fn()
            .mockResolvedValue({ tenantId: 't', organizationId: 'o' }),
        },
      },
      { provide: ActivitiesRecordsService, useValue: records },
      {
        provide: ActivitiesEventsService,
        useValue: { scheduleEvent: jest.fn(), changeEvent: jest.fn() },
      },
      { provide: ACTIVITY_ENABLED_OPERATIONS, useValue: enabled },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(ALLOW)
    .overrideGuard(RolesGuard)
    .useValue(ALLOW)
    .compile();
  const app = moduleRef.createNestApplication();
  app.use((req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = { sub: 'actor-1', tenant_id: 'tenant-a' };
    next();
  });
  await app.init();
  return app;
}

describe('FR-007 activity operation reachability', () => {
  it('FR-007: an operation the profile does not admit answers RELEASE.OPERATION.DISABLED before any domain read', async () => {
    const app = await appWith(ENABLED_ACTIVITY_OPERATIONS);
    const records = app.get(ActivitiesRecordsService);

    const response = await request(app.getHttpServer())
      .post(`/activities/${ACTIVITY_UUID}/participations`)
      .send({
        learner_id: LEARNER_UUID,
        period_id: 'term-1',
        intent_id: 'intent-route-01',
      });

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    expect(records.enrolLearner).not.toHaveBeenCalled();
    await app.close();
  });

  it('FR-007: a knowing caller that guesses an event route gets the same disabled answer, not a success path', async () => {
    const app = await appWith(ENABLED_ACTIVITY_OPERATIONS);

    const response = await request(app.getHttpServer())
      .put(`/activities/events/${EVENT_ID}`)
      .send({
        intent_id: 'intent-route-02',
        starts_at: '2026-11-20T14:00:00Z',
        ends_at: '2026-11-20T15:00:00Z',
        base_version: 1,
      });

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    await app.close();
  });

  it('FR-007: only the profile admission lets the handler run (the gate is the single barrier)', async () => {
    const admitted = new Set<ActivityOperationId>([
      'ACTIVITY_PARTICIPATION_RECORD',
    ]);
    const app = await appWith(admitted);
    const records = app.get(ActivitiesRecordsService);

    const response = await request(app.getHttpServer())
      .post(`/activities/${ACTIVITY_UUID}/participations`)
      .send({
        learner_id: LEARNER_UUID,
        period_id: 'term-1',
        intent_id: 'intent-route-03',
      });

    expect(response.status).toBe(201);
    expect(records.enrolLearner).toHaveBeenCalledTimes(1);
    await app.close();
  });
});
