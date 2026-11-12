import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockModelService } from './asset-stock-model.service';
import { valueAsset } from './asset-valuation.helper';
import { type AssetLeafContext } from './asset-stock-model.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '70000000-0000-4000-8000-000000000002';
const ASSET = '80000000-0000-4000-8000-000000000001';
const CATEGORY = '90000000-0000-4000-8000-000000000001';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const ctx: AssetLeafContext = { tenantId: TENANT, leafIds: [SCHOOL] };

function fakeDb(opts: {
  classCode: string | null;
  inForce?: boolean;
  anyVersion?: boolean;
  depreciationRate?: string;
}) {
  const category = {
    asset_class_code: opts.classCode,
    depreciation_rate: new Prisma.Decimal(opts.depreciationRate ?? '10'),
  };
  const db = {
    assets: {
      findFirst: jest.fn(
        ({ where }: { where: Record<string, any>; select?: object }) =>
          Promise.resolve(
            where.id === ASSET &&
              where.tenant_id === TENANT &&
              (where.organization_id.in as string[]).includes(SCHOOL)
              ? {
                  id: ASSET,
                  organization_id: SCHOOL,
                  asset_category_id: CATEGORY,
                }
              : null,
          ),
      ),
    },
    asset_categories: { findFirst: jest.fn().mockResolvedValue(category) },
    asset_class_policy_versions: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          'effective_from' in where
            ? opts.inForce
              ? { id: 'v1' }
              : null
            : opts.anyVersion || opts.inForce
              ? { id: 'v0' }
              : null,
        ),
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) =>
    fn(db),
  );
  return { db, category, prisma: db as unknown as PrismaService };
}

describe('US-59.1 asset classes are enabled one at a time under their own policy', () => {
  describe('Scenario: Furniture can be enabled without enabling hazardous or clinical stock', () => {
    it.each(['HAZARDOUS', 'MEDICAL', 'LABORATORY', 'FOOD', null])(
      'a %s valuation answers CLASS_NOT_ENABLED and writes nothing',
      async (classCode) => {
        const { prisma, db } = fakeDb({ classCode, inForce: true });
        await expect(
          valueAsset(prisma, ctx, ACTOR, ASSET, '2026-11-12'),
        ).rejects.toMatchObject({
          response: { code: 'ASSET.CLASS.NOT_ENABLED' },
        });
        expect(db.audit_logs.create).not.toHaveBeenCalled();
      },
    );

    it('furniture reaches its own policy resolution (not a class denial)', async () => {
      const { prisma } = fakeDb({
        classCode: 'ORDINARY_FURNITURE',
        inForce: true,
      });
      await expect(
        valueAsset(prisma, ctx, ACTOR, ASSET, '2026-11-12'),
      ).resolves.toMatchObject({ status: 'POLICY_MISSING' });
    });
  });

  describe('Scenario: Valuation uses approved policy versions, not a category label', () => {
    it('a category with no policy version answers POLICY_MISSING UNVERSIONED', async () => {
      const { prisma } = fakeDb({ classCode: 'ORDINARY_FURNITURE' });
      await expect(
        valueAsset(prisma, ctx, ACTOR, ASSET, '2026-11-12'),
      ).resolves.toEqual({
        status: 'POLICY_MISSING',
        reason: 'UNVERSIONED',
        asset_id: ASSET,
        as_of: '2026-11-12',
      });
    });

    it('versions that do not cover asOf answer NO_VERSION_IN_FORCE, never a fallback', async () => {
      const { prisma } = fakeDb({
        classCode: 'ORDINARY_FURNITURE',
        anyVersion: true,
      });
      await expect(
        valueAsset(prisma, ctx, ACTOR, ASSET, '2026-11-12'),
      ).resolves.toMatchObject({ reason: 'NO_VERSION_IN_FORCE' });
    });

    it('a class version in force without an approved accounting-policy version is still unknown', async () => {
      const { prisma } = fakeDb({
        classCode: 'ORDINARY_FURNITURE',
        inForce: true,
      });
      await expect(
        valueAsset(prisma, ctx, ACTOR, ASSET, '2026-11-12'),
      ).resolves.toMatchObject({
        status: 'POLICY_MISSING',
        reason: 'ACCOUNTING_POLICY_UNAVAILABLE',
      });
    });

    it('changing depreciation_rate on the category label does not change the valuation', async () => {
      const a = fakeDb({ classCode: 'ORDINARY_FURNITURE', inForce: true });
      const b = fakeDb({
        classCode: 'ORDINARY_FURNITURE',
        inForce: true,
        depreciationRate: '99',
      });
      expect(
        await valueAsset(a.prisma, ctx, ACTOR, ASSET, '2026-11-12'),
      ).toEqual(await valueAsset(b.prisma, ctx, ACTOR, ASSET, '2026-11-12'));
      const selects = a.db.asset_categories.findFirst.mock.calls[0][0].select;
      expect(selects).not.toHaveProperty('depreciation_rate');
      const assetSelect = a.db.assets.findFirst.mock.calls[0][0].select;
      expect(assetSelect).not.toHaveProperty('current_value');
    });

    it('the denial writes an asset.valuation.denied audit row in the same transaction', async () => {
      const { prisma, db } = fakeDb({ classCode: 'ORDINARY_FURNITURE' });
      await valueAsset(prisma, ctx, ACTOR, ASSET, '2026-11-12');
      expect(db.$transaction).toHaveBeenCalledTimes(1);
      expect(db.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          school_id: SCHOOL,
          changes: expect.objectContaining({
            event: 'asset.valuation.denied',
          }),
        }),
      });
    });

    it('an asset outside the caller leaves is ASSET.REGISTER.NOT_FOUND', async () => {
      const { prisma } = fakeDb({ classCode: 'ORDINARY_FURNITURE' });
      await expect(
        valueAsset(
          prisma,
          { tenantId: TENANT, leafIds: [OTHER_SCHOOL] },
          ACTOR,
          ASSET,
          '2026-11-12',
        ),
      ).rejects.toMatchObject({ code: 'ASSET.REGISTER.NOT_FOUND' });
    });

    it('an impossible calendar date is refused before any read', async () => {
      const { prisma, db } = fakeDb({ classCode: 'ORDINARY_FURNITURE' });
      await expect(
        valueAsset(prisma, ctx, ACTOR, ASSET, '2026-02-30'),
      ).rejects.toBeInstanceOf(DomainException);
      expect(db.assets.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('deny-by-default (OWNER-GRANT-001 undecided)', () => {
    it('asset.valuation.read has no grant source, so every caller is refused', async () => {
      const prisma = {
        profiles: { findUnique: jest.fn() },
      } as unknown as PrismaService;
      const service = new AssetStockModelService(prisma);
      await expect(
        service.valuation(ACTOR, ASSET, '2026-11-12'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
