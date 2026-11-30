import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SubjectOptionGroupsService', () => {
  let service: SubjectOptionGroupsService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    subject_option_groups: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubjectOptionGroupsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SubjectOptionGroupsService);
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });

  it('is defined', () => expect(service).toBeDefined());

  describe('list', () => {
    it('returns an empty page with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.list('u1')).toEqual({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
      expect(prisma.subject_option_groups.findMany).not.toHaveBeenCalled();
    });

    it('scopes by tenant', async () => {
      withTenant();
      prisma.subject_option_groups.findMany.mockResolvedValue([{ id: 'og1' }]);
      prisma.subject_option_groups.count.mockResolvedValue(1);
      await service.list('u1');
      expect(prisma.subject_option_groups.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: 101,
      });
    });

    it('academic-14 caps the option-group list at 100 rows and signals completeness', async () => {
      withTenant();
      const rows = Array.from({ length: 101 }, (_, i) => ({
        id: `og-${i}`,
        tenant_id: 'tenant-1',
        name: `Group ${String(i).padStart(3, '0')}`,
        created_at: new Date('2025-01-01'),
      }));
      prisma.subject_option_groups.findMany.mockImplementationOnce(
        async ({ take }: { take: number }) => rows.slice(0, take),
      );
      prisma.subject_option_groups.count.mockResolvedValueOnce(101);

      const page = await service.list('u1');

      expect(page.data).toHaveLength(100);
      expect(page.meta).toMatchObject({
        total: 101,
        limit: 100,
        hasMore: true,
      });
      expect(page.meta.nextCursor).toEqual(expect.any(String));
    });
  });

  describe('create', () => {
    it('throws when no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.create('u1', {
          name: 'Sciences',
          min_selections: 1,
          max_selections: 2,
          applicable_levels: ['grade_7'],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('stamps tenant_id + passes the fields through', async () => {
      withTenant();
      prisma.subject_option_groups.create.mockResolvedValue({ id: 'og2' });
      await service.create('u1', {
        name: 'Sciences',
        description: 'pick 2',
        min_selections: 1,
        max_selections: 2,
        applicable_levels: ['grade_7', 'grade_8'],
      });
      expect(prisma.subject_option_groups.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 'tenant-1',
          name: 'Sciences',
          description: 'pick 2',
          min_selections: 1,
          max_selections: 2,
          applicable_levels: ['grade_7', 'grade_8'],
        },
      });
    });

    it('rejects min_selections > max_selections (unsatisfiable basket)', async () => {
      withTenant();
      await expect(
        service.create('u1', {
          name: 'Sciences',
          min_selections: 5,
          max_selections: 2,
          applicable_levels: ['grade_7'],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.subject_option_groups.create).not.toHaveBeenCalled();
    });

    it('nulls description when omitted', async () => {
      withTenant();
      prisma.subject_option_groups.create.mockResolvedValue({ id: 'og3' });
      await service.create('u1', {
        name: 'Arts',
        min_selections: 0,
        max_selections: 1,
        applicable_levels: [],
      });
      expect(
        prisma.subject_option_groups.create.mock.calls[0][0].data.description,
      ).toBeNull();
    });
  });
});
