import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import type { TransportTripUpdate } from '@/lib/api/transport/vehicles';

/** The fields `UpdateTripDto` (backend) whitelists; anything else is a 400. */
const UPDATE_TRIP_DTO_FIELDS = [
  'status',
  'route_id',
  'driver_id',
  'trip_date',
  'departure_time',
  'arrival_time',
  'purpose',
  'passengers',
  'notes',
] as const;

type UpdateTripDtoKeys = (typeof UPDATE_TRIP_DTO_FIELDS)[number];

type ExtraKeys = Exclude<keyof TransportTripUpdate, UpdateTripDtoKeys>;
// Compile-time guard (checked by `pnpm typecheck`): assigning a non-never
// value fails when the type admits `id`, `tenant_id`, `vehicle_id`, ...
const noExtraKeys: [ExtraKeys] extends [never] ? true : false = true;

const OPENAPI = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../../../backend/openapi.json',
);

/** Request fields of `UpdateTripDto` in the published contract (backend/openapi.json). */
function contractUpdateTripDtoFields(): string[] {
  const spec = JSON.parse(readFileSync(OPENAPI, 'utf8')) as {
    components: { schemas: Record<string, { properties?: Record<string, unknown> }> };
  };
  const schema = spec.components.schemas.UpdateTripDto;
  if (!schema?.properties) throw new Error('UpdateTripDto missing from backend/openapi.json');
  return Object.keys(schema.properties);
}

describe('TransportTripUpdate', () => {
  it('admits only the fields UpdateTripDto whitelists', () => {
    expect(noExtraKeys).toBe(true);
  });

  it('matches the UpdateTripDto request fields in the published OpenAPI contract', () => {
    expect([...contractUpdateTripDtoFields()].sort()).toEqual(
      [...UPDATE_TRIP_DTO_FIELDS].sort(),
    );
  });
});
