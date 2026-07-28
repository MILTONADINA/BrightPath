import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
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
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
  const noTenant = () => prisma.profiles.findUnique.mockResolvedValue(null);

  describe('listKeys', () => {
    it('returns [] without a tenant', async () => {
      noTenant();
      expect(await service.listKeys('u-1')).toEqual([]);
    });

    it('returns [] for empty userId without DB lookup', async () => {
      expect(await service.listKeys('')).toEqual([]);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('maps DB rows to the portal shape', async () => {
      withTenant();
      prisma.api_keys.findMany.mockResolvedValue([keyRow]);
      const result = await service.listKeys('u-1');
      expect(result[0]).toEqual({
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
    });

    it('reports a key past its expires_at as status "expired", never "active"', async () => {
      withTenant();
      prisma.api_keys.findMany.mockResolvedValue([
        { ...keyRow, expires_at: new Date(Date.now() - 60_000) },
      ]);
      const result = await service.listKeys('u-1');
      expect(result[0].status).toBe('expired');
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
      expect(result[0].status).toBe('revoked');
      expect(result[0].is_active).toBe(false);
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
      expect(result[0]).toMatchObject({
        permissions: [],
        rate_limit: 1000,
        expires_at: null,
        last_used_at: null,
        is_active: false,
        created_at: '',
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

    it('creates a key and returns a one-time secret', async () => {
      withTenant();
      prisma.api_keys.create.mockResolvedValue(keyRow);
      const result = await service.createKey('u-1', {
        name: 'CI Key',
        permissions: ['read'],
        rate_limit: 500,
        expires_at: '2027-01-01T00:00:00Z',
      });
      expect(result.secret).toMatch(/^bp_[0-9a-f]{48}$/);
      expect(result.key.id).toBe('k-1');
      // The creation response must state, at the moment of issuance, that the
      // key authenticates nothing yet (security-enforcement.ts precedent) —
      // rather than silently advertising scopes/rate-limit/expiry as controls.
      expect(result.enforcement).toBe(API_KEY_ENFORCEMENT);
      expect(result.enforcement.authenticates_requests).toBe(false);
      expect(result.enforcement.scopes_enforced).toBe(false);
      expect(result.enforcement.rate_limit_enforced).toBe(false);
      expect(result.enforcement.expiry_enforced).toBe(false);
      expect(result.enforcement.notes.length).toBeGreaterThan(0);
      const data = prisma.api_keys.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe('t-1');
      expect(data.scopes).toEqual(['read']);
      expect(data.rate_limit_per_hour).toBe(500);
      expect(data.expires_at).toBeInstanceOf(Date);
      expect(data.created_by).toBe('u-1');
    });

    it('defaults rate limit and null expiry when omitted', async () => {
      withTenant();
      prisma.api_keys.create.mockResolvedValue(keyRow);
      await service.createKey('u-1', { name: 'CI', permissions: [] });
      const data = prisma.api_keys.create.mock.calls[0][0].data;
      expect(data.rate_limit_per_hour).toBe(1000);
      expect(data.expires_at).toBeNull();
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
