import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ACTIVITY_CAPABILITIES } from '../common/capabilities/activities.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesPublicationsController } from './activities-publications.controller';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesRecordsService } from './activities-records.service';
import { ActivitiesResultsController } from './activities-results.controller';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import {
  ACTIVITY_CAPABILITY_GRANTS,
  ACTIVITY_OPERATION_CAPABILITY,
  DenyAllActivityCapabilityGrants,
  type ActivityCapabilityGrantPort,
} from './activities-capability-grants.port';
import { ActivityOperationGuard } from './activities-operation.guard';
import {
  ACTIVITY_ENABLED_OPERATIONS,
  ACTIVITY_OPERATION_IDS,
} from './activities-operations';
import { ACTOR, SCOPE } from './testing/activities-behaviour.fixtures';

const ACTIVITY_UUID = '22222222-2222-4222-8222-222222222222';
const LEARNER_UUID = '33333333-3333-4333-8333-333333333333';
const ALLOW = { canActivate: () => true };

const enrolBody = {
  learner_id: LEARNER_UUID,
  period_id: 'term-1',
  intent_id: 'intent-capability-01',
};

async function appWith(grants: ActivityCapabilityGrantPort) {
  const records = {
    enrolLearner: jest.fn().mockResolvedValue({ id: 'participation-1' }),
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [ActivitiesRecordsController],
    providers: [
      ActivityOperationGuard,
      ActivitiesLeafScopeService,
      { provide: ACTIVITY_CAPABILITY_GRANTS, useValue: grants },
      { provide: ActivitiesRecordsService, useValue: records },
      {
        provide: ACTIVITY_ENABLED_OPERATIONS,
        useValue: new Set(ACTIVITY_OPERATION_IDS),
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(ALLOW)
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  app.use((req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = { sub: ACTOR, tenant_id: SCOPE.tenantId };
    next();
  });
  await app.init();
  return { app, records };
}

describe('FR-007 / OWNER-GRANT-001 capability-gated activity operations', () => {
  it('FR-007: every activity operation maps to exactly one declared capability', () => {
    const mapped = ACTIVITY_OPERATION_IDS.map(
      (id) => ACTIVITY_OPERATION_CAPABILITY[id],
    );
    expect(new Set(mapped).size).toBe(ACTIVITY_OPERATION_IDS.length);
    expect([...mapped].sort()).toEqual([...ACTIVITY_CAPABILITIES].sort());
  });

  it('FR-007: no feature controller declares a role array; authority is the capability alone', () => {
    const controllers = [
      ActivitiesRecordsController,
      ActivitiesEventScheduleController,
      ActivitiesResultsController,
      ActivitiesPublicationsController,
    ];
    for (const controller of controllers) {
      expect(Reflect.getMetadata(ROLES_KEY, controller)).toBeUndefined();
    }
  });

  it.each(ACTIVITY_OPERATION_IDS)(
    'FR-007: %s refuses 403 ACTIVITY.CAPABILITY.NOT_GRANTED while no grant source exists',
    async (operation) => {
      const service = new ActivitiesLeafScopeService(
        new DenyAllActivityCapabilityGrants(),
      );
      await expect(
        service.resolve(SCOPE.tenantId, ACTOR, operation),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: ErrorCode.ACTIVITY_CAPABILITY_NOT_GRANTED },
      });
    },
  );

  it('FR-007: a grant resolves the leaf the grant names, for the capability of that operation', async () => {
    const grantedOrganizationId = jest.fn().mockResolvedValue('org-granted');
    const service = new ActivitiesLeafScopeService({ grantedOrganizationId });

    await expect(
      service.resolve(SCOPE.tenantId, ACTOR, 'ACTIVITY_RESULT_RECORD'),
    ).resolves.toEqual({
      tenantId: SCOPE.tenantId,
      organizationId: 'org-granted',
    });
    expect(grantedOrganizationId).toHaveBeenCalledWith(
      SCOPE.tenantId,
      ACTOR,
      'activity.result.record',
    );
  });

  it('FR-007: the enrol route refuses 403 before the domain service when the capability is not granted', async () => {
    const { app, records } = await appWith(
      new DenyAllActivityCapabilityGrants(),
    );

    const response = await request(app.getHttpServer())
      .post(`/activities/${ACTIVITY_UUID}/participations`)
      .send(enrolBody);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      code: 'ACTIVITY.CAPABILITY.NOT_GRANTED',
    });
    expect(records.enrolLearner).not.toHaveBeenCalled();
    await app.close();
  });

  it('FR-007: the enrol route reaches the service in the granted leaf when the capability is granted', async () => {
    const grantedOrganizationId = jest.fn().mockResolvedValue('org-granted');
    const { app, records } = await appWith({ grantedOrganizationId });

    const response = await request(app.getHttpServer())
      .post(`/activities/${ACTIVITY_UUID}/participations`)
      .send(enrolBody);

    expect(response.status).toBe(201);
    expect(grantedOrganizationId).toHaveBeenCalledWith(
      SCOPE.tenantId,
      ACTOR,
      'activity.participation.record',
    );
    expect(records.enrolLearner).toHaveBeenCalledWith(
      { tenantId: SCOPE.tenantId, organizationId: 'org-granted' },
      ACTOR,
      ACTIVITY_UUID,
      expect.objectContaining({ intent_id: 'intent-capability-01' }),
    );
    await app.close();
  });
});
