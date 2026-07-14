import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AcademicEnrollmentCreateService } from './academic-enrollment-create.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicEnrollmentCreateService', () => {
  let service: AcademicEnrollmentCreateService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    enrollment_history: { findFirst: jest.fn(), create: jest.fn() },
  };

  const baseDto = { student_id: 's-1', class_id: 'c-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicEnrollmentCreateService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(AcademicEnrollmentCreateService);
  });

  afterEach(() => jest.clearAllMocks());

  it('rejects a caller without a tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.create('user-1', baseDto)).rejects.toThrow(
      ForbiddenException,
    );
    expect(mockPrisma.enrollment_history.create).not.toHaveBeenCalled();
  });

  it('throws when the student is not in the caller tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue(null);
    await expect(service.create('user-1', baseDto)).rejects.toThrow(
      NotFoundException,
    );
    expect(mockPrisma.students.findFirst.mock.calls[0][0].where).toEqual({
      id: 's-1',
      tenant_id: 't-1',
      deleted_at: null,
    });
  });

  it('throws when the class is not in the caller tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst.mockResolvedValue(null);
    await expect(service.create('user-1', baseDto)).rejects.toThrow(
      NotFoundException,
    );
    expect(mockPrisma.classes.findFirst.mock.calls[0][0].where).toEqual({
      id: 'c-1',
      tenant_id: 't-1',
    });
  });

  it('validates the transfer source class when provided', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst
      .mockResolvedValueOnce({ id: 'c-1' })
      .mockResolvedValueOnce(null);
    await expect(
      service.create('user-1', { ...baseDto, transfer_from_class_id: 'c-0' }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.classes.findFirst.mock.calls[1][0].where).toEqual({
      id: 'c-0',
      tenant_id: 't-1',
    });
  });

  it('returns the existing open placement instead of creating a duplicate', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst.mockResolvedValue({ id: 'c-1' });
    const open = { id: 'eh-existing' };
    mockPrisma.enrollment_history.findFirst.mockResolvedValue(open);

    const result = await service.create('user-1', baseDto);

    expect(result).toBe(open);
    expect(mockPrisma.enrollment_history.create).not.toHaveBeenCalled();
    expect(
      mockPrisma.enrollment_history.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't-1',
      student_id: 's-1',
      class_id: 'c-1',
      exited_at: null,
      deleted_at: null,
    });
  });

  it('creates a placement with defaults when none is open', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst.mockResolvedValue({ id: 'c-1' });
    mockPrisma.enrollment_history.findFirst.mockResolvedValue(null);
    const created = { id: 'eh-new' };
    mockPrisma.enrollment_history.create.mockResolvedValue(created);

    const result = await service.create('user-1', baseDto);

    expect(result).toBe(created);
    const data = mockPrisma.enrollment_history.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe('t-1');
    expect(data.student_id).toBe('s-1');
    expect(data.class_id).toBe('c-1');
    expect(data.is_repeat).toBe(false);
    expect(data.is_transfer).toBe(false);
    expect(data.transfer_from_class_id).toBeNull();
    expect(data.house).toBeNull();
    expect(data.enrolled_at).toBeInstanceOf(Date);
  });

  it('honors the supplied enrolled_at, flags and house', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.classes.findFirst.mockResolvedValue({ id: 'c-1' });
    mockPrisma.enrollment_history.findFirst.mockResolvedValue(null);
    mockPrisma.enrollment_history.create.mockResolvedValue({ id: 'eh-new' });

    await service.create('user-1', {
      ...baseDto,
      enrolled_at: '2026-01-15T00:00:00.000Z',
      is_repeat: true,
      is_transfer: true,
      transfer_from_class_id: 'c-0',
      house: 'Red House',
    });

    const data = mockPrisma.enrollment_history.create.mock.calls[0][0].data;
    expect(data.enrolled_at).toEqual(new Date('2026-01-15T00:00:00.000Z'));
    expect(data.is_repeat).toBe(true);
    expect(data.is_transfer).toBe(true);
    expect(data.transfer_from_class_id).toBe('c-0');
    expect(data.house).toBe('Red House');
  });
});
