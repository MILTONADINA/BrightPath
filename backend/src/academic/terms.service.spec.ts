import { Test, TestingModule } from '@nestjs/testing';
import { TermsService } from './terms.service';
import { PrismaService } from '../prisma/prisma.service';
import { expectNoPrismaCall } from './prisma-untouched.spec-helper';

describe('TermsService', () => {
  let service: TermsService;

  const mockPrismaService: any = {
    terms: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    grades: { count: jest.fn() },
    student_enrollments: { count: jest.fn() },
    invoices: { count: jest.fn() },
    academic_years: {
      findFirst: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked-parent' }]),
    // Mirror Prisma's interactive $transaction: run the callback with a tx
    // client backed by the same mocks so updateMany/create/update are observed.
    $transaction: jest.fn((cb: any) => cb(mockPrismaService)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TermsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TermsService>(TermsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should throw if academic year not found', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 1',
        } as any),
      ).rejects.toThrow('Academic year not found');
    });

    it('SECURITY: academic_year lookup is scoped to the (JWT) tenant_id — a foreign academic_year_id 404s, no cross-tenant write', async () => {
      // Caller tenant is 'tenant-1'; the academic_year belongs to 'tenant-B'.
      // findFirst is scoped by { id, tenant_id } so it resolves null → 404.
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          academic_year_id: 'foreign-ay',
          tenant_id: 'tenant-1',
          name: 'Term 1',
        } as any),
      ).rejects.toThrow('Academic year not found');

      expect(mockPrismaService.academic_years.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-ay', tenant_id: 'tenant-1' },
      });
      // No term row is written when the year lookup fails.
      expect(mockPrismaService.terms.create).not.toHaveBeenCalled();
    });

    it('SECURITY: create persists the term under the supplied (JWT-stamped) tenant_id', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValue(null);
      mockPrismaService.terms.create.mockResolvedValue({ id: 't-1' });

      await service.create({
        academic_year_id: 'ay-1',
        tenant_id: 'tenant-1',
        name: 'Term 1',
        start_date: '2025-01-15',
        end_date: '2025-04-15',
      } as any);

      expect(mockPrismaService.terms.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ tenant_id: 'tenant-1' }),
      });
    });

    it('should throw if start date is after end date', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 1',
          start_date: '2025-06-01',
          end_date: '2025-03-01',
        } as any),
      ).rejects.toThrow('Term start date must be before end date');
    });

    it('should throw when term dates fall outside academic year', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-03-01'),
        end_date: new Date('2025-12-31'),
      });

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 1',
          start_date: '2025-01-01',
          end_date: '2025-04-01',
        } as any),
      ).rejects.toThrow('Term dates must be within academic year');
    });

    it('should throw ConflictException when term overlaps with existing term', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValue({ name: 'Term 1' });

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 2',
          start_date: '2025-03-01',
          end_date: '2025-06-01',
        } as any),
      ).rejects.toThrow('Term overlaps with existing term');
    });

    it('should create term successfully when no overlap', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValue(null);
      mockPrismaService.terms.create.mockResolvedValue({
        id: 't-1',
        name: 'Term 1',
      });

      const result = await service.create({
        academic_year_id: 'ay-1',
        tenant_id: 'tenant-1',
        term_name: 'Term 1',
        start_date: '2025-01-15',
        end_date: '2025-04-15',
      } as any);

      expect(result.id).toBe('t-1');
    });

    it('R17-04: creating a current term unsets the tenant’s other current terms (atomic, one current)', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValue(null);
      mockPrismaService.terms.create.mockResolvedValue({ id: 't-2' });

      await service.create({
        academic_year_id: 'ay-1',
        tenant_id: 'tenant-1',
        name: 'Term 2',
        is_current: true,
        start_date: '2025-05-01',
        end_date: '2025-08-01',
      } as any);

      // Runs inside a transaction and clears the tenant's prior current term(s).
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.terms.updateMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', is_current: true },
        data: { is_current: false },
      });
      expect(mockPrismaService.terms.create).toHaveBeenCalled();
    });

    it('serializes a non-current term create but does not unset other terms', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.findFirst.mockResolvedValue(null);
      mockPrismaService.terms.create.mockResolvedValue({ id: 't-3' });

      await service.create({
        academic_year_id: 'ay-1',
        tenant_id: 'tenant-1',
        name: 'Term 3',
        start_date: '2025-05-01',
        end_date: '2025-08-01',
      } as any);

      expect(mockPrismaService.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: 'Serializable' },
      );
      expect(mockPrismaService.terms.updateMany).not.toHaveBeenCalled();
    });

    it('should create term when no dates provided (skips date validation)', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date(),
        end_date: new Date(),
      });
      mockPrismaService.terms.create.mockResolvedValue({ id: 't-1' });

      const result = await service.create({
        academic_year_id: 'ay-1',
        tenant_id: 'tenant-1',
        term_name: 'Term 1',
      } as any);

      expect(result.id).toBe('t-1');
    });
  });

  describe('findAll', () => {
    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAll('user-1')).rejects.toThrow(
        'User not found or not associated with a tenant',
      );
    });

    it('should return terms for tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.terms.findMany.mockResolvedValue([{ id: 't-1' }]);

      const result = await service.findAll('user-1');

      expect(result.data).toHaveLength(1);
    });

    it('INV-TRUTH-004: 101 terms give a newest-first page of 100 with hasMore', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const rows = Array.from({ length: 101 }, (_, i) => ({
        id: `t-${i}`,
        start_date: new Date(2000 + i, 0, 1),
      }));
      mockPrismaService.terms.findMany.mockImplementationOnce(
        async (args: { take: number }) => rows.slice(0, args.take),
      );
      mockPrismaService.terms.count.mockResolvedValueOnce(101);

      const result = await service.findAll('user-1');

      expect(result.data).toHaveLength(100);
      expect(result.meta).toMatchObject({
        total: 101,
        limit: 100,
        hasMore: true,
      });
      expect(mockPrismaService.terms.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
          take: 101,
        }),
      );
    });

    it('should filter by academicYearId when provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.terms.findMany.mockResolvedValue([]);

      await service.findAll('user-1', 'ay-1');

      expect(mockPrismaService.terms.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academic_year_id: 'ay-1' }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return term when found', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 't-1' });

      const result = await service.findOne('t-1', 'tenant-1');

      expect(result.id).toBe('t-1');
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue(null);

      await expect(service.findOne('bad', 'tenant-1')).rejects.toThrow(
        'Term not found',
      );
    });
  });

  describe('update', () => {
    it('should throw BadRequestException when new start >= end', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 't-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-04-01'),
        academic_year_id: 'ay-1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });

      await expect(
        service.update('t-1', 'tenant-1', {
          start_date: '2025-05-01',
          end_date: '2025-04-01',
        }),
      ).rejects.toThrow('Term start date must be before end date');
    });

    it('should throw NotFoundException when parent academic year is missing', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 't-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-04-01'),
        academic_year_id: 'ay-1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.update('t-1', 'tenant-1', { start_date: '2025-02-01' }),
      ).rejects.toThrow('Academic year not found');
    });

    it('R-update-invariant: PATCH cannot push term dates outside academic year (4xx, no write)', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 't-1',
        start_date: new Date('2025-02-01'),
        end_date: new Date('2025-04-01'),
        academic_year_id: 'ay-1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-06-30'),
      });

      await expect(
        service.update('t-1', 'tenant-1', {
          // end pushed past the academic-year end_date
          end_date: '2025-09-01',
        }),
      ).rejects.toThrow('Term dates must be within academic year');
      expect(mockPrismaService.terms.update).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when update causes overlap', async () => {
      mockPrismaService.terms.findFirst
        .mockResolvedValueOnce({
          id: 't-1',
          start_date: new Date('2025-01-01'),
          end_date: new Date('2025-04-01'),
          academic_year_id: 'ay-1',
        })
        .mockResolvedValueOnce({
          id: 't-1',
          start_date: new Date('2025-01-01'),
          end_date: new Date('2025-04-01'),
          academic_year_id: 'ay-1',
        })
        .mockResolvedValueOnce({ name: 'Overlapping Term' });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });

      await expect(
        service.update('t-1', 'tenant-1', {
          start_date: '2025-03-01',
          end_date: '2025-06-01',
        }),
      ).rejects.toThrow('Term overlaps with existing term');
    });

    it('should update term when no overlap', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 't-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-04-01'),
        academic_year_id: 'ay-1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.update.mockResolvedValue({
        id: 't-1',
        name: 'Updated',
      });

      const result = await service.update('t-1', 'tenant-1', {
        name: 'Updated',
      });

      expect(result.name).toBe('Updated');
    });

    it('R17-04: setting a 2nd term current unsets the 1st (excludes self, one current)', async () => {
      mockPrismaService.terms.findFirst
        .mockResolvedValueOnce({
          id: 't-2',
          start_date: new Date('2025-05-01'),
          end_date: new Date('2025-08-01'),
          academic_year_id: 'ay-1',
        })
        .mockResolvedValueOnce({
          id: 't-2',
          start_date: new Date('2025-05-01'),
          end_date: new Date('2025-08-01'),
          academic_year_id: 'ay-1',
        })
        .mockResolvedValueOnce(null); // no overlap
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.update.mockResolvedValue({
        id: 't-2',
        is_current: true,
      });

      await service.update('t-2', 'tenant-1', { is_current: true });

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      // The previously-current term (t-1) is unset; the target (t-2) is excluded.
      expect(mockPrismaService.terms.updateMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', is_current: true, id: { not: 't-2' } },
        data: { is_current: false },
      });
      expect(mockPrismaService.terms.update).toHaveBeenCalledWith({
        where: { id: 't-2', tenant_id: 'tenant-1' },
        data: { is_current: true },
      });
    });

    it('R17-04: a non-current update does NOT unset others (no transaction)', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({
        id: 't-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-04-01'),
        academic_year_id: 'ay-1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      mockPrismaService.terms.update.mockResolvedValue({ id: 't-1' });

      await service.update('t-1', 'tenant-1', { name: 'Renamed' });

      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(mockPrismaService.terms.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    // The delete guard counts the LIVE `ON DELETE CASCADE` children of
    // `terms(id)` over raw SQL, not through Prisma delegates — two of the seven
    // (student_report_cards, term_grade_summaries) have no Prisma model at all,
    // so no delegate could ever have seen them. `academic-delete-guard-term.spec.ts`
    // owns that behaviour in depth; these tests pin the service wiring.
    const TERM_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
    const TENANT_ID = '9c858901-8a57-4791-81fe-4c455b099bc9';

    /** Answer the cascade count with `perTable` rows for the tables it asks about. */
    const mockCascadeCounts = (rowsByTable: Record<string, number> = {}) => {
      mockPrismaService.$queryRaw.mockImplementation(
        async (query: { strings: string[] }) => {
          const sql = query.strings.join('?');
          if (sql.includes('FOR UPDATE')) return [{ id: TERM_ID }];
          return [
            ...sql.matchAll(/FROM\s+public\.(\w+)\s+WHERE\s+(\w+)\s*=/g),
          ].map(([, table, fkColumn]) => ({
            child_table: table,
            fk_column: fkColumn,
            total: BigInt(rowsByTable[table] ?? 0),
            in_tenant: BigInt(rowsByTable[table] ?? 0),
          }));
        },
      );
    };

    // jest.clearAllMocks() clears calls but NOT implementations, so hand the
    // shared $queryRaw mock back exactly as the other describes expect it.
    afterEach(() => {
      mockPrismaService.$queryRaw.mockReset();
      mockPrismaService.$queryRaw.mockResolvedValue([{ id: 'locked-parent' }]);
    });

    it('should delete term after verifying it exists and has no dependents', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: TERM_ID });
      mockCascadeCounts();
      mockPrismaService.terms.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.remove(TERM_ID, TENANT_ID);

      expect(result.count).toBe(1);
    });

    it('R9-10: should block delete when dependent grades exist (no cascade-wipe)', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: TERM_ID });
      mockCascadeCounts({ grades: 7 });

      await expect(service.remove(TERM_ID, TENANT_ID)).rejects.toThrow(
        'Cannot delete term',
      );
      expect(mockPrismaService.terms.deleteMany).not.toHaveBeenCalled();
    });

    it('blocks delete when the graded record (report cards / summaries) exists', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: TERM_ID });
      mockCascadeCounts({ student_report_cards: 3, term_grade_summaries: 2 });

      await expect(service.remove(TERM_ID, TENANT_ID)).rejects.toThrow(
        'Cannot delete term',
      );
      expect(mockPrismaService.terms.deleteMany).not.toHaveBeenCalled();
    });

    it('R9-10: should block delete when dependent invoices exist', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: TERM_ID });
      mockCascadeCounts({ invoices: 2 });

      await expect(service.remove(TERM_ID, TENANT_ID)).rejects.toThrow(
        'Cannot delete term',
      );
      expect(mockPrismaService.terms.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when term not found', async () => {
      mockPrismaService.terms.findFirst.mockResolvedValue(null);

      await expect(service.remove('bad', 'tenant-1')).rejects.toThrow(
        'Term not found',
      );
    });
  });

  const noTenant = {
    name: 'ForbiddenException',
    message: 'Tenant context required',
  };

  it('update with no arguments rejects the missing patch before any lookup or write', async () => {
    jest.clearAllMocks();
    await expect(
      Reflect.apply(service.update, service, []),
    ).rejects.toMatchObject(noTenant);
    expect(mockPrismaService.terms.findFirst).not.toHaveBeenCalled();
    expect(mockPrismaService.terms.update).not.toHaveBeenCalled();
    expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    expectNoPrismaCall(mockPrismaService);
  });

  // INV-TENANCY-001: Prisma drops `tenant_id: undefined` from a filter, so a
  // call without a tenant would read and rewrite another tenant's term.
  it.each<[string, object]>([
    ['a plain patch', { name: 'Renamed' }],
    ['a dated patch', { start_date: '2026-01-05' }],
    ['a make-current patch', { is_current: true }],
  ])('update with no tenant id refuses %s before any query', async (_n, p) => {
    jest.clearAllMocks();
    mockPrismaService.terms.findFirst.mockResolvedValue({ id: 'foreign' });

    await expect(
      Reflect.apply(service.update, service, ['term-1', undefined, p]),
    ).rejects.toMatchObject(noTenant);
    expectNoPrismaCall(mockPrismaService);
  });

  it.each(['findOne', 'remove'] as const)(
    '%s with no tenant id refuses before any query',
    async (method) => {
      jest.clearAllMocks();
      mockPrismaService.terms.findFirst.mockResolvedValue({ id: 'foreign' });

      await expect(
        Reflect.apply(service[method], service, ['term-1']),
      ).rejects.toMatchObject(noTenant);
      expectNoPrismaCall(mockPrismaService);
    },
  );
});
