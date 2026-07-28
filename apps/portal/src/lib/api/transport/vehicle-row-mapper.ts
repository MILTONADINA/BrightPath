import type { Vehicle } from './routes';

/**
 * Normalises a raw backend `transport_vehicles` row onto the portal's `Vehicle`
 * shape.
 *
 * The real columns (schema.prisma model transport_vehicles) are
 * `vehicle_registration String @db.VarChar(50)`, `vehicle_type String
 * @db.VarChar(50)` and `next_service_due DateTime? @db.Date`. There is no
 * `service_due` column at all. The portal's `Vehicle` interface calls them
 * `registration_number`, `type`, `next_service_date` and `service_due`, and
 * `findAllVehicles` returns Prisma rows verbatim, so every one of those fields
 * arrived as `undefined`:
 *
 *   - The transport officer's fleet card rendered an EMPTY bold heading where the
 *     number plate should be — the only human identifier a vehicle has, so the
 *     cards were indistinguishable from each other.
 *   - The subtitle collapsed to a leading bullet ("• Toyota HiAce") because
 *     `vehicle.type` was blank.
 *   - The "Service due" warning was guarded on `vehicle.service_due` and so could
 *     never appear, no matter how overdue the bus was.
 *
 * TypeScript could not catch any of it: the interface described a payload the
 * backend never sends, so the compiler checked the portal against a fiction.
 *
 * WHY ADDITIVE, not a rename: two pages independently adapted to the WIRE names
 * and read them off this same fetcher — TransportFleet.tsx renders
 * `v.vehicle_registration` in the fleet table (its own local interface, line 23),
 * and TransportDashboard.tsx counts `r.route_stops`. Deleting the wire keys here
 * would have blanked TransportFleet's registration column while fixing the
 * officer card — trading one silent-blank bug for another. Both key sets are
 * therefore present on the returned row.
 *
 * NOTE on the generic (learned in invoice-row-mapper.ts): do NOT give the row an
 * `[key: string]: unknown` index signature — that erases the type of every other
 * column — and do NOT type the list parameter as `T[] | unknown`, which collapses
 * to `unknown` and makes inference fall back to the constraint, widening every
 * column away again. The generic below preserves the caller's row type and only
 * ADDS the four portal-facing fields.
 */

/** The renamed/derived fields as they arrive on the wire. */
export interface RawVehicleFields {
  vehicle_registration?: string | null;
  vehicle_type?: string | null;
  next_service_due?: string | null;
  /** Derived server-side (tenant-local calendar day); see the fallback below. */
  service_due?: boolean | null;
}

/** The normalised fields the portal's `Vehicle` shape expects. */
export interface MappedVehicleFields {
  registration_number: string;
  type: Vehicle['type'];
  next_service_date: string | null;
  service_due: boolean;
}

/**
 * A vehicle exactly as the endpoint puts it on the wire: every `Vehicle` field
 * except the four renamed/derived ones, plus the relation Prisma includes.
 * Declaring it means the mapper's generic keeps the real column types instead of
 * widening them to `unknown`.
 */
export type RawVehicleWireRow = Omit<
  Vehicle,
  'registration_number' | 'type' | 'next_service_date' | 'service_due'
> &
  RawVehicleFields & {
    organization_id?: string;
    driver_vehicle_assignments?: Array<{
      id?: string;
      end_date?: string | null;
      transport_drivers?: {
        id?: string;
        first_name?: string;
        last_name?: string;
        phone?: string | null;
        license_number?: string | null;
        status?: string | null;
      } | null;
    }>;
  };

/** A mapped row: portal-facing names AND the original wire names. */
export type VehicleRow = RawVehicleWireRow & MappedVehicleFields;

