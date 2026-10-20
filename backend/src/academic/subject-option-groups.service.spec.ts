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
      count: jest.fn().mockResolvedValue(0),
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
    it('returns [] with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.list('u1')).toEqual({
        data: [],
        meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
      });
      expect(prisma.subject_option_groups.findMany).not.toHaveBeenCalled();
    });

    it('scopes by tenant', async () => {
      withTenant();
      prisma.subject_option_groups.findMany.mockResolvedValue([{ id: 'og1' }]);
      await service.list('u1');
      expect(prisma.subject_option_groups.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: { id: 'asc' },
        take: 26,
      });
      expect(prisma.subject_option_groups.count).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
      });
    });

    it('returns a keyset { data, meta } page bounded by limit and after', async () => {
      withTenant();
      prisma.subject_option_groups.count.mockResolvedValue(3);
      prisma.subject_option_groups.findMany.mockResolvedValue([
        { id: 'og2' },
        { id: 'og3' },
        { id: 'og4' },
      ]);
      const page = await service.list('u1', { limit: 2, after: 'og1' });
      expect(prisma.subject_option_groups.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', id: { gt: 'og1' } },
        orderBy: { id: 'asc' },
        take: 3,
      });
      expect(page).toEqual({
        data: [{ id: 'og2' }, { id: 'og3' }],
        meta: { total: 3, limit: 2, hasMore: true, nextCursor: 'og3' },
      });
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
