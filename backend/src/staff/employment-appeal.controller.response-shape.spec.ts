import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { EmploymentAppealController } from './employment-appeal.controller';
import { EmploymentAppealService } from './employment-appeal.service';
import {
  ACTOR,
  ORG,
  StaffMemoryDb,
  TENANT,
  rowId,
  seedStaff,
} from './staff-memory-prisma.spec-helper';

const DECIDER = '55555555-5555-4555-8555-555555555555';
const REVIEWER = '66666666-6666-4666-8666-666666666666';
const RESTORER = '77777777-7777-4777-8777-777777777777';
const SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG],
};

/** INV-CONTRACT-023: open, resolve and restore publish the rows they return. */
describe('INV-CONTRACT-023 employment appeal responses match their published DTOs', () => {
  function world() {
    const db = new StaffMemoryDb();
    const staff = seedStaff(db);
    const transition = db.seed('employment_transitions', {
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: staff.id,
      transition_type: 'dismissal',
      recorded_by: DECIDER,
    });
    const service = new EmploymentAppealService(db.client());
    const open = (intent: string) =>
      service.open(
        staff.id as string,
        TENANT,
        SCOPE,
        { intent_id: intent, appealed_transition_id: transition.id as string },
        ACTOR,
      );
    return { db, staff, transition, service, open };
  }

  it('openAppeal: first write, replay, and a stored row with every nullable column set', async () => {
    const { db, staff, transition, open } = world();
    const intent = rowId();
    const first = await open(intent);
    const replay = await open(intent);
    const stored = db.seed(
      'employment_appeals',
      {
        tenant_id: TENANT,
        organization_id: ORG,
        staff_id: staff.id,
        appealed_transition_id: transition.id,
      },
      true,
    );
    const full = await open(stored.intent_id as string);
    expect(full.resolved_at).not.toBeNull();
    for (const body of [first, replay, full]) {
      expect(
        routeResponseMismatches(EmploymentAppealController, 'openAppeal', body),
      ).toEqual([]);
    }
  });

  it('resolveAppeal: resolution and its replay; recordRestoration: write and replay', async () => {
    const { service, open } = world();
    const appeal = await open(rowId());
    const resolveIntent = rowId();
    const resolve = () =>
      service.resolve(
        appeal.id,
        TENANT,
        SCOPE,
        { intent_id: resolveIntent, outcome: 'upheld' },
        REVIEWER,
      );
    const resolved = await resolve();
    const resolvedReplay = await resolve();
    for (const body of [resolved, resolvedReplay]) {
      expect(
        routeResponseMismatches(
          EmploymentAppealController,
          'resolveAppeal',
          body,
        ),
      ).toEqual([]);
    }
    const restoreIntent = rowId();
    const restore = () =>
      service.restore(
        appeal.id,
        TENANT,
        SCOPE,
        { intent_id: restoreIntent, remedies: ['employment', 'access'] },
        RESTORER,
      );
    const restored = await restore();
    const restoredReplay = await restore();
    expect(restored.remedies).toHaveLength(2);
    for (const body of [restored, restoredReplay]) {
      expect(
        routeResponseMismatches(
          EmploymentAppealController,
          'recordRestoration',
          body,
        ),
      ).toEqual([]);
    }
  });
});
