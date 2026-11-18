/**
 * Wire -> portal row mapping for the transport module.
 *
 * The backend returns raw Prisma rows on GET /transport/vehicles and
 * /transport/routes, so the portal's field names were never populated:
 *   - vehicle_registration -> registration_number  (blank fleet-card heading:
 *     the number plate is the only human identifier a vehicle has)
 *   - vehicle_type         -> type                 (subtitle led with a bullet)
 *   - next_service_due     -> next_service_date    (+ derived service_due, so the
 *     "Service due" warning could never render)
 *   - route_stops          -> stops                (Route Stops dialog listed
 *     ZERO stops, so admins re-added stops that already existed)
 *
 * Both mappings must be ADDITIVE: TransportFleet.tsx reads
 * `v.vehicle_registration` and TransportDashboard.tsx counts `r.route_stops`, off
 * these same fetchers.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import type { RouteStop } from '@/lib/api/transport/routes';
import {
  fetchVehicles,
  fetchVehicle,
  fetchVehiclesDueService,
  fetchTransportRoute,
  fetchTransportRoutes,
  isServiceOverdue,
  mapRouteRow,
  mapRouteRows,
  mapVehicleRow,
  mapVehicleRows,
  toVehicleWritePayload,
} from '@/lib/api/transport';

const mockGet = vi.mocked(backendApi.get);

/** A vehicle row exactly as transport-fleet.service.ts returns it. */
const wireVehicle = (over: Record<string, unknown> = {}) => ({
  id: 'v1',
  tenant_id: 't1',
  organization_id: 'org-1',
  vehicle_registration: 'KAA 123A',
  vehicle_type: 'bus',
  make: 'Toyota',
  model: 'Coaster',
  capacity: 33,
  status: 'active',
  next_service_due: null as string | null,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  ...over,
});

describe('mapVehicleRow', () => {
  it('renames the wire columns onto the portal field names', () => {
    const row = mapVehicleRow(wireVehicle());
    expect(row.registration_number).toBe('KAA 123A');
    expect(row.type).toBe('bus');
  });

  it('keeps the wire keys so TransportFleet.tsx does not lose its registration column', () => {
    // That page declares its own local interface with vehicle_registration and
    // renders it in the fleet table; a destructive rename would blank it.
    const row = mapVehicleRow(wireVehicle());
    expect(row.vehicle_registration).toBe('KAA 123A');
  });

  it('preserves every other column instead of widening the row away', () => {
    const row = mapVehicleRow({ ...wireVehicle(), current_mileage: 84_000 });
    expect(row.make).toBe('Toyota');
    expect(row.model).toBe('Coaster');
    expect(row.capacity).toBe(33);
    expect(row.status).toBe('active');
    expect(row.current_mileage).toBe(84_000);
  });

  it('maps next_service_due onto next_service_date', () => {
    const row = mapVehicleRow(
      wireVehicle({ next_service_due: '2026-08-01T00:00:00.000Z' }),
    );
    expect(row.next_service_date).toBe('2026-08-01T00:00:00.000Z');
  });

  it('never yields undefined for the fleet-card heading', () => {
    // An empty string still renders an empty heading, but it can no longer be
    // `undefined` — which is what the interface promised and never delivered.
    const row = mapVehicleRow({});
    expect(row.registration_number).toBe('');
    expect(row.next_service_date).toBeNull();
    expect(row.service_due).toBe(false);
  });

  it('trusts the backend service_due flag when present', () => {
    // Authoritative: only the backend knows the tenant's IANA timezone.
    expect(
      mapVehicleRow(wireVehicle({ service_due: true, next_service_due: null }))
        .service_due,
    ).toBe(true);
    expect(
      mapVehicleRow(
        wireVehicle({
          service_due: false,
          next_service_due: '2020-01-01T00:00:00.000Z',
        }),
      ).service_due,
    ).toBe(false);
  });
});

describe('isServiceOverdue (portal fallback for an older backend)', () => {
  it('flags a past due date', () => {
    expect(isServiceOverdue('2026-07-01T00:00:00.000Z', '2026-07-26')).toBe(
      true,
    );
  });

  it('counts due TODAY as due, matching the backend { lte: startOfTenantLocalDay }', () => {
    expect(isServiceOverdue('2026-07-26T00:00:00.000Z', '2026-07-26')).toBe(
      true,
    );
  });

  it('does not flag a future due date', () => {
    expect(isServiceOverdue('2026-07-27T00:00:00.000Z', '2026-07-26')).toBe(
      false,
    );
  });

  it('treats a NULL due date as "no service scheduled", not overdue', () => {
    expect(isServiceOverdue(null, '2026-07-26')).toBe(false);
    expect(isServiceOverdue(undefined, '2026-07-26')).toBe(false);
  });

  it('compares CALENDAR DAYS, so a same-day instant is not off by one', () => {
    // next_service_due is @db.Date: the time component carries no information
    // and must not push a vehicle due today into "not yet due".
    vi.useFakeTimers();
    // 23:30 UTC on the 26th — a naive Date comparison against a UTC-midnight
    // @db.Date value is exactly where the off-by-one bites.
    vi.setSystemTime(new Date('2026-07-26T23:30:00.000Z'));
    const today = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    expect(isServiceOverdue(`${today}T00:00:00.000Z`)).toBe(true);
    vi.useRealTimers();
  });

  it('derives service_due through the mapper when the backend omits it', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-26T09:00:00.000Z'));
    expect(
      mapVehicleRow(wireVehicle({ next_service_due: '2026-07-20T00:00:00.000Z' }))
        .service_due,
    ).toBe(true);
    expect(
      mapVehicleRow(wireVehicle({ next_service_due: '2026-12-20T00:00:00.000Z' }))
        .service_due,
    ).toBe(false);
    vi.useRealTimers();
  });
});

