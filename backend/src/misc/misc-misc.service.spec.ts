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
import { Prisma } from '@prisma/client';

describe('MiscHouseholdStudentsService', () => {
  let service: MiscHouseholdStudentsService;
  const scope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  } as const;
  const prisma: any = {
    profiles: { findUnique: jest.fn() },
    households: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    household_students: { findFirst: jest.fn(), create: jest.fn() },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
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
    prisma.profiles.findUnique.mockReset();
    prisma.students.findFirst.mockReset();
    prisma.household_students.findFirst.mockReset();
    prisma.household_students.create.mockReset();
    prisma.$queryRaw.mockReset();
    prisma.$transaction.mockReset();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'school-a',
    });
    prisma.household_students.findFirst.mockResolvedValue(null);
    prisma.$queryRaw
      .mockResolvedValueOnce([{ id: 'h1' }])
      .mockResolvedValueOnce([]);
    prisma.$transaction.mockImplementation(
      (callback: (tx: unknown) => unknown) => callback(prisma),
    );
  });

  it('throws Forbidden when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.linkStudent('u1', 'h1', 's1', scope)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('404s when household is in another tenant', async () => {
    prisma.$queryRaw.mockReset().mockResolvedValueOnce([]);
    await expect(service.linkStudent('u1', 'h1', 's1', scope)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('404s when student is in another tenant', async () => {
    prisma.students.findFirst.mockResolvedValueOnce(null);
    await expect(service.linkStudent('u1', 'h1', 's1', scope)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('conflicts when already linked', async () => {
    prisma.household_students.findFirst.mockResolvedValueOnce({ id: 'hs1' });
    await expect(service.linkStudent('u1', 'h1', 's1', scope)).rejects.toThrow(
      ConflictException,
    );
  });

  it('creates the link scoped to tenant', async () => {
    prisma.household_students.create.mockResolvedValue({ id: 'hs1' });
    await service.linkStudent('u1', 'h1', 's1', scope);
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
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
      callback(prisma),
    ),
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
    user_roles: { findMany: jest.fn() },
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
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'registrar', organization_id: null },
    ]);
  });

  it('throws Forbidden when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.importUnits('u1', { units: [] })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects a school-scoped academic role mutating the shared catalogue', async () => {
    prisma.user_roles.findMany.mockResolvedValueOnce([
      { role: 'registrar', organization_id: 'school-a' },
    ]);

    await expect(service.importUnits('u1', { units: [] })).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.courses.findMany).not.toHaveBeenCalled();
    expect(prisma.course_units.create).not.toHaveBeenCalled();
  });

  it('preserves import for an explicit tenant-wide academic role row', async () => {
    prisma.courses.findMany.mockResolvedValueOnce([]);

    await expect(service.importUnits('u1', { units: [] })).resolves.toEqual({
      successful: 0,
      failed: 0,
      errors: [],
    });
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'u1', tenant_id: 't1' },
      }),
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

  it('records a row error when the unit create throws (raw message sanitized)', async () => {
    prisma.courses.findMany.mockResolvedValue([{ id: 'c1', course_code: 'X' }]);
    // A raw Prisma error carries the failing column/constraint name; it must
    // never reach the client.
    prisma.course_units.create.mockRejectedValueOnce(
      new Error(
        'Unique constraint failed on the constraint: `course_units_unit_code_key`',
      ),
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
    expect(res.errors[0]).toMatchObject({ row: 1, field: 'unit_code' });
    // Generic, non-leaking message — no column/constraint/SQL detail.
    expect(res.errors[0].message).toBe('Row 1 could not be imported');
    expect(res.errors[0].message).not.toMatch(
      /constraint|course_units|unit_code_key/i,
    );
  });

  it('maps a known Prisma P2002 error to a friendly, non-leaking message', async () => {
    prisma.courses.findMany.mockResolvedValue([{ id: 'c1', course_code: 'X' }]);
    const prismaErr = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`unit_code`)',
      { code: 'P2002', clientVersion: '5.0.0' },
    );
    prisma.course_units.create.mockRejectedValueOnce(prismaErr);

    const res = await service.importUnits('u1', {
      units: [{ course_code: 'X', unit_code: 'U1', unit_name: 'Unit 1' }],
    });

    expect(res.errors[0].message).toBe(
      'A record with these details already exists.',
    );
    expect(res.errors[0].message).not.toMatch(/unit_code|constraint|failed/i);
  });

  it('falls back to a generic message when a non-Error is thrown', async () => {
    prisma.courses.findMany.mockResolvedValue([{ id: 'c1', course_code: 'X' }]);
    prisma.course_units.create.mockRejectedValueOnce('boom');

    const res = await service.importUnits('u1', {
      units: [{ course_code: 'X', unit_code: 'U1', unit_name: 'Unit 1' }],
    });

    expect(res.errors[0].message).toBe('Row 1 could not be imported');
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
    public_users: { findUnique: jest.fn() },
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

  it('has NO markPhoneVerified write path — verification is stamped only by /verify after a real OTP challenge (audit MED auth-control-bypass)', () => {
    expect(
      (service as unknown as Record<string, unknown>).markPhoneVerified,
    ).toBeUndefined();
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
