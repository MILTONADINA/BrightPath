import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AlumniEventSetupController } from './alumni-event-setup.controller';
import {
  createRegistrationPolicy,
  validateEventLocation,
} from './alumni-event-setup.helper';
import {
  LOCATION_BODY,
  POLICY_BODY,
  eventShapeWorld,
} from './alumni-event-shape.spec-helper';

/** INV-CONTRACT-023: policy creation and location validation publish what their helpers return. */
describe('INV-CONTRACT-023 alumni event setup responses match their published DTOs', () => {
  it('createPolicy and validateLocation, first write and replay', async () => {
    const w = eventShapeWorld();
    const policy = await createRegistrationPolicy(w.deps, w.ctx, POLICY_BODY);
    const policyReplay = await createRegistrationPolicy(
      w.deps,
      w.ctx,
      POLICY_BODY,
    );
    const location = await validateEventLocation(w.deps, w.ctx, LOCATION_BODY);
    const locationReplay = await validateEventLocation(
      w.deps,
      w.ctx,
      LOCATION_BODY,
    );
    expect(policyReplay).toEqual(policy);
    expect(locationReplay).toEqual(location);
    for (const body of [policy, policyReplay]) {
      expect(
        routeResponseMismatches(
          AlumniEventSetupController,
          'createPolicy',
          body,
        ),
      ).toEqual([]);
    }
    for (const body of [location, locationReplay]) {
      expect(
        routeResponseMismatches(
          AlumniEventSetupController,
          'validateLocation',
          body,
        ),
      ).toEqual([]);
    }
  });
});
