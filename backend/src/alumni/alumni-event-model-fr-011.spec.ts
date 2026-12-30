import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { AlumniEventCapabilityGuard } from './alumni-event-capability.guard';
import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import {
  eventOperationsView,
  readAccommodationBasis,
  recordAccommodation,
} from './alumni-event-projection.helper';
import {
  CTX,
  EVENT,
  INTENT,
  ORG,
  RESERVATION,
  fakeDeps,
  publishedEvent,
  rejection,
} from './alumni-event-model.spec-fixtures';

describe('FR-011 fee clearance from finance; accommodations exposed only as the operational adjustment', () => {
  it('records the basis in the restricted partition and returns only the projection', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      id: RESERVATION,
      organization_id: ORG,
      state: 'registered',
    });
    const view = await recordAccommodation(deps, CTX, RESERVATION, {
      intent_id: INTENT,
      operational_adjustment: 'Step-free access needed',
      protected_basis: 'Medical: wheelchair user',
    });
    expect(
      deps.db.alumni_event_accommodation_bases.create.mock.calls[0][0].data
        .basis,
    ).toBe('Medical: wheelchair user');
    expect(JSON.stringify(view)).not.toContain('Medical');
    expect(view).toEqual({
      id: 'alumni_event_accommodations-new',
      reservation_id: RESERVATION,
      operational_adjustment: 'Step-free access needed',
    });
  });

  it('operators see clearance from finance only with the fee capability, UNKNOWN when unresolved', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
    deps.db.alumni_event_versions.findFirst.mockResolvedValue({
      fee_obligation_ref: INTENT,
      policy_version_id: null,
    });
    deps.db.alumni_event_reservations.findMany.mockResolvedValue([
      {
        id: RESERVATION,
        alumni_id: 'a',
        state: 'registered',
        event_version: 1,
        alumni_event_guests: [],
        alumni_event_accommodations: [],
      },
    ]);
    const view = await eventOperationsView(deps, CTX, EVENT, {});
    expect(view.items[0]).toMatchObject({
      fee_clearance: 'UNKNOWN',
      guest_count: 0,
    });
    (deps.grants.schoolsHolding as jest.Mock).mockResolvedValue([]);
    const withoutFee = await eventOperationsView(deps, CTX, EVENT, {});
    expect(withoutFee.items[0]).not.toHaveProperty('fee_clearance');
  });

  it('every basis read is audited as a READ in the same transaction', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_reservations.findFirst.mockResolvedValue({
      id: RESERVATION,
      organization_id: ORG,
      state: 'registered',
    });
    await readAccommodationBasis(deps, CTX, RESERVATION);
    expect(deps.logAwait.mock.calls[0][0]).toMatchObject({
      action: 'READ',
      resourceType: 'alumni.accommodation.read',
    });
    expect(deps.logAwait.mock.calls[0][1]).toHaveProperty('tx');
  });

  it('ordinary staff without the restricted capability get 404, not 403', async () => {
    const guard = new AlumniEventCapabilityGuard(new Reflector(), {
      schoolsHolding: async () => [],
    });
    const handler = AlumniEventOperationsController.prototype.basis;
    const context = {
      getHandler: () => handler,
      getClass: () => AlumniEventOperationsController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { tenant_id: 't', sub: 'u' } }),
      }),
    } as unknown as ExecutionContext;
    const denied = await rejection(guard.canActivate(context));
    expect(denied.status).toBe(404);
  });
});
