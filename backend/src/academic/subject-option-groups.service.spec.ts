import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SubjectOptionGroupsService', () => {
  let service: SubjectOptionGroupsService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    subject_option_groups: { findMany: jest.fn(), create: jest.fn() },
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
    it('returns [] with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.list('u1')).toEqual([]);
      expect(prisma.subject_option_groups.findMany).not.toHaveBeenCalled();
    });

    it('scopes by tenant', async () => {
      withTenant();
      prisma.subject_option_groups.findMany.mockResolvedValue([{ id: 'og1' }]);
      await service.list('u1');
      expect(prisma.subject_option_groups.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: 0,
        take: 100,
      });
    });

    it('pages with page/limit and never takes more than 100 rows', async () => {
      withTenant();
      prisma.subject_option_groups.findMany.mockResolvedValue([]);
      await service.list('u1', { page: 3, limit: 100 });
      expect(prisma.subject_option_groups.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 200, take: 100 }),
      );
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