/** Today as a `YYYY-MM-DD` calendar day in the viewer's timezone. */
function localCalendarDay(at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

/**
 * Fallback for `service_due` when the backend has not sent it.
 *
 * The authoritative computation is server-side, because only the backend knows
 * the tenant's IANA timezone (`startOfTenantLocalDay`). This exists because the
 * portal and the backend deploy independently: against an older backend the flag
 * is simply absent, and silently showing "no service due" for the whole fleet is
 * the worse failure. `next_service_due` is `@db.Date` — a calendar DAY — so
 * comparing ISO day strings (`YYYY-MM-DD`, lexicographic order == chronological)
 * is exact and sidesteps timezone arithmetic entirely. Due today counts as due,
 * matching the backend's `{ lte: startOfTenantLocalDay }`.
 */
export function isServiceOverdue(
  nextServiceDue?: string | null,
  today: string = localCalendarDay(),
): boolean {
  if (!nextServiceDue) return false; // NULL = no service scheduled, not overdue
  return nextServiceDue.slice(0, 10) <= today;
}

/** Convert one raw row: wire names -> portal names, plus derived `service_due`. */
export function mapVehicleRow<T extends RawVehicleFields>(
  row: T,
): T & MappedVehicleFields {
  return {
    ...row,
    registration_number: row.vehicle_registration ?? '',
    // vehicle_type is a free-text VarChar(50) column, so the portal's narrower
    // union is advisory only — the backend, not this cast, is authoritative.
    type: (row.vehicle_type ?? '') as Vehicle['type'],
    next_service_date: row.next_service_due ?? null,
    service_due:
      typeof row.service_due === 'boolean'
        ? row.service_due
        : isServiceOverdue(row.next_service_due),
  };
}

/**
 * Convert a list of raw rows. Tolerates a non-array body (an error envelope, a
 * 204, a proxy's HTML page) by returning [] rather than throwing inside a
 * react-query fetcher, which is what the call sites already assume.
 */
export function mapVehicleRows<T extends RawVehicleFields>(
  rows: T[],
): Array<T & MappedVehicleFields> {
  return Array.isArray(rows) ? rows.map(mapVehicleRow) : [];
}

// ============================================
// Write direction
// ============================================

/** Portal-named fields a caller may send when creating/updating a vehicle. */
export interface VehicleWriteInput {
  registration_number?: string;
  type?: string;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  capacity?: number;
  status?: string;
  insurance_expiry?: string | null;
  insurance_policy?: string | null;
  fuel_type?: string | null;
  condition?: string | null;
  notes?: string | null;
  organization_id?: string;
}

/** Keys both CreateVehicleDto and UpdateVehicleDto declare, unrenamed. */
const SHARED_WRITE_KEYS = [
  'make',
  'model',
  'year',
  'capacity',
  'status',
  'insurance_expiry',
  'fuel_type',
  'condition',
  'notes',
] as const;

/** Keys only CreateVehicleDto declares (UpdateVehicleDto omits both). */
const CREATE_ONLY_KEYS = ['organization_id', 'insurance_policy'] as const;

/**
 * Build a DTO-shaped write body.
 *
 * The global ValidationPipe runs `whitelist: true, forbidNonWhitelisted: true`
 * (app-setup.ts), so ANY undeclared key 400s the entire request — the portal was
 * posting `registration_number`/`type` (renamed) plus `current_mileage`,
 * `next_service_date`, `license_expiry`, `color` and the derived `service_due`,
 * none of which either DTO declares. Mirrors createTransportRoute in routes.ts.
 */
export function toVehicleWritePayload(
  input: VehicleWriteInput,
  mode: 'create' | 'update',
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (input.registration_number !== undefined) {
    payload.vehicle_registration = input.registration_number;
  }
  if (input.type !== undefined) payload.vehicle_type = input.type;

  const keys =
    mode === 'create'
      ? [...SHARED_WRITE_KEYS, ...CREATE_ONLY_KEYS]
      : SHARED_WRITE_KEYS;
  for (const key of keys) {
    const value = input[key];
    if (value !== undefined) payload[key] = value;
  }
  return payload;
}
