// PENDING-MIGRATION-COVERAGE: transport_route_versions @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_vehicle_evidence @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_vehicle_write_intents @ 20261023000100_transport_evidence_history_and_guards.sql
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { TransportService } from './transport.service';
import { TransportFleetService } from './transport-fleet.service';
import { TransportRoutesService } from './transport-routes.service';
import { TransportAssignmentsService } from './transport-assignments.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { incompleteInput } from './fixtures/incomplete-input';
import type { VehicleEvidenceWrite } from './transport.helper';

const VEHICLE_INTENT = 'a1b2c3d4-e5f6-4890-abcd-ef1234567891';
type VehicleCreate = Prisma.transport_vehiclesUncheckedCreateInput &
  VehicleEvidenceWrite;

describe('TransportService [PENDING MIGRATION — NOT DEPLOYED: transport_route_versions] [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_evidence] [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_write_intents]', () => {
  let service: TransportService;

  const mockPrismaService = {
    // R75: transport assignment start_date resolves the tenant-local date.
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    transport_vehicles: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    transport_drivers: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    transport_routes: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    route_stops: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      // addRouteStop computes stop_order server-side (max+1); default: empty.
      aggregate: jest.fn().mockResolvedValue({ _max: { stop_order: null } }),
      deleteMany: jest.fn(),
      // getTransportStats now measures "Total Stops" (the portal tile used to
      // read a key the endpoint never sent) — see transport-stats.helper.ts.
      count: jest.fn().mockResolvedValue(0),
    },
    transport_assignments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      // Monthly revenue = active assignments per route x that route's fee.
      groupBy: jest.fn().mockResolvedValue([]),
    },
    // The delete guard counts dependent history before allowing a hard delete
    // (fuel spend is money, trips are a safety record). Default 0 = nothing
    // blocking, so the pre-existing "deletes a vehicle" cases still pass; the
    // guard's own blocking behaviour is covered in
    // transport-delete-guard.helper.spec.ts.
    fuel_logs: { count: jest.fn().mockResolvedValue(0) },
    transport_trips: { count: jest.fn().mockResolvedValue(0) },
    // BPA-TRANSPORT: vehicle writes report computed records (evidence + school
    // policy) and route reads need to know whether a version is published.
    transport_vehicle_write_intents: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
      count: jest.fn().mockResolvedValue(0),
    },
    transport_vehicle_evidence: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      upsert: jest.fn(),
    },
    tenant_settings: { findFirst: jest.fn().mockResolvedValue(null) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    transport_route_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'rv-1', version: 1 }),
      // deleteRoute refuses while any published version exists.
      count: jest.fn().mockResolvedValue(0),
    },
    driver_vehicle_assignments: {
      // deleteDriver now counts this child: its FK is ON DELETE CASCADE, so a
      // bare delete erased every assignment with no error.
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
    // academic_year_id is a required FK on transport_assignments; the service
    // resolves the tenant's current year server-side before creating.
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({ id: 'ay-current' }),
    },
    // R42-02: createVehicle/createDriver/createRoute validate a client-supplied
    // organization_id against the caller's tenant via assertOrganizationInTenant.
    organizations: {
      findFirst: jest.fn(),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'live-student' }]),
    // Supports BOTH forms: the array form (reorderRouteStops) and the
    // interactive-callback form (assignDriverToVehicle), where the callback
    // receives a tx client — here the same mock prisma proxy.
    $transaction: jest.fn((arg) =>
      typeof arg === 'function' ? arg(mockPrismaService) : Promise.resolve(arg),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransportService,
        TransportFleetService,
        TransportRoutesService,
        TransportAssignmentsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TransportService>(TransportService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========== VEHICLES ==========
  describe('createVehicle', () => {
    it('should create a vehicle', async () => {
      const data = {
        vehicle_registration: 'KAA 123A',
        make: 'Toyota',
        model: 'HiAce',
        capacity: 30,
        status: 'active',
        tenant_id: 'tenant-1',
      };
      const expected = { id: 'v-1', ...data };
      mockPrismaService.transport_vehicles.create.mockResolvedValue(expected);

      const result = await service.createVehicle(
        incompleteInput<VehicleCreate>({ ...data, intent_id: VEHICLE_INTENT }),
        'actor-1',
      );

      // The vehicle plus its computed records status (fail closed: no policy).
      expect(result).toEqual({
        ...expected,
        records: {
          assignable: false,
          blockers: [
            { code: 'policy_unconfigured' },
            { code: 'capacity_stale', kind: 'capacity' },
          ],
          label: 'records incomplete',
          status: 'records_incomplete',
        },
      });
      expect(mockPrismaService.transport_vehicles.create).toHaveBeenCalledWith({
        data,
      });
    });

    it('should create a vehicle with an in-tenant organization_id', async () => {
      const data = {
        vehicle_registration: 'KAA 123A',
        tenant_id: 'tenant-1',
        organization_id: '11111111-1111-4111-8111-111111111111',
      };
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
      });
      mockPrismaService.transport_vehicles.create.mockResolvedValue({
        id: 'v-1',
        ...data,
      });

      await service.createVehicle(
        incompleteInput<VehicleCreate>({ ...data, intent_id: VEHICLE_INTENT }),
        'actor-1',
      );

      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith({
        where: {
          id: '11111111-1111-4111-8111-111111111111',
          tenant_id: 'tenant-1',
        },
        select: { id: true },
      });
      expect(mockPrismaService.transport_vehicles.create).toHaveBeenCalledWith({
        data,
      });
    });

    it('should coerce the date-only insurance_expiry to a Date on create', async () => {
      const data = {
        vehicle_registration: 'KAA 123A',
        insurance_expiry: '2027-01-15',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.transport_vehicles.create.mockResolvedValue({
        id: 'v-1',
        ...data,
      });

      await service.createVehicle(
        incompleteInput<VehicleCreate>({ ...data, intent_id: VEHICLE_INTENT }),
        'actor-1',
      );

      expect(mockPrismaService.transport_vehicles.create).toHaveBeenCalledWith({
        data: { ...data, insurance_expiry: new Date('2027-01-15') },
      });
    });

    // R42-02 REGRESSION: a foreign-tenant organization_id (in-tenant lookup
    // returns null) must 404 and must never create the vehicle.
    it('should reject a foreign-tenant organization_id and not create', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.createVehicle(
          incompleteInput<Prisma.transport_vehiclesUncheckedCreateInput>({
            vehicle_registration: 'KAA 123A',
            tenant_id: 'tenant-1',
            organization_id: '22222222-2222-4222-8222-222222222222',
          }),
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrismaService.transport_vehicles.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findAllVehicles', () => {
    it('should return vehicles for a tenant', async () => {
      const vehicles = [{ id: 'v-1', vehicle_registration: 'KAA 123A' }];
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue(vehicles);

      const result = await service.findAllVehicles('tenant-1', 'actor-1');

      // Each row carries the derived service_due flag (no such column exists).
      expect(result).toEqual([{ ...vehicles[0], service_due: false }]);
      expect(
        mockPrismaService.transport_vehicles.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
        }),
      );
    });

    it('pages with skip/take and a stable id tiebreak, defaulting to 100', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', 'actor-1', {
        page: 3,
        limit: 25,
      });
      await service.findAllVehicles('tenant-1', 'actor-1');

      const [paged, unpaged] =
        mockPrismaService.transport_vehicles.findMany.mock.calls.map(
          (c: unknown[]) => c[0],
        );
      expect(paged).toEqual(
        expect.objectContaining({
          skip: 50,
          take: 25,
          orderBy: [{ vehicle_registration: 'asc' }, { id: 'asc' }],
        }),
      );
      expect(unpaged).toEqual(expect.objectContaining({ skip: 0, take: 100 }));
    });

    it('restricts to the assigned ids while keeping tenant scope and registration order', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', 'actor-1', {
        ids: ['v-1', 'v-2'],
      });

      expect(
        mockPrismaService.transport_vehicles.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', id: { in: ['v-1', 'v-2'] } },
          orderBy: [{ vehicle_registration: 'asc' }, { id: 'asc' }],
        }),
      );
    });

    it('should apply status filter', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', 'actor-1', {
        status: 'active',
      });

      expect(
        mockPrismaService.transport_vehicles.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it('should apply search filter with OR conditions', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', 'actor-1', {
        search: 'Toyota',
      });

      expect(
        mockPrismaService.transport_vehicles.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ OR: expect.any(Array) }),
        }),
      );
    });

    it('projects only non-PII driver columns (no national_id/dob/emergency_contact)', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', 'actor-1');

      const arg =
        mockPrismaService.transport_vehicles.findMany.mock.calls[0][0];
      const driverProjection =
        arg.include.driver_vehicle_assignments.include.transport_drivers;
      expect(driverProjection).toEqual({
        select: {
          id: true,
          first_name: true,
          last_name: true,
          phone: true,
          license_number: true,
          status: true,
        },
      });
      // PII must NOT be eager-included
      expect(driverProjection.select.national_id).toBeUndefined();
      expect(driverProjection.select.date_of_birth).toBeUndefined();
      expect(driverProjection.select.emergency_contact_name).toBeUndefined();
      expect(driverProjection.select.emergency_contact_phone).toBeUndefined();
      // not the full-row eager include
      expect(driverProjection).not.toBe(true);
    });
  });

  describe('findVehicleById', () => {
    it('should return vehicle when found, carrying the derived service_due flag', async () => {
      const vehicle = { id: 'v-1', tenant_id: 'tenant-1' };
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(vehicle);
      const result = await service.findVehicleById(
        'v-1',
        'tenant-1',
        'actor-1',
      );
      // service_due is DERIVED (no such column); the portal fleet card guards its
      // "Service due" warning on it, so it must be present on detail reads too.
      expect(result).toEqual({ ...vehicle, service_due: false });
    });

    it('should throw NotFoundException when vehicle not found', async () => {
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(null);
      await expect(
        service.findVehicleById('bad', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('projects only non-PII driver columns (no national_id/dob/emergency_contact)', async () => {
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
        id: 'v-1',
        tenant_id: 'tenant-1',
      });

      await service.findVehicleById('v-1', 'tenant-1', 'actor-1');

      const arg =
        mockPrismaService.transport_vehicles.findFirst.mock.calls[0][0];
      const driverProjection =
        arg.include.driver_vehicle_assignments.include.transport_drivers;
      expect(driverProjection).toEqual({
        select: {
          id: true,
          first_name: true,
          last_name: true,
          phone: true,
          license_number: true,
          status: true,
        },
      });
      expect(driverProjection.select.national_id).toBeUndefined();
      expect(driverProjection.select.date_of_birth).toBeUndefined();
      expect(driverProjection.select.emergency_contact_name).toBeUndefined();
      expect(driverProjection.select.emergency_contact_phone).toBeUndefined();
      expect(driverProjection).not.toBe(true);
    });
  });

  describe('updateVehicle', () => {
    it('should update vehicle after verifying it exists', async () => {
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
        id: 'v-1',
      });
      mockPrismaService.transport_vehicles.update.mockResolvedValue({
        id: 'v-1',
        make: 'Isuzu',
      });
      const result = await service.updateVehicle(
        'v-1',
        'tenant-1',
        {
          make: 'Isuzu',
          intent_id: VEHICLE_INTENT,
        },
        'actor-1',
      );
      expect(result.make).toBe('Isuzu');
    });

    it('should throw NotFoundException when vehicle not found', async () => {
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(null);
      await expect(
        service.updateVehicle('bad', 'tenant-1', {}, 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteVehicle', () => {
    it('should delete a vehicle after verifying it exists', async () => {
      const vehicle = {
        id: 'v-1',
        tenant_id: 'tenant-1',
        driver_vehicle_assignments: [],
      };
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(vehicle);
      mockPrismaService.transport_vehicles.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.deleteVehicle('v-1', 'tenant-1', 'actor-1');

      expect(result).toEqual({ count: 1 });
    });

    it('should throw NotFoundException when vehicle not found', async () => {
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteVehicle('bad-id', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== DRIVERS ==========
  describe('createDriver', () => {
    it('should create a driver and coerce the date-only license_expiry to a Date', async () => {
      const data = {
        first_name: 'John',
        last_name: 'Doe',
        phone: '+254700000000',
        license_number: 'DL-001',
        license_expiry: '2027-06-30',
        tenant_id: 'tenant-1',
      };
      const expected = { id: 'd-1', ...data };
      mockPrismaService.transport_drivers.create.mockResolvedValue(expected);

      const result = await service.createDriver(
        incompleteInput<Prisma.transport_driversUncheckedCreateInput>(data),
        'actor-1',
      );

      expect(result).toEqual(expected);
      expect(mockPrismaService.transport_drivers.create).toHaveBeenCalledWith({
        data: { ...data, license_expiry: new Date('2027-06-30') },
      });
      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
    });

    it('creates a driver linked to live staff in the selected organization', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.transport_drivers.create.mockResolvedValue({
        id: 'd-1',
      });

      await expect(
        service.createDriver(
          incompleteInput<Prisma.transport_driversUncheckedCreateInput>({
            first_name: 'John',
            last_name: 'Doe',
            license_expiry: '2027-06-30',
            tenant_id: 'tenant-1',
            organization_id: 'org-1',
            staff_id: 'staff-1',
          }),
          'actor-1',
        ),
      ).resolves.toEqual({ id: 'd-1' });
      expect(mockPrismaService.transport_drivers.create).toHaveBeenCalled();
    });

    // R42-02 REGRESSION: a foreign-tenant organization_id must 404 and must
    // never create the driver.
    it('should reject a foreign-tenant organization_id and not create', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.createDriver(
          incompleteInput<Prisma.transport_driversUncheckedCreateInput>({
            first_name: 'John',
            last_name: 'Doe',
            tenant_id: 'tenant-1',
            organization_id: '22222222-2222-4222-8222-222222222222',
          }),
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.transport_drivers.create).not.toHaveBeenCalled();
    });

    it('rejects a staff link outside the tenant and selected organization', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.createDriver(
          incompleteInput<Prisma.transport_driversUncheckedCreateInput>({
            first_name: 'John',
            last_name: 'Doe',
            license_expiry: '2027-06-30',
            tenant_id: 'tenant-1',
            organization_id: 'org-1',
            staff_id: 'foreign-staff',
          }),
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'foreign-staff',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(mockPrismaService.transport_drivers.create).not.toHaveBeenCalled();
    });
  });

  describe('findAllDrivers', () => {
    it('should return drivers for a tenant', async () => {
      const drivers = [{ id: 'd-1', first_name: 'John' }];
      mockPrismaService.transport_drivers.findMany.mockResolvedValue(drivers);
      mockPrismaService.transport_drivers.count.mockResolvedValue(101);

      const result = await service.findAllDrivers('tenant-1', 'actor-1');

      expect(result).toEqual({
        items: drivers,
        meta: { page: 1, limit: 50, total: 101, hasMore: true },
      });
      expect(mockPrismaService.transport_drivers.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should apply status filter', async () => {
      mockPrismaService.transport_drivers.findMany.mockResolvedValue([]);
      mockPrismaService.transport_drivers.count.mockResolvedValue(0);
      await service.findAllDrivers('tenant-1', 'actor-1', {
        status: 'active',
      });
      expect(mockPrismaService.transport_drivers.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it('should apply search filter with OR conditions', async () => {
      mockPrismaService.transport_drivers.findMany.mockResolvedValue([]);
      mockPrismaService.transport_drivers.count.mockResolvedValue(0);

      await service.findAllDrivers('tenant-1', 'actor-1', {
        search: 'John',
      });

      expect(mockPrismaService.transport_drivers.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ OR: expect.any(Array) }),
        }),
      );
    });
  });

  describe('findDriverById', () => {
    it('should return driver when found', async () => {
      const driver = { id: 'd-1' };
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue(driver);
      const result = await service.findDriverById('d-1', 'tenant-1', 'actor-1');
      expect(result).toEqual(driver);
    });

    it('should throw NotFoundException when driver not found', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue(null);
      await expect(
        service.findDriverById('bad', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateDriver', () => {
    it('should update driver after verifying it exists', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd-1',
        organization_id: 'org-1',
      });
      mockPrismaService.transport_drivers.update.mockResolvedValue({
        id: 'd-1',
        first_name: 'Jane',
      });
      const result = await service.updateDriver(
        'd-1',
        'tenant-1',
        {
          first_name: 'Jane',
        },
        'actor-1',
      );
      expect(result.first_name).toBe('Jane');
      // The write repeats the school the earlier read was authorised for.
      expect(
        mockPrismaService.transport_drivers.update.mock.calls[0][0].where,
      ).toEqual({
        id: 'd-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
      });
    });

    it('should coerce a date-only license_expiry string to a Date', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd-1',
      });
      mockPrismaService.transport_drivers.update.mockResolvedValue({
        id: 'd-1',
      });

      await service.updateDriver(
        'd-1',
        'tenant-1',
        {
          license_expiry: '2028-01-15',
        },
        'actor-1',
      );

      const arg =
        mockPrismaService.transport_drivers.update.mock.calls[0][0].data;
      expect(arg.license_expiry).toEqual(new Date('2028-01-15'));
      expect(arg.updated_at).toBeInstanceOf(Date);
    });

    it('should not add license_expiry when omitted', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd-1',
      });
      mockPrismaService.transport_drivers.update.mockResolvedValue({
        id: 'd-1',
      });

      await service.updateDriver(
        'd-1',
        'tenant-1',
        {
          first_name: 'Jane',
        },
        'actor-1',
      );

      const arg =
        mockPrismaService.transport_drivers.update.mock.calls[0][0].data;
      expect('license_expiry' in arg).toBe(false);
    });

    it('should throw NotFoundException when driver not found', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue(null);
      await expect(
        service.updateDriver('bad', 'tenant-1', {}, 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteDriver', () => {
    it('REGRESSION: refuses to delete a driver who has trips or assignments', async () => {
      // deleteDriver previously had NO dependency guard at all. Its children
      // fail differently and silently: transport_trips.driver_id is
      // ON DELETE SET NULL (the journey survives with nobody attached to it)
      // and driver_vehicle_assignments.driver_id is ON DELETE CASCADE (erased).
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'driver-1',
      });
      mockPrismaService.transport_trips.count.mockResolvedValue(4);
      mockPrismaService.driver_vehicle_assignments.count.mockResolvedValue(2);

      await expect(
        service.deleteDriver('driver-1', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(/4 trip record\(s\) and 2 vehicle assignment\(s\)/);
      expect(
        mockPrismaService.transport_drivers.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('REGRESSION: holds the driver locked across the dependency count', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'driver-1',
      });
      mockPrismaService.transport_trips.count.mockResolvedValue(0);
      mockPrismaService.driver_vehicle_assignments.count.mockResolvedValue(0);
      mockPrismaService.transport_drivers.deleteMany.mockResolvedValue({
        count: 1,
      });

      await service.deleteDriver('driver-1', 'tenant-1', 'actor-1');

      const sql = JSON.stringify(mockPrismaService.$queryRaw.mock.calls[0][0]);
      expect(sql).toMatch(/FOR UPDATE/);
      expect(sql).toMatch(/public\.transport_drivers/);
    });

    it('should delete a driver after verifying it exists', async () => {
      const driver = {
        id: 'd-1',
        tenant_id: 'tenant-1',
        driver_vehicle_assignments: [],
      };
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue(driver);
      mockPrismaService.transport_drivers.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.deleteDriver('d-1', 'tenant-1', 'actor-1');

      expect(result).toEqual({ count: 1 });
    });

    it('should throw NotFoundException when driver not found', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteDriver('bad-id', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== ROUTES ==========
  describe('createRoute', () => {
    it('should create a route', async () => {
      const data = {
        route_name: 'Route A',
        vehicle_registration: 'KAA 123A',
        is_active: true,
        tenant_id: 'tenant-1',
      };
      const expected = { id: 'r-1', ...data };
      mockPrismaService.transport_routes.create.mockResolvedValue(expected);

      const result = await service.createRoute(
        incompleteInput<Prisma.transport_routesUncheckedCreateInput>(data),
        'actor-1',
      );

      expect(result).toEqual(expected);
      expect(mockPrismaService.transport_routes.create).toHaveBeenCalledWith({
        data,
      });
    });

    // R42-02 REGRESSION: a foreign-tenant organization_id must 404 and must
    // never create the route.
    it('should reject a foreign-tenant organization_id and not create', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.createRoute(
          incompleteInput<Prisma.transport_routesUncheckedCreateInput>({
            route_name: 'Route A',
            tenant_id: 'tenant-1',
            organization_id: '22222222-2222-4222-8222-222222222222',
          }),
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.transport_routes.create).not.toHaveBeenCalled();
    });
  });

  describe('findAllRoutes', () => {
    it('should return routes for a tenant', async () => {
      const routes = [{ id: 'r-1', route_name: 'Route A' }];
      mockPrismaService.transport_routes.findMany.mockResolvedValue(routes);
      mockPrismaService.transport_routes.count.mockResolvedValueOnce(1);

      const result = await service.findAllRoutes('tenant-1', 'actor-1');

      expect(result).toEqual({
        data: routes,
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      });
    });

    it('should filter by active status', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);

      await service.findAllRoutes('tenant-1', 'actor-1', { active: true });

      expect(mockPrismaService.transport_routes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ is_active: true }),
        }),
      );
    });

    it('should filter by vehicle registration', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);

      await service.findAllRoutes('tenant-1', 'actor-1', {
        vehicleRegistration: 'KAA 123A',
      });

      expect(mockPrismaService.transport_routes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ vehicle_registration: 'KAA 123A' }),
        }),
      );
    });
  });

  describe('findAssignedRoutePage', () => {
    it('pages only the supplied route ids inside the tenant', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);
      mockPrismaService.transport_routes.count.mockResolvedValueOnce(0);

      await service.findAssignedRoutePage('tenant-1', ['r-1'], { limit: 5 });

      expect(
        mockPrismaService.transport_routes.findMany.mock.calls[0][0],
      ).toMatchObject({
        where: { tenant_id: 'tenant-1', id: { in: ['r-1'] } },
        take: 6,
      });
    });
  });

  describe('findRouteById', () => {
    it('should return route when found', async () => {
      const route = { id: 'r-1' };
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(route);
      const result = await service.findRouteById(
        'r-1',
        'tenant-1',
        true,
        'actor-1',
      );
      expect(result).toEqual({
        ...route,
        publication: { state: 'published', version: 1 },
      });
    });

    it('should throw NotFoundException when route not found', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.findRouteById('bad', 'tenant-1', true, 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateRoute', () => {
    it('should update route after verifying it exists', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r-1',
      });
      mockPrismaService.transport_routes.update.mockResolvedValue({
        id: 'r-1',
        route_name: 'Route B',
      });
      const result = await service.updateRoute(
        'r-1',
        'tenant-1',
        {
          route_name: 'Route B',
        },
        'actor-1',
      );
      expect(result.route_name).toBe('Route B');
    });

    it('should throw NotFoundException when route not found', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.updateRoute('bad', 'tenant-1', {}, 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteRoute', () => {
    it('should delete a route after verifying it exists', async () => {
      const route = {
        id: 'r-1',
        tenant_id: 'tenant-1',
        route_stops: [],
        transport_assignments: [],
      };
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(route);
      mockPrismaService.transport_routes.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.deleteRoute('r-1', 'tenant-1', 'actor-1');

      expect(result).toEqual({ count: 1 });
    });

    it('should throw NotFoundException when route not found', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteRoute('bad-id', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== ROUTE STOPS ==========
  describe('addRouteStop', () => {
    it('should create a route stop after verifying route ownership and set tenant_id', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r-1',
      });
      const expected = {
        id: 's-1',
        route_id: 'r-1',
        stop_name: 'Stop A',
        stop_order: 1,
        tenant_id: 'tenant-1',
      };
      mockPrismaService.route_stops.create.mockResolvedValue(expected);

      const result = await service.addRouteStop(
        'r-1',
        'tenant-1',
        {
          stop_name: 'Stop A',
          stop_order: 1,
        },
        'actor-1',
      );

      expect(result).toEqual(expected);
      // Route ownership scoped by tenant_id.
      expect(mockPrismaService.transport_routes.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'r-1', tenant_id: 'tenant-1' },
        }),
      );
      // tenant_id + route_id stamped server-side on the new stop.
      expect(mockPrismaService.route_stops.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          route_id: 'r-1',
          tenant_id: 'tenant-1',
        }),
      });
    });

    // REGRESSION R6-09/R6-26: adding a stop to another tenant's route must 404
    // (route findFirst scoped by tenant_id returns null) and must never create.
    it('should throw NotFoundException for a route owned by another tenant', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);

      await expect(
        service.addRouteStop(
          'foreign-route',
          'tenant-1',
          {
            stop_name: 'Injected',
            stop_order: 1,
          },
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.route_stops.create).not.toHaveBeenCalled();
    });
  });

  describe('updateRouteStop', () => {
    it('should update a route stop after verifying ownership', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrismaService.route_stops.update.mockResolvedValue({
        id: 's-1',
        stop_name: 'Updated',
      });
      const result = await service.updateRouteStop(
        's-1',
        'tenant-1',
        {
          stop_name: 'Updated',
        },
        'actor-1',
      );
      expect(result.stop_name).toBe('Updated');
    });

    it('should throw NotFoundException when route stop not found', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue(null);
      await expect(
        service.updateRouteStop('bad', 'tenant-1', {}, 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteRouteStop', () => {
    it('should delete a route stop after verifying ownership', async () => {
      const stop = {
        id: 's-1',
        route_id: 'r-1',
        transport_routes: { organization_id: 'org-1' },
      };
      mockPrismaService.route_stops.findFirst.mockResolvedValue(stop);
      mockPrismaService.route_stops.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteRouteStop(
        's-1',
        'tenant-1',
        'actor-1',
      );

      expect(result).toEqual({ count: 1 });
    });

    it('should throw NotFoundException when route stop not found', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteRouteStop('bad-id', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('reorderRouteStops', () => {
    it('should reorder stops in a transaction', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r-1',
      });
      mockPrismaService.route_stops.updateMany.mockResolvedValue({ count: 1 });
      const stopOrders = [
        { stopId: 's-1', order: 2 },
        { stopId: 's-2', order: 1 },
      ];

      await service.reorderRouteStops('r-1', stopOrders, 'tenant-1', 'actor-1');

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
    });

    it('should throw NotFoundException when route not found', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.reorderRouteStops(
          'bad',
          [{ stopId: 's-1', order: 1 }],
          'tenant-1',
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== DRIVER-VEHICLE ASSIGNMENTS ==========
  describe('assignDriverToVehicle', () => {
    it('should end existing assignment and create new one (tenant-scoped, in a transaction)', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd-1',
        organization_id: 'org-1',
      });
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
        id: 'v-1',
        organization_id: 'org-1',
      });
      mockPrismaService.driver_vehicle_assignments.updateMany.mockResolvedValue(
        { count: 1 },
      );
      const newAssignment = {
        id: 'dva-1',
        driver_id: 'd-1',
        vehicle_id: 'v-1',
        assignment_date: expect.any(Date),
        tenant_id: 'tenant-1',
      };
      mockPrismaService.driver_vehicle_assignments.create.mockResolvedValue(
        newAssignment,
      );

      const result = await service.assignDriverToVehicle(
        {
          driverId: 'd-1',
          vehicleId: 'v-1',
          tenantId: 'tenant-1',
        },
        'actor-1',
      );

      // REGRESSION R6-07/R6-08/R6-25: the updateMany that closes prior
      // assignments MUST be tenant-scoped, otherwise it ends another tenant's
      // active driver assignment.
      expect(
        mockPrismaService.driver_vehicle_assignments.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          driver_id: 'd-1',
          tenant_id: 'tenant-1',
          end_date: null,
          transport_drivers: { organization_id: 'org-1' },
          transport_vehicles: { organization_id: 'org-1' },
        },
        // R76: end_date is @db.Date — the source now writes the tenant-local
        // calendar date STRING from resolveTenantLocalDate (`const today =
        // await this.localDate(...)`, returns Promise<string>), not new Date().
        data: { end_date: expect.any(String) },
      });
      // close + create run inside a single $transaction.
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(result).toEqual(newAssignment);
    });

    // REGRESSION R6-07/R6-24: a driverId owned by another tenant must 404 and
    // never touch driver_vehicle_assignments.
    it('should throw NotFoundException for a driver owned by another tenant', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue(null);

      await expect(
        service.assignDriverToVehicle(
          {
            driverId: 'foreign-driver',
            vehicleId: 'v-1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrismaService.driver_vehicle_assignments.updateMany,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.driver_vehicle_assignments.create,
      ).not.toHaveBeenCalled();
    });

    // REGRESSION R6-24: a vehicleId owned by another tenant must 404.
    it('should throw NotFoundException for a vehicle owned by another tenant', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd-1',
      });
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(null);

      await expect(
        service.assignDriverToVehicle(
          {
            driverId: 'd-1',
            vehicleId: 'foreign-vehicle',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrismaService.driver_vehicle_assignments.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('endDriverAssignment', () => {
    it('should end a driver assignment', async () => {
      mockPrismaService.driver_vehicle_assignments.findFirst
        .mockResolvedValueOnce({ id: 'dva-1', end_date: null })
        .mockResolvedValueOnce({ id: 'dva-1', end_date: new Date() });
      mockPrismaService.driver_vehicle_assignments.updateMany.mockResolvedValue(
        { count: 1 },
      );
      const result = await service.endDriverAssignment(
        'dva-1',
        'tenant-1',
        'actor-1',
      );
      expect(result.end_date).toBeDefined();
    });

    it('should throw NotFoundException when assignment not found', async () => {
      mockPrismaService.driver_vehicle_assignments.findFirst.mockResolvedValue(
        null,
      );
      await expect(
        service.endDriverAssignment('bad', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== STUDENT ASSIGNMENTS ==========
  describe('assignStudentToRoute', () => {
    it('should assign student when no existing assignment (after ownership checks)', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r-1',
      });
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      const assignment = { id: 'ta-1', student_id: 's-1', route_id: 'r-1' };
      mockPrismaService.transport_assignments.create.mockResolvedValue(
        assignment,
      );

      const result = await service.assignStudentToRoute(
        {
          studentId: 's-1',
          routeId: 'r-1',
          tenantId: 'tenant-1',
        },
        'actor-1',
      );

      expect(result).toEqual(assignment);
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 's-1', tenant_id: 'tenant-1', deleted_at: null },
          select: { id: true },
        }),
      );
    });

    it('should validate the stop belongs to the route + tenant when stopId given', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r-1',
      });
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 'st-1' });
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.transport_assignments.create.mockResolvedValue({
        id: 'ta-1',
      });

      await service.assignStudentToRoute(
        {
          studentId: 's-1',
          routeId: 'r-1',
          stopId: 'st-1',
          tenantId: 'tenant-1',
        },
        'actor-1',
      );

      expect(mockPrismaService.route_stops.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'st-1',
            route_id: 'r-1',
            transport_routes: { tenant_id: 'tenant-1' },
          }),
        }),
      );
    });

    // REGRESSION R6-24: a studentId owned by another tenant must 404 and never
    // create a cross-tenant FK-referencing assignment row.
    it('should throw NotFoundException for a student owned by another tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.assignStudentToRoute(
          {
            studentId: 'foreign-student',
            routeId: 'r-1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
    });

    // REGRESSION R6-24: a routeId owned by another tenant must 404.
    it('should throw NotFoundException for a route owned by another tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);

      await expect(
        service.assignStudentToRoute(
          {
            studentId: 's-1',
            routeId: 'foreign-route',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
    });

    // REGRESSION R6-24: a stopId not on the route / not in tenant must 404.
    it('should throw NotFoundException for a foreign stop', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r-1',
      });
      mockPrismaService.route_stops.findFirst.mockResolvedValue(null);

      await expect(
        service.assignStudentToRoute(
          {
            studentId: 's-1',
            routeId: 'r-1',
            stopId: 'foreign-stop',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when student already assigned', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r-1',
      });
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue({
        id: 'ta-existing',
        is_active: true,
      });

      await expect(
        service.assignStudentToRoute(
          {
            studentId: 's-1',
            routeId: 'r-1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('removeStudentFromRoute', () => {
    it('should deactivate student assignment', async () => {
      mockPrismaService.transport_assignments.findFirst
        .mockResolvedValueOnce({ id: 'ta-1', is_active: true })
        .mockResolvedValueOnce({ id: 'ta-1', is_active: false });
      mockPrismaService.transport_assignments.updateMany.mockResolvedValue({
        count: 1,
      });
      const result = await service.removeStudentFromRoute(
        'ta-1',
        'tenant-1',
        'actor-1',
      );
      expect(result.is_active).toBe(false);
    });

    it('should throw NotFoundException when assignment not found', async () => {
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.removeStudentFromRoute('bad', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findStudentAssignments', () => {
    it('should return assignments for a tenant', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      const result = await service.findStudentAssignments(
        'tenant-1',
        'actor-1',
      );
      expect(result).toEqual({
        data: [],
        meta: { total: 0, page: 1, limit: 25, hasMore: false },
      });
    });

    it('should apply filters', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      await service.findStudentAssignments('tenant-1', 'actor-1', {
        routeId: 'r-1',
        active: true,
      });
      expect(
        mockPrismaService.transport_assignments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ route_id: 'r-1', is_active: true }),
        }),
      );
    });

    it('should filter by studentId', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      await service.findStudentAssignments('tenant-1', 'actor-1', {
        studentId: 's-1',
      });
      expect(
        mockPrismaService.transport_assignments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 's-1' }),
        }),
      );
    });
  });

  // ========== STATS ==========
  describe('getTransportStats', () => {
    it('should return aggregated transport statistics', async () => {
      mockPrismaService.transport_vehicles.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(8);
      mockPrismaService.transport_drivers.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(4);
      mockPrismaService.transport_routes.count
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(2);
      mockPrismaService.transport_assignments.count.mockResolvedValue(50);
      mockPrismaService.route_stops.count.mockResolvedValue(12);
      mockPrismaService.transport_routes.findMany.mockResolvedValue([
        { id: 'route-a', monthly_fee: '2500.00' },
      ]);
      mockPrismaService.transport_assignments.groupBy.mockResolvedValue([
        { route_id: 'route-a', _count: { _all: 4 } },
      ]);
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        currency: 'UGX',
      });

      const result = await service.getTransportStats('tenant-1', 'actor-1');

      // The three keys the portal tiles bind — totalStops / totalStudents /
      // monthlyRevenue — used to be absent from this body entirely.
      expect(result).toEqual({
        totalVehicles: 10,
        activeVehicles: 8,
        totalDrivers: 5,
        activeDrivers: 4,
        totalRoutes: 3,
        activeRoutes: 2,
        studentsUsingTransport: 50,
        totalStops: 12,
        totalStudents: 50,
        monthlyRevenue: '10000.00',
        currency: 'UGX',
      });
    });

    it('aggregates fractional Decimal route fees exactly and never invents a currency', async () => {
      mockPrismaService.transport_vehicles.count.mockResolvedValue(0);
      mockPrismaService.transport_drivers.count.mockResolvedValue(0);
      mockPrismaService.transport_routes.count.mockResolvedValue(0);
      mockPrismaService.transport_assignments.count.mockResolvedValue(3);
      mockPrismaService.route_stops.count.mockResolvedValue(0);
      mockPrismaService.transport_routes.findMany.mockResolvedValue([
        { id: 'route-decimal', monthly_fee: '0.10' },
      ]);
      mockPrismaService.transport_assignments.groupBy.mockResolvedValue([
        { route_id: 'route-decimal', _count: { _all: 3 } },
      ]);
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        currency: 'not-a-code',
      });

      const result = await service.getTransportStats('tenant-1', 'actor-1');

      expect(result.monthlyRevenue).toBe('0.30');
      expect(result.currency).toBeNull();
    });
  });

  // ========== BPA-TRANSPORT DELEGATES ==========
  describe('BPA-TRANSPORT delegates', () => {
    it('forwards each custody-safe operation to the service that owns it, arguments unchanged', async () => {
      const spies = {
        records: jest
          .spyOn(TransportFleetService.prototype, 'getVehicleRecords')
          .mockResolvedValue('records' as never),
        publish: jest
          .spyOn(TransportRoutesService.prototype, 'publishRoute')
          .mockResolvedValue('published' as never),
        versions: jest
          .spyOn(TransportRoutesService.prototype, 'listRouteVersions')
          .mockResolvedValue('versions' as never),
        assign: jest
          .spyOn(TransportAssignmentsService.prototype, 'assignLearnerToTrip')
          .mockResolvedValue('assigned' as never),
        end: jest
          .spyOn(TransportAssignmentsService.prototype, 'endTripAssignment')
          .mockResolvedValue('ended' as never),
      };
      try {
        const query = { limit: 10, before_version: 4 };
        const input = {
          tenantId: 'tenant-1',
          tripId: 'trip-1',
          studentId: 'student-1',
          consentRef: 'consent-1',
          intentId: 'intent-1',
        };
        await expect(
          service.getVehicleRecords('veh-1', 'tenant-1', 'actor-1'),
        ).resolves.toBe('records');
        await expect(
          service.publishRoute('route-1', 'tenant-1', 'intent-1', 'actor-1'),
        ).resolves.toBe('published');
        await expect(
          service.listRouteVersions('route-1', 'tenant-1', query, 'actor-1'),
        ).resolves.toBe('versions');
        await expect(
          service.assignLearnerToTrip(input, 'actor-1'),
        ).resolves.toBe('assigned');
        await expect(
          service.endTripAssignment('seat-1', 'tenant-1', 'actor-1'),
        ).resolves.toBe('ended');
        expect(spies.records).toHaveBeenCalledWith(
          'veh-1',
          'tenant-1',
          'actor-1',
        );
        expect(spies.publish).toHaveBeenCalledWith(
          'route-1',
          'tenant-1',
          'intent-1',
          'actor-1',
        );
        expect(spies.versions).toHaveBeenCalledWith(
          'route-1',
          'tenant-1',
          query,
          'actor-1',
        );
        expect(spies.assign).toHaveBeenCalledWith(input, 'actor-1');
        expect(spies.end).toHaveBeenCalledWith('seat-1', 'tenant-1', 'actor-1');
      } finally {
        Object.values(spies).forEach((spy) => spy.mockRestore());
      }
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('assignStudentToRoute — branch edge cases', async () => {
    // No assignment input at all: fails before any service_role query runs.
    await expect(
      service.assignStudentToRoute(undefined as never, 'actor-1'),
    ).rejects.toThrow(TypeError);
    expect(mockPrismaService.students.findFirst).not.toHaveBeenCalled();
    expect(mockPrismaService.transport_routes.findFirst).not.toHaveBeenCalled();
  });
});
