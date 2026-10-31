import { describe, it, expect } from 'vitest';
import type { TransportTripUpdate } from '@/lib/api/transport/vehicles';

/** The fields `UpdateTripDto` (backend) whitelists; anything else is a 400. */
type UpdateTripDtoKeys =
  | 'status'
  | 'route_id'
  | 'driver_id'
  | 'trip_date'
  | 'departure_time'
  | 'arrival_time'
  | 'purpose'
  | 'passengers'
  | 'notes';

type ExtraKeys = Exclude<keyof TransportTripUpdate, UpdateTripDtoKeys>;
// Compile-time guard (checked by `pnpm typecheck`): assigning a non-never
// value fails when the type admits `id`, `tenant_id`, `vehicle_id`, ...
const noExtraKeys: [ExtraKeys] extends [never] ? true : false = true;

describe('TransportTripUpdate', () => {
  it('admits only the fields UpdateTripDto whitelists', () => {
    expect(noExtraKeys).toBe(true);
  });
});
