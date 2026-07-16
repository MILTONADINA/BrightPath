import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { OrganizationTranslationsWriteService } from './organization-translations-write.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OrganizationTranslationsWriteService', () => {
  let service: OrganizationTranslationsWriteService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenants: { findUnique: jest.Mock; update: jest.Mock };
    $executeRaw: jest.Mock;
  };

  // The persisted translations list is the JSON-array param bound into the
  // atomic jsonb_set statement (settings.translations sub-key).
  const persistedList = (call = 0): unknown[] => {
    const sql = prisma.$executeRaw.mock.calls[call][0] as { values: unknown[] };
    const arr = sql.values.find(
      (v) => typeof v === 'string' && v.startsWith('['),
    ) as string;
    return JSON.parse(arr);
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      tenants: { findUnique: jest.fn(), update: jest.fn() },
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationTranslationsWriteService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(OrganizationTranslationsWriteService);
  });

  afterEach(() => jest.clearAllMocks());

  // ── create ──────────────────────────────────────────────────────────
  describe('create', () => {
    it('appends a new record under settings.translations for the caller tenant', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { config: { x: 1 } },
      });
      prisma.tenants.update.mockResolvedValue({});
      const rec = await service.create(
        'user-1',
        { key: 'hello', language: 'sw', value: 'jambo' },
        'tenant-1',
      );
      expect(rec).toMatchObject({
        tenant_id: 'tenant-1',
        key: 'hello',
        language: 'sw',
        value: 'jambo',
      });
      expect(rec.id).toBeTruthy();
      // Atomic jsonb_set of ONLY settings.translations — config is untouched
      // (preserved by the DB), no whole-column read-modify-write.
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(prisma.tenants.update).not.toHaveBeenCalled();
      const sql = prisma.$executeRaw.mock.calls[0][0] as { values: unknown[] };
      expect(sql.values).toContain('{translations}');
      expect(persistedList()).toHaveLength(1);
    });

    it('preserves an existing translations array', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: {
          translations: [
            {
              id: 't0',
              tenant_id: 'tenant-1',
              key: 'a',
              language: 'en',
              value: 'A',
              created_at: 'x',
              updated_at: 'x',
            },
          ],
        },
      });
      await service.create(
        'user-1',
        { key: 'b', language: 'en', value: 'B' },
        'tenant-1',
      );
      // The existing record is preserved and the new one appended (length 2).
      expect(persistedList()).toHaveLength(2);
    });

    it('resolves tenant from profiles when JWT tenant absent', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-9' });
      prisma.tenants.findUnique.mockResolvedValue({ settings: null });
      prisma.tenants.update.mockResolvedValue({});
      const rec = await service.create('user-1', {
        key: 'k',
        language: 'en',
        value: 'v',
      });
      expect(rec.tenant_id).toBe('tenant-9');
    });

    it('throws Forbidden when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.create('user-1', { key: 'k', language: 'en', value: 'v' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.tenants.update).not.toHaveBeenCalled();
    });
  });

  // ── update ──────────────────────────────────────────────────────────
  describe('update', () => {
    const existing = {
      id: 't1',
      tenant_id: 'tenant-1',
      key: 'a',
      language: 'en',
      value: 'A',
      created_at: 'x',
      updated_at: 'x',
    };

    it('merges provided fields and bumps updated_at', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { translations: [{ ...existing }] },
      });
      const rec = await service.update(
        'user-1',
        't1',
        { value: 'B', language: 'sw' },
        'tenant-1',
      );
      expect(rec).toMatchObject({ key: 'a', language: 'sw', value: 'B' });
      expect(rec.updated_at).not.toBe('x');
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(prisma.tenants.update).not.toHaveBeenCalled();
    });

    it('leaves fields unchanged when the dto omits them', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { translations: [{ ...existing }] },
      });
      prisma.tenants.update.mockResolvedValue({});
      const rec = await service.update('user-1', 't1', {}, 'tenant-1');
      expect(rec).toMatchObject({ key: 'a', language: 'en', value: 'A' });
    });

    it('throws NotFound when the id is absent', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { translations: [{ ...existing }] },
      });
      await expect(
        service.update('user-1', 'missing', { value: 'B' }, 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.tenants.update).not.toHaveBeenCalled();
    });

    it('throws NotFound when there is no translations array', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ settings: {} });
      await expect(
        service.update('user-1', 't1', { value: 'B' }, 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
