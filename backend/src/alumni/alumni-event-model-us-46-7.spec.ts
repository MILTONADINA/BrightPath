import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import { ALUMNI_EVENT_CAPABILITIES } from '../common/capabilities/alumni-events.capabilities';
import { feeClearanceFrom } from '../common/graph-alumni-event-model-policy-helper';
import { routeOf } from './alumni-event-model.us-routes.spec-fixtures';

describe('US-46.7 fee clearance and accommodations come from their own authorities', () => {
  it('the protected basis has its own restricted capability and route', () => {
    expect(routeOf(AlumniEventOperationsController, 'basis')).toMatchObject({
      path: 'reservations/:id/accommodation-basis',
      capabilities: ['alumni.event.accommodation.basis.read'],
    });
    expect(
      routeOf(AlumniEventOperationsController, 'operationsView').capabilities,
    ).toEqual(['alumni.event.operate']);
    expect(ALUMNI_EVENT_CAPABILITIES).toContain('alumni.event.fee.read');
  });

  it('no mutable flag can clear an obligation: clearance is only what finance states', () => {
    expect(
      feeClearanceFrom({ cleared: 'yes' } as unknown as { cleared: boolean }),
    ).toBe('UNKNOWN');
    expect(feeClearanceFrom({ cleared: true })).toBe('CLEARED');
  });
});
