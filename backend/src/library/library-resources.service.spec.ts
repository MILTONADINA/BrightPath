import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LibraryResourcesService } from './library-resources.service';
import { PrismaService } from '../prisma/prisma.service';
import { ResourceAccessLevel } from './dto/library-resources.dto';

describe('LibraryResourcesService', () => {
  let service: LibraryResourcesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      shared_resources: { findFirst: jest.fn(), update: jest.fn() },
      resource_permissions: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      resource_usage_logs: { create: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryResourcesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(LibraryResourcesService);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  afterEach(() => jest.clearAllMocks());

  describe('publish', () => {
    it('flips is_published and stamps published_at', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({ id: 'res1' });
      prisma.shared_resources.update.mockResolvedValue({ id: 'res1' });

      await service.publish('res1', 'u1');

      expect(prisma.shared_resources.findFirst).toHaveBeenCalledWith({
        where: { id: 'res1', tenant_id: 't1', deleted_at: null },
        select: { id: true },
      });
      expect(prisma.shared_resources.update).toHaveBeenCalledWith({
        where: { id: 'res1' },
        data: expect.objectContaining({
          is_published: true,
          published_at: expect.any(Date),
        }),
      });
    });

    it('throws 404 for a resource outside the caller tenant', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue(null);
      await expect(service.publish('res1', 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.shared_resources.update).not.toHaveBeenCalled();
    });

    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.publish('res1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('grantPermission', () => {
    it('maps access_level to permission and stamps granted_by', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({ id: 'res1' });
      prisma.resource_permissions.create.mockResolvedValue({ id: 'p1' });

      await service.grantPermission(
        {
          resource_id: 'res1',
          access_level: ResourceAccessLevel.DOWNLOAD,
          expires_at: '2026-12-31T00:00:00.000Z',
        },
        'u1',
      );

      expect(prisma.resource_permissions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          resource_type: 'shared_resource',
          resource_id: 'res1',
          permission: 'download',
          granted_by: 'u1',
          expires_at: expect.any(Date),
        }),
      });
    });

    it('defaults user_id and expires_at to null when omitted', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({ id: 'res1' });
      prisma.resource_permissions.create.mockResolvedValue({ id: 'p2' });

      await service.grantPermission(
        { resource_id: 'res1', access_level: ResourceAccessLevel.VIEW },
        'u1',
      );

      const data = prisma.resource_permissions.create.mock.calls[0][0].data;
      expect(data.user_id).toBeNull();
      expect(data.expires_at).toBeNull();
    });

    it('throws 404 when the resource is not in the caller tenant', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue(null);
      await expect(
        service.grantPermission(
          { resource_id: 'res1', access_level: ResourceAccessLevel.VIEW },
          'u1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refreshes expires_at on a duplicate grant instead of inserting (R85 idempotency upsert)', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({ id: 'res1' });
      prisma.resource_permissions.findFirst.mockResolvedValue({ id: 'perm1' });
      prisma.resource_permissions.update.mockResolvedValue({ id: 'perm1' });

      const result = await service.grantPermission(
        {
          resource_id: 'res1',
          access_level: ResourceAccessLevel.DOWNLOAD,
          user_id: 'target-user',
          expires_at: '2027-01-01T00:00:00.000Z',
        },
        'u1',
      );

      expect(result).toEqual({ id: 'perm1' });
      expect(prisma.resource_permissions.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          resource_type: 'shared_resource',
          resource_id: 'res1',
          permission: 'download',
          user_id: 'target-user',
        },
      });
      expect(prisma.resource_permissions.update).toHaveBeenCalledWith({
        where: { id: 'perm1' },
        data: { expires_at: expect.any(Date) },
      });
      expect(prisma.resource_permissions.create).not.toHaveBeenCalled();
    });
  });

  describe('logUsage', () => {
    it('appends a usage log row scoped to the caller', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({ id: 'res1' });
      prisma.resource_usage_logs.create.mockResolvedValue({ id: 'log1' });

      await service.logUsage('res1', { action: 'download' }, 'u1');

      expect(prisma.resource_usage_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          resource_id: 'res1',
          user_id: 'u1',
          action: 'download',
        }),
      });
    });

    it('passes metadata and nulls a missing action', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue({ id: 'res1' });
      prisma.resource_usage_logs.create.mockResolvedValue({ id: 'log2' });

      await service.logUsage('res1', { metadata: { ip: '1.2.3.4' } }, 'u1');

      const data = prisma.resource_usage_logs.create.mock.calls[0][0].data;
      expect(data.action).toBeNull();
      expect(data.metadata).toEqual({ ip: '1.2.3.4' });
    });

    it('throws 404 when the resource is not in the caller tenant', async () => {
      prisma.shared_resources.findFirst.mockResolvedValue(null);
      await expect(service.logUsage('res1', {}, 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
