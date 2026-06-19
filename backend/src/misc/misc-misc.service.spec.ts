import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { MiscHouseholdStudentsService } from './misc-household-students.service';
import { MiscTvetEquipmentService } from './misc-tvet-equipment.service';
import { MiscCourseUnitsImportService } from './misc-course-units-import.service';
import { MiscAuthOtpService } from './misc-auth-otp.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscHouseholdStudentsService', () => {
  let service: MiscHouseholdStudentsService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    households: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    household_students: { findFirst: jest.fn(), create: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscHouseholdStudentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscHouseholdStudentsService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.households.findFirst.mockResolvedValue({ id: 'h1' });
    prisma.students.findFirst.mockResolvedValue({ id: 's1' });
    prisma.household_students.findFirst.mockResolvedValue(null);
  });

  it('throws Forbidden when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.linkStudent('u1', 'h1', 's1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('404s when household is in another tenant', async () => {
    prisma.households.findFirst.mockResolvedValueOnce(null);
    await expect(service.linkStudent('u1', 'h1', 's1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('404s when student is in another tenant', async () => {
    prisma.students.findFirst.mockResolvedValueOnce(null);
    await expect(service.linkStudent('u1', 'h1', 's1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('conflicts when already linked', async () => {
    prisma.household_students.findFirst.mockResolvedValueOnce({ id: 'hs1' });
    await expect(service.linkStudent('u1', 'h1', 's1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('creates the link scoped to tenant', async () => {
    prisma.household_students.create.mockResolvedValue({ id: 'hs1' });
    await service.linkStudent('u1', 'h1', 's1');
    expect(prisma.household_students.create).toHaveBeenCalledWith({
      data: { tenant_id: 't1', household_id: 'h1', student_id: 's1' },
    });
  });
});

describe('MiscTvetEquipmentService', () => {
  let service: MiscTvetEquipmentService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    tvet_equipment: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    tvet_equipment_maintenance: { create: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscTvetEquipmentService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscTvetEquipmentService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  it('throws Forbidden when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.list('u1')).rejects.toThrow(ForbiddenException);
  });

  it('list scopes by tenant and an optional workshop filter', async () => {
    prisma.tvet_equipment.findMany.mockResolvedValue([]);

    await service.list('u1', 'w1');

    expect(prisma.tvet_equipment.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 't1', workshop_id: 'w1' },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  });

  it('list omits the workshop filter when none is supplied', async () => {
    prisma.tvet_equipment.findMany.mockResolvedValue([]);

    await service.list('u1');

    expect(prisma.tvet_equipment.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 't1' },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  });

  it('create stamps the tenant and defaults workshop/status', async () => {
    prisma.tvet_equipment.findFirst.mockResolvedValueOnce(null);
    prisma.tvet_equipment.create.mockResolvedValue({ id: 'eq1' });

    await service.create('u1', { name: 'Lathe', asset_code: 'A1' } as never);

    const data = prisma.tvet_equipment.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe('t1');
    expect(data.workshop_id).toBeNull();
    expect(data.status).toBe('operational');
  });

  it('create honours an explicit workshop and status', async () => {
    prisma.tvet_equipment.findFirst.mockResolvedValueOnce(null);
    prisma.tvet_equipment.create.mockResolvedValue({ id: 'eq2' });

    await service.create('u1', {
      name: 'Drill',
      asset_code: 'A2',
      workshop_id: 'w9',
      status: 'maintenance',
    } as never);

    const data = prisma.tvet_equipment.create.mock.calls[0][0].data;
    expect(data.workshop_id).toBe('w9');
    expect(data.status).toBe('maintenance');
  });

  it('create dedups on (tenant_id, asset_code): returns existing, no new row', async () => {
    const existing = { id: 'eq9', tenant_id: 't1', asset_code: 'A1' };
    prisma.tvet_equipment.findFirst.mockResolvedValueOnce(existing);

    const res = await service.create('u1', {
      name: 'Lathe',
      asset_code: 'A1',
    } as never);

    expect(prisma.tvet_equipment.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', asset_code: 'A1' },
    });
    expect(res).toBe(existing);
    expect(prisma.tvet_equipment.create).not.toHaveBeenCalled();
  });

  it('logMaintenance 404s when equipment not in tenant', async () => {
    prisma.tvet_equipment.findFirst.mockResolvedValueOnce(null);
    await expect(service.logMaintenance('u1', 'e1', 'note')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('logMaintenance writes a maintenance row', async () => {
    prisma.tvet_equipment.findFirst.mockResolvedValueOnce({ id: 'e1' });
    prisma.tvet_equipment_maintenance.create.mockResolvedValue({ id: 'm1' });
    await service.logMaintenance('u1', 'e1', 'serviced');
    expect(prisma.tvet_equipment_maintenance.create).toHaveBeenCalledWith({
      data: { tenant_id: 't1', equipment_id: 'e1', notes: 'serviced' },
    });
  });
});

describe('MiscCourseUnitsImportService', () => {
  let service: MiscCourseUnitsImportService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    courses: { findMany: jest.fn() },
    course_units: { create: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscCourseUnitsImportService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscCourseUnitsImportService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  it('throws Forbidden when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.importUnits('u1', { units: [] })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('reports a failed row when course_code does not resolve', async () => {
    prisma.courses.findMany.mockResolvedValue([]);
    const res = await service.importUnits('u1', {
      units: [{ course_code: 'X', unit_code: 'U1', unit_name: 'Unit 1' }],
    });
    expect(res.successful).toBe(0);
    expect(res.failed).toBe(1);
    expect(res.errors[0]).toMatchObject({ row: 1, field: 'course_code' });
  });

  it('records a row error when the unit create throws', async () => {
    prisma.courses.findMany.mockResolvedValue([{ id: 'c1', course_code: 'X' }]);
    prisma.course_units.create.mockRejectedValueOnce(
      new Error('duplicate unit_code'),
    );

    const res = await service.importUnits('u1', {
      units: [
        {
          course_code: 'X',
          unit_code: 'U1',
          unit_name: 'Unit 1',
          credits: 3,
          description: 'desc',
          order_number: 1,
        },
      ],
    });

    expect(res.successful).toBe(0);
    expect(res.failed).toBe(1);
    expect(res.errors[0]).toMatchObject({
      row: 1,
      field: 'unit_code',
      message: 'duplicate unit_code',
    });
  });

  it('falls back to a generic message when a non-Error is thrown', async () => {
    prisma.courses.findMany.mockResolvedValue([{ id: 'c1', course_code: 'X' }]);
    prisma.course_units.create.mockRejectedValueOnce('boom');

    const res = await service.importUnits('u1', {
      units: [{ course_code: 'X', unit_code: 'U1', unit_name: 'Unit 1' }],
    });

    expect(res.errors[0].message).toBe('Failed to import unit');
  });

  it('imports a unit when course resolves', async () => {
    prisma.courses.findMany.mockResolvedValue([{ id: 'c1', course_code: 'X' }]);
    prisma.course_units.create.mockResolvedValue({ id: 'cu1' });
    const res = await service.importUnits('u1', {
      units: [{ course_code: 'X', unit_code: 'U1', unit_name: 'Unit 1' }],
    });
    expect(res.successful).toBe(1);
    expect(res.failed).toBe(0);
    expect(prisma.course_units.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ tenant_id: 't1', course_id: 'c1' }),
    });
  });
});

describe('MiscAuthOtpService', () => {
  let service: MiscAuthOtpService;
  const prisma = {
    public_users: { findUnique: jest.fn(), update: jest.fn() },
    user_phone_verifications: { create: jest.fn() },
    // F-040: callback-form $transaction runs the body against the tx client.
    $transaction: jest.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscAuthOtpService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscAuthOtpService);
    jest.clearAllMocks();
  });

  it('404s marking a non-existent user', async () => {
    prisma.public_users.findUnique.mockResolvedValueOnce(null);
    await expect(service.markPhoneVerified('u1', '+254')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('stamps phone_verified_at', async () => {
    prisma.public_users.findUnique.mockResolvedValueOnce({ id: 'u1' });
    prisma.public_users.update.mockResolvedValue({});
    const res = await service.markPhoneVerified('u1', '+254700');
    expect(res).toEqual({ success: true });
    expect(prisma.public_users.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u1' },
        data: expect.objectContaining({ phone_verified_at: expect.any(Date) }),
      }),
    );
    // No tenant_id on the user → audit row must NOT be written (else arm).
    expect(prisma.user_phone_verifications.create).not.toHaveBeenCalled();
  });

  it('also writes a user_phone_verifications audit row when the user has a tenant_id', async () => {
    prisma.public_users.findUnique.mockResolvedValueOnce({
      id: 'u1',
      tenant_id: 'tenant-1',
    });
    prisma.public_users.update.mockResolvedValue({});
    prisma.user_phone_verifications.create.mockResolvedValue({});
    const res = await service.markPhoneVerified('u1', '+254711');
    expect(res).toEqual({ success: true });
    expect(prisma.user_phone_verifications.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: 'u1',
        phone: '+254711',
        verified_at: expect.any(Date),
      }),
    });
  });

  it('isPhoneVerified reflects stamp presence', async () => {
    prisma.public_users.findUnique.mockResolvedValueOnce({
      phone_verified_at: new Date(),
    });
    expect(await service.isPhoneVerified('u1')).toEqual({
      phone_verified: true,
    });
    prisma.public_users.findUnique.mockResolvedValueOnce({
      phone_verified_at: null,
    });
    expect(await service.isPhoneVerified('u1')).toEqual({
      phone_verified: false,
    });
  });
});
