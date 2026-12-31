import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { FeeStructuresService } from './fee-structures.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const ACADEMIC_YEAR_ID = '22222222-2222-4222-8222-222222222222';
const GRADE_LEVEL_ID = '33333333-3333-4333-8333-333333333333';
const FOREIGN_ID = '44444444-4444-4444-8444-444444444444';
const ORGANIZATION_ID = '55555555-5555-4555-8555-555555555555';

const feeDto = (overrides: Record<string, unknown> = {}) => ({
  name: 'Term 1',
  category: 'tuition',
  amount: '5000.00',
  billing_frequency: 'termly',
  academic_year_id: ACADEMIC_YEAR_ID,
  ...overrides,
});

describe('FeeStructuresService', () => {
  let service: FeeStructuresService;

  const mockPrismaService = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
    fee_structures: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    // FR-019.f: a change of kind looks for a recorded replacement.
    finance_fee_items: { findFirst: jest.fn().mockResolvedValue(null) },
    fee_items: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
    },
    grade_levels: {
      findFirst: jest.fn(),
    },
    organizations: {
      findFirst: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    // FR-014: an update first proves the fee is on no issued invoice line
    // and in no published fee-policy version.
    invoice_items: { findFirst: jest.fn().mockResolvedValue(null) },
    fee_policy_versions: { findFirst: jest.fn().mockResolvedValue(null) },
  };

  beforeEach(async () => {
    mockPrismaService.fee_structures.findFirst.mockResolvedValue(null);
    mockPrismaService.academic_years.findFirst.mockResolvedValue({
      id: ACADEMIC_YEAR_ID,
    });
    mockPrismaService.grade_levels.findFirst.mockResolvedValue({
      id: GRADE_LEVEL_ID,
    });
    mockPrismaService.organizations.findFirst.mockResolvedValue({
      id: ORGANIZATION_ID,
    });
    mockPrismaService.$transaction.mockImplementation(
      async (work: (tx: typeof mockPrismaService) => unknown) =>
        work(mockPrismaService),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FeeStructuresService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<FeeStructuresService>(FeeStructuresService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('uses the immutable guard tenant snapshot without re-reading the profile', async () => {
      mockPrismaService.profiles = { findUnique: jest.fn() };
      mockPrismaService.fee_structures.create.mockResolvedValue({ id: 'fs-1' });
      await service.create('user-1', feeDto() as any, undefined, TENANT_A);
      expect(mockPrismaService.profiles.findUnique).not.toHaveBeenCalled();
      expect(mockPrismaService.fee_structures.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: TENANT_A }),
        }),
      );
    });

    it('should create fee structure with tenant_id from user profile', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.create.mockResolvedValue({
        id: 'fs-1',
        name: 'Term 1',
      });

      const result = await service.create('user-1', feeDto() as any);

      expect(result.id).toBe('fs-1');
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.fee_structures.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('should throw ForbiddenException when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      await expect(service.create('user-1', feeDto() as any)).rejects.toThrow(
        'User does not have a tenant assigned',
      );
    });

    it('should reject a foreign-tenant academic_year_id before writing (R41-03)', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      // FK lookup scoped to the caller tenant finds nothing -> 404.
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.create(
          'user-1',
          feeDto({ academic_year_id: FOREIGN_ID }) as any,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrismaService.academic_years.findFirst).toHaveBeenCalledWith({
        where: { id: FOREIGN_ID, tenant_id: TENANT_A },
        select: { id: true },
      });
      expect(mockPrismaService.fee_structures.create).not.toHaveBeenCalled();
    });

    it('should reject a foreign-tenant grade_level_id before writing (R41-03)', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: ACADEMIC_YEAR_ID,
      });
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);

      await expect(
        service.create('user-1', feeDto({ grade_level_id: FOREIGN_ID }) as any),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrismaService.grade_levels.findFirst).toHaveBeenCalledWith({
        where: {
          id: FOREIGN_ID,
          tenant_id: TENANT_A,
          organization_id: null,
        },
        select: { id: true },
      });
      expect(mockPrismaService.fee_structures.create).not.toHaveBeenCalled();
    });

    it('should create when both FKs are in-tenant (R41-03)', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: ACADEMIC_YEAR_ID,
      });
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: GRADE_LEVEL_ID,
      });
      mockPrismaService.fee_structures.create.mockResolvedValue({ id: 'fs-1' });

      const result = await service.create(
        'user-1',
        feeDto({ grade_level_id: GRADE_LEVEL_ID }) as any,
      );

      expect(result.id).toBe('fs-1');
      expect(mockPrismaService.fee_structures.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: TENANT_A,
            billing_frequency: 'termly',
          }),
        }),
      );
    });

    it('returns the prior row on a duplicate natural key without inserting (R85 idempotency)', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: ACADEMIC_YEAR_ID,
      });
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: GRADE_LEVEL_ID,
      });
      mockPrismaService.fee_structures.findFirst.mockResolvedValue({
        id: 'existing-fs',
        amount: '5000.00',
        billing_frequency: 'termly',
        is_mandatory: true,
        is_active: true,
        deleted_at: null,
      });

      const result = await service.create(
        'user-1',
        feeDto({ grade_level_id: GRADE_LEVEL_ID }) as any,
      );

      expect(result).toEqual({
        id: 'existing-fs',
        amount: '5000.00',
        billing_frequency: 'termly',
        is_mandatory: true,
        is_active: true,
        deleted_at: null,
      });
      expect(mockPrismaService.fee_structures.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT_A,
          organization_id: null,
          academic_year_id: ACADEMIC_YEAR_ID,
          grade_level_id: GRADE_LEVEL_ID,
          name: { equals: 'Term 1', mode: 'insensitive' },
          category: { equals: 'tuition', mode: 'insensitive' },
        },
      });
      expect(mockPrismaService.fee_structures.create).not.toHaveBeenCalled();
      expect(mockPrismaService.fee_structures.update).not.toHaveBeenCalled();
    });

    it('rejects a natural-key replay whose price-defining payload changed (INV-CONC-008)', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.fee_structures.findFirst.mockResolvedValue({
        id: 'existing-fs',
        amount: '4000.00',
        billing_frequency: 'termly',
        is_mandatory: true,
        is_active: true,
        deleted_at: null,
      });

      await expect(
        service.create('user-1', feeDto({ amount: '5000.00' }) as any),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrismaService.fee_structures.create).not.toHaveBeenCalled();
      expect(mockPrismaService.fee_structures.update).not.toHaveBeenCalled();
    });

    it('infers and persists the one school covered by a scoped ADMIN role', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.fee_structures.create.mockResolvedValue({
        id: 'fs-org',
      });

      await service.create('user-1', feeDto() as any, {
        tenantWide: false,
        organizationIds: [ORGANIZATION_ID],
      });

      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: ORGANIZATION_ID, tenant_id: TENANT_A },
        select: { id: true },
      });
      expect(mockPrismaService.fee_structures.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ organization_id: ORGANIZATION_ID }),
        }),
      );
    });

    it('refuses a tenant-wide fee from a school-scoped ADMIN role', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      await expect(
        service.create('user-1', feeDto({ organization_id: null }) as any, {
          tenantWide: false,
          organizationIds: [ORGANIZATION_ID],
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.fee_structures.create).not.toHaveBeenCalled();
    });

    it('reactivates a soft-removed ghost row instead of returning it inactive (R85 re-create)', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: ACADEMIC_YEAR_ID,
      });
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: GRADE_LEVEL_ID,
      });
      // Dedup key matches a row that remove() deactivated (findAll hides it).
      mockPrismaService.fee_structures.findFirst.mockResolvedValue({
        id: 'ghost-fs',
        is_active: false,
        deleted_at: null,
      });
      mockPrismaService.fee_structures.update.mockResolvedValue({
        id: 'ghost-fs',
        is_active: true,
        deleted_at: null,
      });

      const result = await service.create(
        'user-1',
        feeDto({ grade_level_id: GRADE_LEVEL_ID }) as any,
      );

      // Re-create must yield an ACTIVE, live row so it reappears in findAll().
      expect(result.is_active).toBe(true);
      expect(mockPrismaService.fee_structures.create).not.toHaveBeenCalled();
      expect(mockPrismaService.fee_structures.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ghost-fs', tenant_id: TENANT_A },
          data: expect.objectContaining({
            is_active: true,
            deleted_at: null,
            amount: '5000.00',
          }),
        }),
      );
    });

    it('reactivates a soft-DELETED ghost row (deleted_at set) on re-create', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: ACADEMIC_YEAR_ID,
      });
      mockPrismaService.fee_structures.findFirst.mockResolvedValue({
        id: 'deleted-fs',
        is_active: true,
        deleted_at: new Date(),
      });
      mockPrismaService.fee_structures.update.mockResolvedValue({
        id: 'deleted-fs',
        is_active: true,
        deleted_at: null,
      });

      await service.create(
        'user-1',
        feeDto({ name: 'Reg', category: 'admin' }) as any,
      );

      expect(mockPrismaService.fee_structures.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ deleted_at: null }),
        }),
      );
      expect(mockPrismaService.fee_structures.create).not.toHaveBeenCalled();
    });

    it('dedup-keys grade_level_id as null when absent (R85 idempotency)', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: ACADEMIC_YEAR_ID,
      });
      mockPrismaService.fee_structures.findFirst.mockResolvedValue(null);
      mockPrismaService.fee_structures.create.mockResolvedValue({ id: 'fs-2' });

      await service.create(
        'user-1',
        feeDto({ name: 'Reg', category: 'admin' }) as any,
      );

      expect(mockPrismaService.fee_structures.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ grade_level_id: null }),
        }),
      );
      expect(mockPrismaService.fee_structures.create).toHaveBeenCalled();
    });

    it('persists is_active=false when the create dialog unchecks Active', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: ACADEMIC_YEAR_ID,
      });
      mockPrismaService.fee_structures.findFirst.mockResolvedValue(null);
      mockPrismaService.fee_structures.create.mockResolvedValue({ id: 'fs-3' });

      await service.create(
        'user-1',
        feeDto({ name: 'Inactive Fee', is_active: false }) as any,
      );

      expect(mockPrismaService.fee_structures.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ is_active: false }),
        }),
      );
    });

    it('defaults is_active to true when omitted', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: ACADEMIC_YEAR_ID,
      });
      mockPrismaService.fee_structures.findFirst.mockResolvedValue(null);
      mockPrismaService.fee_structures.create.mockResolvedValue({ id: 'fs-4' });

      await service.create(
        'user-1',
        feeDto({ name: 'Default Active Fee' }) as any,
      );

      expect(mockPrismaService.fee_structures.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ is_active: true }),
        }),
      );
    });
  });

  describe('findAll', () => {
    it('should return fee structures for tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.findMany.mockResolvedValue([
        { id: 'fs-1' },
      ]);

      const result = await service.findAll('user-1');

      expect(result.data).toHaveLength(1);
    });

    it('should return empty array when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      const result = await service.findAll('user-1');

      expect(result).toEqual({
        data: [],
        meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
      });
    });

    it('should filter by academicYearId', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.findMany.mockResolvedValue([]);

      await service.findAll('user-1', 'ay-1');

      expect(mockPrismaService.fee_structures.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academic_year_id: 'ay-1' }),
        }),
      );
    });

    it('should filter by gradeLevelId with OR condition', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.findMany.mockResolvedValue([]);

      await service.findAll('user-1', undefined, 'gl-1');

      expect(mockPrismaService.fee_structures.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ grade_level_id: 'gl-1' }, { grade_level_id: null }],
          }),
        }),
      );
    });

    it('returns an advancing page instead of truncating the active catalog at 100', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      const rows = Array.from({ length: 101 }, (_, index) => ({
        id: `fee-${String(index).padStart(3, '0')}`,
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      }));
      mockPrismaService.fee_structures.findMany.mockResolvedValueOnce(rows);
      mockPrismaService.fee_structures.count.mockResolvedValueOnce(101);

      const page = await service.findAll('user-1', undefined, undefined, {
        limit: 100,
      });

      expect(page.data).toHaveLength(100);
      expect(page.meta).toMatchObject({
        total: 101,
        hasMore: true,
        limit: 100,
      });
      expect(page.meta.nextCursor).toEqual(expect.any(String));
      expect(mockPrismaService.fee_structures.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 101,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
      );
    });

    it('shows a school-scoped reader only its school fees plus global fees', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.fee_structures.findMany.mockResolvedValue([]);

      await service.findAll(
        'user-1',
        undefined,
        undefined,
        {},
        { tenantWide: false, organizationIds: [ORGANIZATION_ID] },
      );

      expect(mockPrismaService.fee_structures.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: [
              {
                OR: [
                  { organization_id: { in: [ORGANIZATION_ID] } },
                  { organization_id: null },
                ],
              },
            ],
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return fee structure when found', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.findFirst.mockResolvedValue({
        id: 'fs-1',
      });

      const result = await service.findOne('user-1', 'fs-1');

      expect(result).toEqual({ id: 'fs-1' });
      // R105: detail read now filters deleted_at:null (findFirst), matching siblings.
      expect(mockPrismaService.fee_structures.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'fs-1', tenant_id: 'tenant-1', deleted_at: null },
        }),
      );
    });

    it('should refuse detail when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      await expect(service.findOne('user-1', 'fs-1')).rejects.toMatchObject({
        status: 404,
        message: 'Fee structure not found',
      });
    });
  });

  describe('update', () => {
    beforeEach(() => {
      mockPrismaService.fee_structures.findFirst.mockImplementation(
        async (args: any) =>
          args?.where?.id === 'fs-1' && args?.where?.name === undefined
            ? {
                id: 'fs-1',
                tenant_id: TENANT_A,
                organization_id: null,
                academic_year_id: ACADEMIC_YEAR_ID,
                grade_level_id: GRADE_LEVEL_ID,
                name: 'Term 1',
                category: 'tuition',
                amount: '5000.00',
                billing_frequency: 'termly',
                is_mandatory: true,
                is_active: true,
                deleted_at: null,
              }
            : null,
      );
    });

    it('should update fee structure', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.update.mockResolvedValue({
        id: 'fs-1',
        amount: 6000,
      });

      const result = await service.update('user-1', 'fs-1', {
        amount: 6000,
      } as any);

      expect(result.amount).toBe(6000);
    });

    it.each([
      ['an issued invoice line', 'invoice_items'],
      ['a published fee-policy version', 'fee_policy_versions'],
    ] as const)(
      'FR-014: refuses to change a fee referenced by %s',
      async (_label, model) => {
        mockPrismaService.profiles = {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
        };
        mockPrismaService[model].findFirst.mockResolvedValueOnce({
          id: 'ref-1',
        });
        mockPrismaService.fee_structures.update.mockClear();

        await expect(
          service.update('user-1', 'fs-1', { amount: 6000 } as any),
        ).rejects.toMatchObject({
          code: 'FINANCE.FEE_ITEM.IN_USE',
          status: 409,
        });
        expect(mockPrismaService.fee_structures.update).not.toHaveBeenCalled();
      },
    );

    it('should throw ForbiddenException when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      await expect(service.update('user-1', 'fs-1', {} as any)).rejects.toThrow(
        'User does not have a tenant assigned',
      );
    });

    it('should reject a foreign-tenant academic_year_id on update before writing (R41-03)', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.update('user-1', 'fs-1', {
          academic_year_id: FOREIGN_ID,
        } as any),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrismaService.fee_structures.update).not.toHaveBeenCalled();
    });

    it('should reject a foreign-tenant grade_level_id on update before writing (R41-03)', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);

      await expect(
        service.update('user-1', 'fs-1', {
          grade_level_id: FOREIGN_ID,
        } as any),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrismaService.fee_structures.update).not.toHaveBeenCalled();
    });

    it('writes every supplied billing column through the allowlist, tenant-scoped', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: ACADEMIC_YEAR_ID,
      });
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: GRADE_LEVEL_ID,
      });
      mockPrismaService.fee_structures.update.mockResolvedValue({ id: 'fs-1' });

      await service.update('user-1', 'fs-1', {
        name: 'Term 2 Tuition',
        category: 'tuition',
        amount: 7500,
        billing_frequency: 'termly',
        is_mandatory: false,
        is_active: false,
        academic_year_id: ACADEMIC_YEAR_ID,
        grade_level_id: GRADE_LEVEL_ID,
      } as any);

      // Prisma runs as service_role (RLS bypassed), so tenant_id in the where
      // clause is the only thing stopping a cross-tenant fee edit.
      expect(mockPrismaService.fee_structures.update).toHaveBeenCalledWith({
        where: { id: 'fs-1', tenant_id: TENANT_A },
        data: {
          name: 'Term 2 Tuition',
          category: 'tuition',
          amount: 7500,
          billing_frequency: 'termly',
          is_mandatory: false,
          is_active: false,
          academic_year_id: ACADEMIC_YEAR_ID,
          grade_level_id: GRADE_LEVEL_ID,
        },
      });
    });

    it('leaves omitted columns untouched on a partial PATCH', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.fee_structures.update.mockResolvedValue({
        id: 'fs-1',
        is_active: false,
      });

      await service.update('user-1', 'fs-1', { is_active: false } as any);

      // A one-field PATCH must not blank the fee's name/amount/frequency.
      const call = mockPrismaService.fee_structures.update.mock.calls[0][0];
      expect(Object.keys(call.data)).toEqual(['is_active']);
      expect(call.data).toEqual({ is_active: false });
      // Nothing to validate, so no FK lookups are issued.
      expect(mockPrismaService.academic_years.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.grade_levels.findFirst).not.toHaveBeenCalled();
    });

    it('clears the grade-level scope when grade_level_id is explicitly null', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.fee_structures.update.mockResolvedValue({ id: 'fs-1' });

      await service.update('user-1', 'fs-1', { grade_level_id: null } as any);

      // Explicit null widens the fee to all grades; it must reach Prisma as
      // null (not be dropped like `undefined`) and skip the FK lookup.
      expect(mockPrismaService.fee_structures.update).toHaveBeenCalledWith({
        where: { id: 'fs-1', tenant_id: TENANT_A },
        data: { grade_level_id: null },
      });
      expect(mockPrismaService.grade_levels.findFirst).not.toHaveBeenCalled();
    });

    it('refuses a school-scoped PATCH of a tenant-wide fee', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      await expect(
        service.update(
          'user-1',
          'fs-1',
          { amount: '6000.00' },
          { tenantWide: false, organizationIds: [ORGANIZATION_ID] },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.fee_structures.update).not.toHaveBeenCalled();
    });

    it('rejects a PATCH collision before changing a billable fee', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      };
      mockPrismaService.fee_structures.findFirst.mockImplementation(
        async (args: any) => {
          if (args?.where?.id === 'fs-1')
            return {
              id: 'fs-1',
              organization_id: null,
              academic_year_id: ACADEMIC_YEAR_ID,
              grade_level_id: null,
              name: 'Old fee',
              category: 'tuition',
              is_active: true,
            };
          return { id: 'fs-existing' };
        },
      );

      await expect(
        service.update('user-1', 'fs-1', { name: 'Existing fee' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrismaService.fee_structures.update).not.toHaveBeenCalled();
      expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(1);
    });
  });

  describe('remove', () => {
    it('should soft-delete by setting is_active to false', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.update.mockResolvedValue({
        id: 'fs-1',
        is_active: false,
      });

      const result = await service.remove('user-1', 'fs-1');

      expect(result.is_active).toBe(false);
      expect(mockPrismaService.fee_structures.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { is_active: false },
        }),
      );
    });

    it('should throw ForbiddenException when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      await expect(service.remove('user-1', 'fs-1')).rejects.toThrow(
        'User does not have a tenant assigned',
      );
    });
  });
});
