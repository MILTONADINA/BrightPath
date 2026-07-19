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

  // The raw query text of an $executeRaw call (Prisma.sql template fragments).
  const sqlText = (call = 0): string => {
    const sql = prisma.$executeRaw.mock.calls[call][0] as { strings: string[] };
    return sql.strings.join(' ');
  };
  // The single JSON object/array param bound into an $executeRaw call.
  const boundJson = (call = 0): unknown => {
    const sql = prisma.$executeRaw.mock.calls[call][0] as { values: unknown[] };
    // Match a JSON object/array param (`{"..."}` / `[...]`), skipping the
    // `{translations}` jsonb-path literal.
    const raw = sql.values.find(
      (v) => typeof v === 'string' && (v.startsWith('{"') || v.startsWith('[')),
    ) as string;
    return JSON.parse(raw);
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
    it('appends a new record atomically onto settings.translations', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { config: { x: 1 } },
      });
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
      // One atomic append: the LIVE array is concatenated in the DB (`||`),
      // never a whole-array jsonb_set of a JS-built list.
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(prisma.tenants.update).not.toHaveBeenCalled();
      const text = sqlText();
      expect(text).toContain('||');
      expect(text).toContain('COALESCE(settings #> ');
      const sql = prisma.$executeRaw.mock.calls[0][0] as { values: unknown[] };
      expect(sql.values).toContain('{translations}');
      // Only the SINGLE new element is bound, not a rebuilt array.
      expect(boundJson()).toMatchObject({ key: 'hello', value: 'jambo' });
      expect(Array.isArray(boundJson())).toBe(false);
    });

    it('does not read-modify-write the whole array (append is DB-side)', async () => {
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
      // The bound param is the single new element — the existing sibling is
      // preserved by the DB concat, NOT re-sent from a stale JS read.
      const bound = boundJson() as { key: string; id: string };
      expect(bound.key).toBe('b');
      expect(Array.isArray(bound)).toBe(false);
    });

    // ── LOCKING / lost-update ──────────────────────────────────────────
    it('two sequential creates each issue an atomic append of only their own record (no whole-array overwrite)', async () => {
      // Both callers observe the SAME stale snapshot ([]) — the classic
      // double-read that made whole-array writes drop one override.
      prisma.tenants.findUnique.mockResolvedValue({ settings: {} });

      const b = await service.create(
        'user-1',
        { key: 'b', language: 'en', value: 'B' },
        'tenant-1',
      );
      const c = await service.create(
        'user-1',
        { key: 'c', language: 'en', value: 'C' },
        'tenant-1',
      );

      expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
      // Each statement is an atomic concat (`||`) that binds ONLY its own new
      // element — never a JS-built list. If the second append rebound a whole
      // array it would carry `b`'s payload and clobber it; assert it does not.
      for (let call = 0; call < 2; call++) {
        expect(sqlText(call)).toContain('||');
        expect(Array.isArray(boundJson(call))).toBe(false);
      }
      const first = boundJson(0) as { id: string; value: string };
      const second = boundJson(1) as { id: string; value: string };
      expect(first.value).toBe('B');
      expect(second.value).toBe('C');
      // Second append does NOT re-send / overwrite the first record.
      expect(second.id).not.toBe(first.id);
      const secondValues = (
        prisma.$executeRaw.mock.calls[1][0] as { values: unknown[] }
      ).values;
      expect(JSON.stringify(secondValues)).not.toContain(b.id);
      expect(JSON.stringify(secondValues)).toContain(c.id);
    });

    it('resolves tenant from profiles when JWT tenant absent', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-9' });
      prisma.tenants.findUnique.mockResolvedValue({ settings: null });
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
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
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

    it('atomically patches only the matching element and bumps updated_at', async () => {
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
      // Element-scoped merge over the LIVE array — siblings preserved by
      // jsonb_agg, only the changed fields bound (not a whole-array rewrite).
      const text = sqlText();
      expect(text).toContain('jsonb_agg');
      const patch = boundJson() as Record<string, unknown>;
      expect(patch).toMatchObject({ value: 'B', language: 'sw' });
      expect(patch.updated_at).toBeTruthy();
      expect(Array.isArray(patch)).toBe(false);
    });

    it('leaves fields unchanged when the dto omits them', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { translations: [{ ...existing }] },
      });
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
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('throws NotFound when there is no translations array', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ settings: {} });
      await expect(
        service.update('user-1', 't1', { value: 'B' }, 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
