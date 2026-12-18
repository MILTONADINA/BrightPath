import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { GuardiansService } from './guardians.service';
import { GuardiansLinksService } from './guardians-links.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GuardiansService', () => {
  let service: GuardiansService;
  const TENANT_WIDE = { tenantWide: true, organizationIds: [] };
  const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

  const mockPrismaService = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
    guardians: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    student_guardians: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      updateMany: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    // INV-TENANCY-003: findAll now resolves an organization scope before it
    // lists. A single-organization tenant keeps the tenant-wide behaviour these
    // cases assert.
    organizations: {
      count: jest.fn().mockResolvedValue(1),
      findFirst: jest.fn(),
    },
    // R9-14: linkToStudent / updateStudentGuardianLink now wrap demote + write
    // in $transaction. The mock proxies student_guardians so existing
    // assertions on create/update/updateMany continue to hold.
    $transaction: jest.fn((cb: any) =>
      cb({
        $queryRaw: mockPrismaService.$queryRaw,
        student_guardians: mockPrismaService.student_guardians,
        students: mockPrismaService.students,
        // Relationship checks run inside the same transaction as the student
        // lock so an unlink and a parent exeat cannot observe contradictory
        // link state.
        guardians: mockPrismaService.guardians,
      }),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GuardiansService,
        GuardiansLinksService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<GuardiansService>(GuardiansService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a guardian with tenant_id and updated_at', async () => {
      const dto = {
        first_name: 'John',
        last_name: 'Doe',
        phone_primary: '+254712345678',
        email: 'john@example.com',
      };
      const mockCreated = { id: 'guard-1', ...dto, tenant_id: 'tenant-1' };
      mockPrismaService.guardians.create.mockResolvedValue(mockCreated);

      const result = await service.create(dto as any, 'tenant-1', TENANT_WIDE);

      expect(result.id).toBe('guard-1');
      expect(mockPrismaService.guardians.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          updated_at: expect.any(Date),
        }),
      });
    });
  });

  describe('findAll', () => {
    it('should return all guardians for a tenant with relations', async () => {
      const mockGuardians = [
        {
          id: 'g-1',
          first_name: 'Alice',
          last_name: 'K',
          student_guardians: [],
          users: null,
        },
      ];
      mockPrismaService.guardians.findMany.mockResolvedValue(mockGuardians);
      mockPrismaService.guardians.count.mockResolvedValue(1);

      const result = await service.findAll(
        'tenant-1',
        undefined,
        {},
        TENANT_WIDE,
      );

      expect(result.data).toHaveLength(1);
      expect(mockPrismaService.guardians.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
          select: expect.objectContaining({
            student_guardians: expect.any(Object),
          }),
        }),
      );
    });

    it('should order by created_at desc', async () => {
      mockPrismaService.guardians.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', undefined, {}, TENANT_WIDE);

      expect(mockPrismaService.guardians.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
      );
    });

    it('R76 #7: projects only safe fields — never national_id/employer/work_phone', async () => {
      mockPrismaService.guardians.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', undefined, {}, TENANT_WIDE);

      const callArg = mockPrismaService.guardians.findMany.mock.calls[0][0];
      // No top-level `include` (which would return every column); a clamped
      // top-level `select` instead.
      expect(callArg.include).toBeUndefined();
      expect(callArg.select).toBeDefined();
      // The list view renders `occupation`, so it stays; the truly sensitive
      // identifiers must be absent from the projection entirely.
      expect(callArg.select.occupation).toBe(true);
      expect(callArg.select.national_id).toBeUndefined();
      expect(callArg.select.employer).toBeUndefined();
      expect(callArg.select.work_phone).toBeUndefined();
      expect(callArg.select.first_name).toBe(true);
    });
  });

  describe('findOne', () => {
    it('should return guardian with student links and user info', async () => {
      const mockGuardian = {
        id: 'g-1',
        tenant_id: 'tenant-1',
        first_name: 'Bob',
        student_guardians: [{ students: { id: 's-1' } }],
        users: { id: 'u-1', email: 'bob@test.com' },
      };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);

      const result = await service.findOne('g-1', 'tenant-1', TENANT_WIDE);

      expect(result.id).toBe('g-1');
      expect(result.student_guardians).toHaveLength(1);
    });

    it('R76 #7: projects only safe fields — excludes national_id/occupation/employer/work_phone', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue({
        id: 'g-1',
        student_guardians: [],
        users: null,
      });

      await service.findOne('g-1', 'tenant-1', TENANT_WIDE);

      const callArg = mockPrismaService.guardians.findFirst.mock.calls[0][0];
      expect(callArg.include).toBeUndefined();
      expect(callArg.select).toBeDefined();
      expect(callArg.select.national_id).toBeUndefined();
      expect(callArg.select.occupation).toBeUndefined();
      expect(callArg.select.employer).toBeUndefined();
      expect(callArg.select.work_phone).toBeUndefined();
      expect(callArg.select.first_name).toBe(true);
      expect(callArg.select.student_guardians).toBeDefined();
    });

    it('should throw NotFoundException when guardian not found', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('nonexistent', 'tenant-1', TENANT_WIDE),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw with descriptive message including guardian ID', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('g-123', 'tenant-1', TENANT_WIDE),
      ).rejects.toThrow('Guardian with ID g-123 not found');
    });
  });

  describe('update', () => {
    it('should update guardian after verifying existence', async () => {
      const mockGuardian = {
        id: 'g-1',
        tenant_id: 'tenant-1',
        first_name: 'Old',
      };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);
      mockPrismaService.guardians.update.mockResolvedValue({
        ...mockGuardian,
        first_name: 'New',
      });

      const result = await service.update(
        'g-1',
        'tenant-1',
        {
          first_name: 'New',
        } as any,
        TENANT_WIDE,
      );

      expect(result.first_name).toBe('New');
      expect(mockPrismaService.guardians.update).toHaveBeenCalledWith({
        where: { id: 'g-1', tenant_id: 'tenant-1' },
        data: expect.objectContaining({
          first_name: 'New',
          updated_at: expect.any(Date),
        }),
      });
    });

    it('should throw NotFoundException when updating nonexistent guardian', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.update('bad-id', 'tenant-1', {} as any, TENANT_WIDE),
      ).rejects.toThrow(NotFoundException);
    });

    it('strips client-supplied tenant_id and user_id from the write (mass-assignment / cross-tenant IDOR)', async () => {
      const mockGuardian = { id: 'g-1', tenant_id: 'tenant-1' };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);
      mockPrismaService.guardians.update.mockResolvedValue(mockGuardian);

      await service.update(
        'g-1',
        'tenant-1',
        {
          first_name: 'New',
          tenant_id: 'attacker-tenant',
          user_id: 'attacker-user',
        } as any,
        TENANT_WIDE,
      );

      const callArg = mockPrismaService.guardians.update.mock.calls[0][0];
      expect(callArg.where).toEqual({ id: 'g-1', tenant_id: 'tenant-1' });
      expect(callArg.data.first_name).toBe('New');
      expect(callArg.data).not.toHaveProperty('tenant_id');
      expect(callArg.data).not.toHaveProperty('user_id');
    });

    it('only writes the columns the body actually provided (partial PATCH)', async () => {
      const mockGuardian = { id: 'g-1', tenant_id: 'tenant-1' };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);
      mockPrismaService.guardians.update.mockResolvedValue(mockGuardian);

      await service.update(
        'g-1',
        'tenant-1',
        { city: 'Nairobi' } as any,
        TENANT_WIDE,
      );

      const callArg = mockPrismaService.guardians.update.mock.calls[0][0];
      expect(callArg.data).toEqual({
        city: 'Nairobi',
        updated_at: expect.any(Date),
      });
    });
  });

  describe('remove', () => {
    it('should remove student_guardian links and then delete the guardian', async () => {
      const mockGuardian = {
        id: 'g-1',
        tenant_id: 'tenant-1',
        student_guardians: [],
        users: null,
      };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);
      mockPrismaService.student_guardians.deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 2 });
      mockPrismaService.guardians.deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.remove('g-1', 'tenant-1', TENANT_WIDE);

      expect(
        mockPrismaService.student_guardians.deleteMany,
      ).toHaveBeenCalledWith({
        where: { guardian_id: 'g-1', tenant_id: 'tenant-1' },
      });
      expect(
        (mockPrismaService.guardians as any).deleteMany,
      ).toHaveBeenCalledWith({
        where: { id: 'g-1', tenant_id: 'tenant-1' },
      });
      expect(result.count).toBe(1);
    });

    it('should throw NotFoundException when removing nonexistent guardian', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.remove('bad-id', 'tenant-1', TENANT_WIDE),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('linkToStudent', () => {
    const linkDto = {
      guardian_id: 'g-1',
      student_id: 's-1',
      tenant_id: 'tenant-1',
      relationship: 'father',
      is_primary_contact: false,
      is_emergency_contact: true,
      can_pickup: true,
    };

    it('should create a link between guardian and student', async () => {
      const mockGuardian = {
        id: 'g-1',
        tenant_id: 'tenant-1',
        student_guardians: [],
        users: null,
      };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);
      (mockPrismaService as any).students = {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 's-1', tenant_id: 'tenant-1' }),
      };
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue(null);
      mockPrismaService.student_guardians.create.mockResolvedValue({
        id: 'link-1',
        ...linkDto,
      });

      const result = await service.linkToStudent(linkDto as any, TENANT_WIDE);

      expect(result.id).toBe('link-1');
      // R73 #15: the student guard must exclude soft-deleted students.
      expect(
        (mockPrismaService as any).students.findFirst,
      ).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 's-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
        }),
        select: { id: true },
      });
      expect(mockPrismaService.student_guardians.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          guardian_id: 'g-1',
          student_id: 's-1',
          updated_at: expect.any(Date),
        }),
      });
    });

    it('should throw NotFoundException when the student is soft-deleted (R73 #15)', async () => {
      const mockGuardian = {
        id: 'g-1',
        tenant_id: 'tenant-1',
        student_guardians: [],
        users: null,
      };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);
      // findFirst applies deleted_at: null, so a soft-deleted student → no row.
      (mockPrismaService as any).students = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(
        service.linkToStudent(linkDto as any, TENANT_WIDE),
      ).rejects.toThrow(NotFoundException);
      expect(
        (mockPrismaService as any).students.findFirst,
      ).toHaveBeenCalledWith({
        where: expect.objectContaining({ deleted_at: null }),
        select: { id: true },
      });
      expect(mockPrismaService.student_guardians.create).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when guardian does not exist', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue(null);

      (mockPrismaService as any).students = {
        findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
      };
      await expect(
        service.linkToStudent(linkDto as any, TENANT_WIDE),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when student does not exist', async () => {
      const mockGuardian = {
        id: 'g-1',
        tenant_id: 'tenant-1',
        student_guardians: [],
        users: null,
      };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);
      (mockPrismaService as any).students = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(
        service.linkToStudent(linkDto as any, TENANT_WIDE),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when link already exists', async () => {
      const mockGuardian = {
        id: 'g-1',
        tenant_id: 'tenant-1',
        student_guardians: [],
        users: null,
      };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);
      (mockPrismaService as any).students = {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 's-1', tenant_id: 'tenant-1' }),
      };
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue({ id: 'existing-link' });

      const { BadRequestException } = require('@nestjs/common');
      await expect(
        service.linkToStudent(linkDto as any, TENANT_WIDE),
      ).rejects.toThrow(BadRequestException);
    });

    it('should unset other primary contacts when is_primary_contact is true', async () => {
      const primaryDto = { ...linkDto, is_primary_contact: true };
      const mockGuardian = {
        id: 'g-1',
        tenant_id: 'tenant-1',
        student_guardians: [],
        users: null,
      };
      mockPrismaService.guardians.findFirst.mockResolvedValue(mockGuardian);
      (mockPrismaService as any).students = {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 's-1', tenant_id: 'tenant-1' }),
      };
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue(null);
      (mockPrismaService.student_guardians as any).updateMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });
      mockPrismaService.student_guardians.create.mockResolvedValue({
        id: 'link-2',
        ...primaryDto,
      });

      await service.linkToStudent(primaryDto as any, TENANT_WIDE);

      expect(
        (mockPrismaService.student_guardians as any).updateMany,
      ).toHaveBeenCalledWith({
        where: {
          student_id: 's-1',
          tenant_id: 'tenant-1',
          is_primary_contact: true,
        },
        data: { is_primary_contact: false },
      });
    });

    it('R9-14: demotes + creates atomically (a failed create rolls back the demote)', async () => {
      const primaryDto = { ...linkDto, is_primary_contact: true };
      mockPrismaService.guardians.findFirst.mockResolvedValue({
        id: 'g-1',
        tenant_id: 'tenant-1',
        student_guardians: [],
        users: null,
      });
      (mockPrismaService as any).students = {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 's-1', tenant_id: 'tenant-1' }),
      };
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue(null);
      (mockPrismaService.student_guardians as any).updateMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });
      mockPrismaService.student_guardians.create = jest
        .fn()
        .mockRejectedValue(new Error('FK violation'));

      await expect(
        service.linkToStudent(primaryDto as any, TENANT_WIDE),
      ).rejects.toThrow('FK violation');

      // Both writes ran inside the single $transaction callback so the demote
      // is rolled back rather than committed standalone.
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      expect(
        (mockPrismaService.student_guardians as any).updateMany,
      ).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.student_guardians.create).toHaveBeenCalledTimes(
        1,
      );
    });
  });

  describe('unlinkFromStudent', () => {
    it('should delete the link between student and guardian', async () => {
      const mockLink = {
        id: 'link-1',
        student_id: 's-1',
        guardian_id: 'g-1',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue(mockLink);
      mockPrismaService.student_guardians.deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });

      const result = await service.unlinkFromStudent(
        's-1',
        'g-1',
        'tenant-1',
        TENANT_WIDE,
      );

      expect(result.count).toBe(1);
      expect(
        (mockPrismaService.student_guardians as any).deleteMany,
      ).toHaveBeenCalledWith({
        where: { id: 'link-1', tenant_id: 'tenant-1' },
      });
      expect(mockPrismaService.$queryRaw).toHaveBeenCalledWith(
        expect.objectContaining({
          sql: expect.stringContaining('FOR UPDATE'),
        }),
      );
    });

    it('rechecks the link after the shared student lock', async () => {
      const link = {
        id: 'link-1',
        student_id: 's-1',
        guardian_id: 'g-1',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.student_guardians.findFirst
        .mockResolvedValueOnce(link)
        .mockResolvedValueOnce(null);
      await expect(
        service.unlinkFromStudent('s-1', 'g-1', 'tenant-1', TENANT_WIDE),
      ).rejects.toThrow('Link between student and guardian not found');
      expect(
        mockPrismaService.student_guardians.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when link does not exist', async () => {
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue(null);

      await expect(
        service.unlinkFromStudent('s-1', 'g-bad', 'tenant-1', TENANT_WIDE),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw with descriptive message', async () => {
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue(null);

      await expect(
        service.unlinkFromStudent('s-1', 'g-bad', 'tenant-1', TENANT_WIDE),
      ).rejects.toThrow('Link between student and guardian not found');
    });
  });

  // =========================================================================
  // Additional coverage: findByPhone, findByStudentId, updateStudentGuardianLink
  // =========================================================================

  describe('findByPhone', () => {
    it('should return guardian by phone and tenant', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue({
        id: 'g-1',
        phone_primary: '+254711',
      });
      const result = await service.findByPhone(
        '+254711',
        'tenant-1',
        TENANT_WIDE,
      );
      expect(mockPrismaService.guardians.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { phone_primary: '+254711', tenant_id: 'tenant-1' },
        }),
      );
      expect(result.id).toBe('g-1');
    });

    it('should return null when no guardian matches', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue(null);
      const result = await service.findByPhone(
        '+000000',
        'tenant-1',
        TENANT_WIDE,
      );
      expect(result).toBeNull();
    });

    it('R76 #7: projects only safe fields — excludes national_id/occupation/employer/work_phone', async () => {
      mockPrismaService.guardians.findFirst.mockResolvedValue(null);
      await service.findByPhone('+254711', 'tenant-1', TENANT_WIDE);

      const callArg = mockPrismaService.guardians.findFirst.mock.calls[0][0];
      expect(callArg.select).toBeDefined();
      expect(callArg.select.national_id).toBeUndefined();
      expect(callArg.select.occupation).toBeUndefined();
      expect(callArg.select.employer).toBeUndefined();
      expect(callArg.select.work_phone).toBeUndefined();
      expect(callArg.select.phone_primary).toBe(true);
    });
  });

  describe('findByStudentId', () => {
    it('should return guardians for a student', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        organization_id: 'org-1',
      });
      mockPrismaService.guardians.findMany.mockResolvedValue([{ id: 'g-1' }]);
      const result = await service.findByStudentId(
        's-1',
        'tenant-1',
        'admin-1',
        ADMIN_ROWS,
      );
      expect(result).toHaveLength(1);
    });

    it('R76 #7: projects only safe fields — excludes national_id/occupation/employer/work_phone', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({
        organization_id: 'org-1',
      });
      mockPrismaService.guardians.findMany.mockResolvedValue([]);
      await service.findByStudentId('s-1', 'tenant-1', 'admin-1', ADMIN_ROWS);

      const callArg = mockPrismaService.guardians.findMany.mock.calls[0][0];
      expect(callArg.include).toBeUndefined();
      expect(callArg.select).toBeDefined();
      expect(callArg.select.national_id).toBeUndefined();
      expect(callArg.select.occupation).toBeUndefined();
      expect(callArg.select.employer).toBeUndefined();
      expect(callArg.select.work_phone).toBeUndefined();
      // The student-link filter is preserved inside the nested select.
      expect(callArg.select.student_guardians.where).toEqual({
        student_id: 's-1',
        tenant_id: 'tenant-1',
      });
    });
  });

  describe('updateStudentGuardianLink', () => {
    it('should update a guardian-student link', async () => {
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue({
          id: 'link-1',
          student_id: 's-1',
        });
      mockPrismaService.student_guardians.update = jest
        .fn()
        .mockResolvedValue({ id: 'link-1' });

      await service.updateStudentGuardianLink(
        'link-1',
        'tenant-1',
        {
          relationship: 'Father',
        } as any,
        TENANT_WIDE,
      );
      expect(mockPrismaService.student_guardians.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'link-1' } }),
      );
    });

    it('should throw NotFoundException when link not found', async () => {
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue(null);
      await expect(
        service.updateStudentGuardianLink(
          'bad-link',
          'tenant-1',
          {},
          TENANT_WIDE,
        ),
      ).rejects.toThrow('Guardian-student link not found');
    });

    it('should unset other primary contacts when setting is_primary_contact', async () => {
      mockPrismaService.student_guardians.findFirst = jest
        .fn()
        .mockResolvedValue({
          id: 'link-1',
          student_id: 's-1',
        });
      mockPrismaService.student_guardians.updateMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });
      mockPrismaService.student_guardians.update = jest
        .fn()
        .mockResolvedValue({ id: 'link-1' });

      await service.updateStudentGuardianLink(
        'link-1',
        'tenant-1',
        {
          is_primary_contact: true,
        } as any,
        TENANT_WIDE,
      );

      // R9-14: demote + update run inside one $transaction.
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(
        mockPrismaService.student_guardians.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student_id: 's-1',
            is_primary_contact: true,
          }),
        }),
      );
    });
  });

  describe('linkToStudent not found (line 157)', () => {
    it('should throw', async () => {
      jest.spyOn(service, 'findOne').mockResolvedValue(null);
      await expect(
        service.linkToStudent(
          {
            guardian_id: 'g1',
            student_id: 's1',
            tenant_id: 't1',
            relationship: 'parent',
          },
          TENANT_WIDE,
        ),
      ).rejects.toThrow();
    });
  });

  describe('findStudentsByGuardian', () => {
    it('queries non-deleted students linked to a guardian, tenant-scoped', async () => {
      const rows = [{ id: 'sg-1', students: { id: 's-1' } }];
      mockPrismaService.student_guardians.findMany.mockResolvedValue(rows);

      const result = await service.findStudentsByGuardian(
        'g-1',
        't-1',
        TENANT_WIDE,
      );

      expect(mockPrismaService.student_guardians.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            guardian_id: 'g-1',
            tenant_id: 't-1',
            students: { tenant_id: 't-1', deleted_at: null },
          },
        }),
      );
      // R103: this TEACHER-reachable roster omits date_of_birth/gender PII —
      // the full student row stays on the access-controlled detail path.
      const callArg =
        mockPrismaService.student_guardians.findMany.mock.calls[0][0];
      expect(callArg.include.students.select.date_of_birth).toBeUndefined();
      expect(callArg.include.students.select.gender).toBeUndefined();
      expect(callArg.include.students.select.first_name).toBe(true);
      expect(result).toBe(rows);
    });
  });

  describe('deleteLinkById', () => {
    it('deletes a link by id when found, tenant-scoped', async () => {
      mockPrismaService.student_guardians.findFirst.mockResolvedValue({
        id: 'link-1',
        tenant_id: 't-1',
      });
      mockPrismaService.student_guardians.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.deleteLinkById('link-1', 't-1', TENANT_WIDE);

      expect(
        mockPrismaService.student_guardians.deleteMany,
      ).toHaveBeenCalledWith({ where: { id: 'link-1', tenant_id: 't-1' } });
      expect(result).toEqual({ count: 1 });
    });

    it('throws NotFound when the link is absent or cross-tenant', async () => {
      mockPrismaService.student_guardians.findFirst.mockResolvedValue(null);
      await expect(
        service.deleteLinkById('link-1', 't-1', TENANT_WIDE),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
