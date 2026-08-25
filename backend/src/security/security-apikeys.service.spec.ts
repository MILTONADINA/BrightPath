import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import {
  API_KEY_ENFORCEMENT,
  SecurityApiKeysService,
} from './security-apikeys.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SecurityApiKeysService', () => {
  let service: SecurityApiKeysService;
  let prisma: any;

  const keyRow = {
    id: 'k-1',
    tenant_id: 't-1',
    name: 'CI Key',
    key_prefix: 'bp_12345678',
    scopes: ['read'],
    rate_limit_per_hour: 500,
    expires_at: new Date('2027-01-01T00:00:00Z'),
    last_used_at: new Date('2026-06-01T00:00:00Z'),
    is_active: true,
    created_at: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityApiKeysService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findUnique: jest.fn() },
            api_keys: {
              findMany: jest.fn(),
              count: jest.fn(),
              findFirst: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get(SecurityApiKeysService);
    prisma = module.get(PrismaService);
    prisma.api_keys.count.mockResolvedValue(0);
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
  const noTenant = () => prisma.profiles.findUnique.mockResolvedValue(null);

  describe('listKeys', () => {
    it('returns [] without a tenant', async () => {
      noTenant();
      expect(await service.listKeys('u-1')).toEqual({
        items: [],
        total: 0,
        pageInfo: { hasMore: false, nextCursor: null },
        enforcement: API_KEY_ENFORCEMENT,
      });
    });

    it('returns [] for empty userId without DB lookup', async () => {
      expect(await service.listKeys('')).toEqual({
        items: [],
        total: 0,
        pageInfo: { hasMore: false, nextCursor: null },
        enforcement: API_KEY_ENFORCEMENT,
      });
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('maps DB rows to the portal shape', async () => {
      withTenant();
      prisma.api_keys.findMany.mockResolvedValue([keyRow]);
      prisma.api_keys.count.mockResolvedValue(1);
      const result = await service.listKeys('u-1');
      expect(result.items[0]).toEqual({
        id: 'k-1',
        tenant_id: 't-1',
        name: 'CI Key',
        key_prefix: 'bp_12345678',
        permissions: ['read'],
        rate_limit: 500,
        expires_at: '2027-01-01T00:00:00.000Z',
        last_used_at: '2026-06-01T00:00:00.000Z',
        is_active: true,
        status: 'active',
        created_at: '2026-01-01T00:00:00.000Z',
      });
      expect(result.enforcement).toBe(API_KEY_ENFORCEMENT);
    });

    it('reports a key past its expires_at as status "expired", never "active"', async () => {
      withTenant();
      prisma.api_keys.findMany.mockResolvedValue([
        { ...keyRow, expires_at: new Date(Date.now() - 60_000) },
      ]);
      const result = await service.listKeys('u-1');
      expect(result.items[0].status).toBe('expired');
    });

    it('reports a soft-revoked key as status "revoked" even if also expired', async () => {
      withTenant();
      prisma.api_keys.findMany.mockResolvedValue([
        {
          ...keyRow,
          is_active: false,
          expires_at: new Date(Date.now() - 60_000),
        },
      ]);
      const result = await service.listKeys('u-1');
      expect(result.items[0].status).toBe('revoked');
      expect(result.items[0].is_active).toBe(false);
    });

    it('applies defaults for null scopes/rate/timestamps', async () => {
      withTenant();
      prisma.api_keys.findMany.mockResolvedValue([
        {
          ...keyRow,
          scopes: null,
          rate_limit_per_hour: null,
          expires_at: null,
          last_used_at: null,
          is_active: null,
          created_at: null,
        },
      ]);
      const result = await service.listKeys('u-1');
      expect(result.items[0]).toMatchObject({
        permissions: [],
        rate_limit: 1000,
        expires_at: null,
        last_used_at: null,
        is_active: false,
        created_at: '',
      });
    });

    it('returns a stable cursor and authoritative total when another page exists', async () => {
      withTenant();
      const rows = Array.from({ length: 3 }, (_, index) => ({
        ...keyRow,
        id: `00000000-0000-4000-8000-00000000000${3 - index}`,
      }));
      prisma.api_keys.findMany.mockResolvedValue(rows);
      prisma.api_keys.count.mockResolvedValue(8);

      const result = await service.listKeys('u-1', undefined, 2);

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(8);
      expect(result.pageInfo).toEqual({
        hasMore: true,
        nextCursor: rows[1].id,
      });
      expect(prisma.api_keys.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't-1' },
        orderBy: { id: 'desc' },
        take: 3,
      });
    });
  });

  describe('createKey', () => {
    it('throws when caller has no tenant', async () => {
      noTenant();
      await expect(
        service.createKey('u-1', { name: 'x', permissions: [] }),
      ).rejects.toThrow(NotFoundException);
    });

    it('refuses issuance while no request path authenticates API keys', async () => {
      withTenant();
      await expect(
        service.createKey('u-1', {
          name: 'CI Key',
          permissions: ['read'],
          rate_limit: 500,
          expires_at: '2027-01-01T00:00:00Z',
        }),
      ).rejects.toMatchObject<ServiceUnavailableException>({
        response: expect.objectContaining({
          code: 'API_KEY_AUTHENTICATION_UNAVAILABLE',
          enforcement: API_KEY_ENFORCEMENT,
        }),
      });
      expect(prisma.api_keys.create).not.toHaveBeenCalled();
    });
  });

  describe('revokeKey', () => {
    it('throws when caller has no tenant', async () => {
      noTenant();
      await expect(service.revokeKey('u-1', 'k-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws when key not found in tenant', async () => {
      withTenant();
      prisma.api_keys.findFirst.mockResolvedValue(null);
      await expect(service.revokeKey('u-1', 'k-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('soft-revokes the key', async () => {
      withTenant();
      prisma.api_keys.findFirst.mockResolvedValue({ id: 'k-1' });
      prisma.api_keys.update.mockResolvedValue({});
      expect(await service.revokeKey('u-1', 'k-1')).toEqual({ success: true });
      expect(prisma.api_keys.update).toHaveBeenCalledWith({
        where: { id: 'k-1' },
        data: { is_active: false },
      });
    });
  });
});
