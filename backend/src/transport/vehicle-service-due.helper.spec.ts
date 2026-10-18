import { PrismaService } from '../prisma/prisma.service';
import {
  buildVehicleWhere,
  resolveServiceDueCutoff,
  withServiceDue,
  withServiceDueList,
} from './vehicle-service-due.helper';

/**
 * `service_due` is DERIVED — there is no such column on transport_vehicles
 * (schema.prisma: `next_service_due DateTime? @db.Date` is the only service
 * field). The portal fleet card guards its "Service due" warning on
 * `vehicle.service_due`, so while the flag was missing the warning could never
 * render and an overdue bus looked healthy. `?serviceDue=true` was likewise
 * dropped, so "vehicles due service" answered with the whole fleet.
 */
describe('vehicle-service-due helper', () => {
  const cutoff = new Date('2026-07-26T00:00:00.000Z'); // tenant-local start of day

  describe('withServiceDue', () => {
    it('flags a vehicle whose service date has passed', () => {
      const row = withServiceDue(
        { id: 'v1', next_service_due: new Date('2026-07-01T00:00:00.000Z') },
        cutoff,
      );
      expect(row.service_due).toBe(true);
    });

    it('flags a vehicle due TODAY (matches the { lte } boundary in officer stats)', () => {
      const row = withServiceDue(
        { next_service_due: new Date('2026-07-26T00:00:00.000Z') },
        cutoff,
      );
      expect(row.service_due).toBe(true);
    });

    it('does not flag a vehicle due tomorrow', () => {
      const row = withServiceDue(
        { next_service_due: new Date('2026-07-27T00:00:00.000Z') },
        cutoff,
      );
      expect(row.service_due).toBe(false);
    });

    it('treats a NULL due date as "no service scheduled", not overdue', () => {
      expect(
        withServiceDue({ next_service_due: null }, cutoff).service_due,
      ).toBe(false);
    });

    it('degrades to false (never throws) on a partially-selected row', () => {
      expect(withServiceDue({ id: 'v1' }, cutoff).service_due).toBe(false);
    });

    it('preserves every other column and the included relations', () => {
      const row = withServiceDue(
        {
          id: 'v1',
          vehicle_registration: 'KAA 123A',
          next_service_due: null,
          driver_vehicle_assignments: [{ id: 'a1' }],
        },
        cutoff,
      );
      expect(row.vehicle_registration).toBe('KAA 123A');
      expect(row.driver_vehicle_assignments).toEqual([{ id: 'a1' }]);
    });

    it('maps a whole list', () => {
      const rows = withServiceDueList(
        [
          { id: 'v1', next_service_due: new Date('2026-07-01T00:00:00.000Z') },
          { id: 'v2', next_service_due: new Date('2026-12-01T00:00:00.000Z') },
        ],
        cutoff,
      );
      expect(rows.map((r) => r.service_due)).toEqual([true, false]);
    });
  });

  describe('buildVehicleWhere', () => {
    it('always scopes to the tenant (Prisma is service_role and bypasses RLS)', () => {
      expect(buildVehicleWhere('tenant-1', {}, cutoff)).toEqual({
        tenant_id: 'tenant-1',
      });
    });

    it('restricts to the given ids, and an empty id set matches nothing', () => {
      expect(
        buildVehicleWhere('tenant-1', {}, cutoff, { ids: ['v-1', 'v-2'] }),
      ).toEqual({ tenant_id: 'tenant-1', id: { in: ['v-1', 'v-2'] } });
      expect(buildVehicleWhere('tenant-1', {}, cutoff, { ids: [] })).toEqual({
        tenant_id: 'tenant-1',
        id: { in: [] },
      });
    });

    it('preserves the resolved school predicate on every vehicle filter', () => {
      expect(
        buildVehicleWhere(
          'tenant-1',
          { organization_id: { in: ['org-a'] } },
          cutoff,
        ),
      ).toEqual({
        tenant_id: 'tenant-1',
        organization_id: { in: ['org-a'] },
      });
    });

    it('filters on the tenant-local day for serviceDue, excluding NULL due dates', () => {
      expect(
        buildVehicleWhere('tenant-1', {}, cutoff, { serviceDue: true }),
      ).toEqual({
        tenant_id: 'tenant-1',
        next_service_due: { not: null, lte: cutoff },
      });
    });

    it('leaves the due date unconstrained when serviceDue is false/absent', () => {
      expect(
        buildVehicleWhere('tenant-1', {}, cutoff, { serviceDue: false }),
      ).toEqual({ tenant_id: 'tenant-1' });
    });

    it('keeps status and search filters, and never drops tenant_id', () => {
      const where = buildVehicleWhere('tenant-1', {}, cutoff, {
        status: 'active',
        search: 'Toyota',
        serviceDue: true,
      });
      expect(where.tenant_id).toBe('tenant-1');
      expect(where.status).toBe('active');
      expect(where.OR).toHaveLength(3);
      expect(where.next_service_due).toEqual({ not: null, lte: cutoff });
    });
  });

  describe('resolveServiceDueCutoff', () => {
    it('uses the tenant-local calendar day, not the server instant', async () => {
      // 22:30 UTC on 2026-07-26 is already 2026-07-27 in Africa/Nairobi (UTC+3),
      // so a Nairobi tenant must see the 27th as "today" — a server-UTC boundary
      // would report a vehicle due on the 27th as not yet due for a whole day.
      const prisma = {
        tenants: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ timezone: 'Africa/Nairobi' }),
        },
      } as unknown as PrismaService;

      jest.useFakeTimers().setSystemTime(new Date('2026-07-26T22:30:00.000Z'));
      const nairobiCutoff = await resolveServiceDueCutoff(prisma, 'tenant-1');
      jest.useRealTimers();

      expect(nairobiCutoff.toISOString()).toBe('2026-07-27T00:00:00.000Z');
      expect(
        withServiceDue(
          { next_service_due: new Date('2026-07-27T00:00:00.000Z') },
          nairobiCutoff,
        ).service_due,
      ).toBe(true);
    });
  });
});