describe('mapVehicleRows', () => {
  it('maps every row', () => {
    const rows = mapVehicleRows([
      wireVehicle(),
      wireVehicle({ id: 'v2', vehicle_registration: 'KBB 456B' }),
    ]);
    expect(rows.map((r) => r.registration_number)).toEqual([
      'KAA 123A',
      'KBB 456B',
    ]);
  });

  it('tolerates a non-array body instead of throwing inside react-query', () => {
    expect(
      mapVehicleRows(undefined as unknown as ReturnType<typeof wireVehicle>[]),
    ).toEqual([]);
  });
});

describe('toVehicleWritePayload', () => {
  it('renames onto the DTO fields and drops keys neither DTO declares', () => {
    // forbidNonWhitelisted: current_mileage / next_service_date / license_expiry
    // / color / service_due are not on CreateVehicleDto, so leaving any of them
    // in the body 400s the ENTIRE create.
    const payload = toVehicleWritePayload(
      {
        registration_number: 'KCC 789C',
        type: 'van',
        capacity: 14,
        organization_id: 'org-1',
        insurance_policy: 'POL-1',
        current_mileage: 1000,
        next_service_date: '2026-09-01',
        license_expiry: '2027-01-01',
        color: 'white',
        service_due: true,
      } as never,
      'create',
    );
    expect(payload).toEqual({
      vehicle_registration: 'KCC 789C',
      vehicle_type: 'van',
      capacity: 14,
      organization_id: 'org-1',
      insurance_policy: 'POL-1',
    });
  });

  it('drops create-only keys on an update (UpdateVehicleDto omits both)', () => {
    const payload = toVehicleWritePayload(
      {
        status: 'maintenance',
        organization_id: 'org-1',
        insurance_policy: 'POL-1',
      },
      'update',
    );
    expect(payload).toEqual({ status: 'maintenance' });
  });

  it('omits undefined fields rather than sending nulls', () => {
    expect(toVehicleWritePayload({ capacity: 20 }, 'update')).toEqual({
      capacity: 20,
    });
  });
});

const routeStop = (id: string, stop_name: string, stop_order: number): RouteStop => ({
  id,
  route_id: 'r1',
  stop_name,
  stop_order,
  created_at: '2026-01-01T00:00:00.000Z',
});

describe('mapRouteRow', () => {
  it('exposes route_stops as stops for RouteStopsDialog', () => {
    const row = mapRouteRow({
      id: 'r1',
      route_stops: [routeStop('s1', 'Westlands', 1), routeStop('s2', 'Sarit', 2)],
    });
    expect(row.stops.map((s) => s.stop_name)).toEqual(['Westlands', 'Sarit']);
  });

  it('keeps route_stops so TransportDashboard "Total Stops" does not go to zero', () => {
    const row = mapRouteRow({
      id: 'r1',
      route_stops: [routeStop('s1', 'Westlands', 1)],
    });
    expect(row.route_stops).toHaveLength(1);
  });

  it('falls back to an empty array when the relation is absent', () => {
    expect(mapRouteRow({}).stops).toEqual([]);
    expect(mapRouteRow({ route_stops: null }).stops).toEqual([]);
  });

  it('maps a list and tolerates a non-array body', () => {
    expect(
      mapRouteRows([{ route_stops: [{ id: 's1' }] }] as never)[0].stops,
    ).toHaveLength(1);
    expect(mapRouteRows(null as never)).toEqual([]);
  });
});

describe('transport fetchers apply the mappers', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.useRealTimers());

  it('fetchVehicles maps the list', async () => {
    mockGet.mockResolvedValue({ data: [wireVehicle()] });
    const [vehicle] = await fetchVehicles();
    expect(vehicle.registration_number).toBe('KAA 123A');
    expect(vehicle.type).toBe('bus');
  });

  it('fetchVehicle maps the detail read', async () => {
    mockGet.mockResolvedValue({ data: wireVehicle({ service_due: true }) });
    const vehicle = await fetchVehicle('v1');
    expect(vehicle.registration_number).toBe('KAA 123A');
    expect(vehicle.service_due).toBe(true);
  });

  it('fetchVehiclesDueService asks the backend to filter and maps the result', async () => {
    mockGet.mockResolvedValue({
      data: [wireVehicle({ service_due: true, next_service_due: '2026-07-01T00:00:00.000Z' })],
    });
    const [vehicle] = await fetchVehiclesDueService();
    expect(mockGet).toHaveBeenCalledWith('/transport/vehicles', {
      params: { serviceDue: 'true', page: '1', limit: '100' },
    });
    expect(vehicle.service_due).toBe(true);
    expect(vehicle.next_service_date).toBe('2026-07-01T00:00:00.000Z');
  });

  it('fetchTransportRoute exposes stops (the Route Stops dialog reads route.stops)', async () => {
    mockGet.mockResolvedValue({
      data: {
        id: 'r1',
        route_name: 'Route A',
        route_stops: [{ id: 's1', stop_name: 'Westlands', stop_order: 1 }],
      },
    });
    const route = await fetchTransportRoute('r1');
    expect(route.stops).toHaveLength(1);
    expect(route.stops[0].stop_name).toBe('Westlands');
  });

  it('fetchTransportRoutes exposes stops on every route and keeps route_stops', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'r1', route_stops: [{ id: 's1' }, { id: 's2' }] }],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const [route] = await fetchTransportRoutes();
    expect(route.stops).toHaveLength(2);
    expect(route.route_stops).toHaveLength(2);
  });
});
