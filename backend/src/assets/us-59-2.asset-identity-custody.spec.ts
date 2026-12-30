import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ValidationPipe } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  readAssetRegister,
  readCustodyHistory,
} from './asset-register-read.helper';
import {
  readHandover,
  recordHandoverOutcome,
} from './asset-custody-outcome.helper';
import { type AssetLeafContext } from './asset-stock-model.helper';
import {
  AssetStockModelOutcomeDto,
  AssetStockModelRegisterQueryDto,
} from './dto/asset-stock-model.dto';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL_A = '70000000-0000-4000-8000-000000000001';
const SCHOOL_B = '70000000-0000-4000-8000-000000000002';
const SCHOOL_C = '70000000-0000-4000-8000-000000000003';
const ASSET = '80000000-0000-4000-8000-000000000001';
const HANDOVER = '60000000-0000-4000-8000-000000000001';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const both: AssetLeafContext = {
  tenantId: TENANT,
  leafIds: [SCHOOL_A, SCHOOL_B],
};

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

function outcomeDto(over: Partial<AssetStockModelOutcomeDto> = {}) {
  return Object.assign(new AssetStockModelOutcomeDto(), {
    intent_id: '50000000-0000-4000-8000-000000000001',
    outcome: 'REJECTED',
    reason: 'Receiver refused: damaged on arrival',
    ...over,
  });
}

/** Handover world: school A handed custody to school B; A still owns it. */
function custodyWorld() {
  const handover = {
    id: HANDOVER,
    tenant_id: TENANT,
    asset_id: ASSET,
    base_custody_version: 1,
    source_organization_id: SCHOOL_A,
    destination_organization_id: SCHOOL_B,
    created_at: new Date('2026-11-10T08:00:00Z'),
  };
  const outcomes: Record<string, any>[] = [];
  const inLeaves = (where: any) =>
    where.id === HANDOVER &&
    where.tenant_id === TENANT &&
    where.OR.some(
      (o: any) =>
        o.source_organization_id?.in.includes(SCHOOL_A) ||
        o.destination_organization_id?.in.includes(SCHOOL_B),
    );
  const db: any = {
    asset_custody_handovers: {
      findFirst: jest.fn(({ where }: any) =>
        Promise.resolve(inLeaves(where) ? handover : null),
      ),
    },
    asset_custody_events: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'e1',
          version_no: 2,
          event_type: 'RELEASED',
          handover_id: HANDOVER,
          organization_id: SCHOOL_A,
          created_by: ACTOR,
          created_at: new Date(),
        },
        {
          id: 'e2',
          version_no: 3,
          event_type: 'RECEIVED',
          handover_id: HANDOVER,
          organization_id: SCHOOL_B,
          created_by: ACTOR,
          created_at: new Date(),
        },
      ]),
    },
    asset_custody_handover_outcomes: {
      findFirst: jest.fn(({ where }: any) =>
        Promise.resolve(
          outcomes.find(
            (o) =>
              o.tenant_id === where.tenant_id &&
              (where.intent_id
                ? o.intent_id === where.intent_id
                : o.handover_id === where.handover_id),
          ) ?? null,
        ),
      ),
      create: jest.fn(({ data }: any) => {
        const row = {
          id: `out-${outcomes.length + 1}`,
          created_at: new Date(),
          ...data,
        };
        outcomes.push(row);
        return Promise.resolve(row);
      }),
    },
    assets: { updateMany: jest.fn(), update: jest.fn() },
    asset_ownership_transactions: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(db)),
  };
  return { db, outcomes, prisma: db as PrismaService };
}

describe('US-59.2 asset identity, custody and value are derived', () => {
  describe('Scenario: Value and evidence cannot be overwritten', () => {
    it.each(['current_value', 'photo_url', 'tenant_id', 'current_stock'])(
      'the register query rejects a client-supplied %s',
      async (field) => {
        await expect(
          pipe.transform(
            { [field]: 'x' },
            { type: 'query', metatype: AssetStockModelRegisterQueryDto },
          ),
        ).rejects.toBeDefined();
      },
    );

    it('the outcome body rejects current_value and photo_url', async () => {
      await expect(
        pipe.transform(
          { ...outcomeDto(), current_value: '1', photo_url: 'https://x' },
          { type: 'body', metatype: AssetStockModelOutcomeDto },
        ),
      ).rejects.toBeDefined();
    });

    it('the register derives valuation as unknown, keeps money per row and never totals', async () => {
      const db: any = {
        assets: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'a1',
              asset_code: 'D-1',
              asset_name: 'Desk',
              organization_id: SCHOOL_A,
              legal_owner_organization_id: SCHOOL_A,
              status: 'disposed',
              purchase_price: new Prisma.Decimal('120.50'),
              purchase_currency: 'ZAR',
              custody_version: 1,
              created_at: new Date('2026-01-01'),
              asset_categories: { asset_class_code: 'ORDINARY_FURNITURE' },
            },
            {
              id: 'a2',
              asset_code: 'D-2',
              asset_name: 'Chair',
              organization_id: SCHOOL_A,
              legal_owner_organization_id: SCHOOL_A,
              status: 'in_use',
              purchase_price: new Prisma.Decimal('40'),
              purchase_currency: 'KES',
              custody_version: 3,
              created_at: new Date('2026-01-02'),
              asset_categories: { asset_class_code: null },
            },
          ]),
          count: jest.fn().mockResolvedValue(2),
        },
        asset_ownership_transactions: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      };
      const page = await readAssetRegister(
        db,
        both,
        new AssetStockModelRegisterQueryDto(),
      );
      expect(page.completeness).toEqual({ returned: 2, total: 2 });
      expect(page.items[0]).toMatchObject({
        state: 'DISPOSED',
        valuation_status: 'POLICY_MISSING',
        purchase: { amount: '120.5', currency: 'ZAR' },
      });
      expect(page.items[1].valuation_status).toBe('CLASS_NOT_ENABLED');
      expect(page).not.toHaveProperty('total_value');
      expect(db.assets.findMany.mock.calls[0][0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL_A, SCHOOL_B] },
      });
      expect(db.assets.findMany.mock.calls[0][0].take).toBe(26);
    });

    it('a school filter outside the caller leaves is ASSET.REGISTER.NOT_FOUND', async () => {
      const q = Object.assign(new AssetStockModelRegisterQueryDto(), {
        organizationId: SCHOOL_C,
      });
      await expect(readAssetRegister({} as any, both, q)).rejects.toMatchObject(
        { code: 'ASSET.REGISTER.NOT_FOUND' },
      );
    });

    it('a specialist class filter answers CLASS_NOT_ENABLED', async () => {
      const q = Object.assign(new AssetStockModelRegisterQueryDto(), {
        classCode: 'MEDICAL',
      });
      await expect(readAssetRegister({} as any, both, q)).rejects.toMatchObject(
        { response: { code: 'ASSET.CLASS.NOT_ENABLED' } },
      );
    });
  });

  describe('Scenario: Custody handover never changes legal ownership', () => {
    it('the custody history reports the legal owner from ownership transactions, not from custody', async () => {
      const db: any = {
        assets: {
          findFirst: jest.fn().mockResolvedValue({
            id: ASSET,
            legal_owner_organization_id: SCHOOL_A,
          }),
        },
        asset_custody_events: { findMany: jest.fn().mockResolvedValue([]) },
        asset_ownership_transactions: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      };
      const history = await readCustodyHistory(
        db,
        { tenantId: TENANT, leafIds: [SCHOOL_B] },
        ASSET,
        {},
      );
      expect(history.legal_owner_organization_id).toBe(SCHOOL_A);
      expect(db.assets.findFirst.mock.calls[0][0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL_B] },
      });
    });

    it('custody history pages are at most 100', async () => {
      const db: any = {
        assets: {
          findFirst: jest.fn().mockResolvedValue({
            id: ASSET,
            legal_owner_organization_id: null,
          }),
        },
        asset_custody_events: { findMany: jest.fn().mockResolvedValue([]) },
        asset_ownership_transactions: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      };
      await readCustodyHistory(db, both, ASSET, { limit: 500 });
      expect(db.asset_custody_events.findMany.mock.calls[0][0].take).toBe(101);
    });

    it.each(['REJECTED', 'CANCELLED', 'INDETERMINATE'] as const)(
      'a %s outcome is explicit, final and replays without a duplicate; ownership untouched',
      async (outcome) => {
        const { prisma, db, outcomes } = custodyWorld();
        const dto = outcomeDto({ outcome });
        const first = await recordHandoverOutcome(
          prisma,
          both,
          ACTOR,
          HANDOVER,
          dto,
        );
        const replay = await recordHandoverOutcome(
          prisma,
          both,
          ACTOR,
          HANDOVER,
          dto,
        );
        expect(first.replayed).toBe(false);
        expect(replay).toMatchObject({ id: first.id, outcome, replayed: true });
        expect(outcomes).toHaveLength(1);
        expect(db.assets.updateMany).not.toHaveBeenCalled();
        expect(db.asset_ownership_transactions.create).not.toHaveBeenCalled();
        const view = await readHandover(prisma, both, HANDOVER);
        expect(view.status).toBe(outcome);
        expect(
          view.legs.map((l: { event_type: string }) => l.event_type),
        ).toEqual(['RELEASED', 'RECEIVED']);
      },
    );

    it('a replay with a changed payload is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
      const { prisma } = custodyWorld();
      await recordHandoverOutcome(prisma, both, ACTOR, HANDOVER, outcomeDto());
      await expect(
        recordHandoverOutcome(
          prisma,
          both,
          ACTOR,
          HANDOVER,
          outcomeDto({ reason: 'changed' }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
    });

    it('a second different outcome is ASSET.CUSTODY.OUTCOME_FINAL; the same one is OUTCOME_DUPLICATE', async () => {
      const { prisma, outcomes } = custodyWorld();
      await recordHandoverOutcome(prisma, both, ACTOR, HANDOVER, outcomeDto());
      await expect(
        recordHandoverOutcome(
          prisma,
          both,
          ACTOR,
          HANDOVER,
          outcomeDto({
            intent_id: '50000000-0000-4000-8000-000000000002',
            outcome: 'CANCELLED',
          }),
        ),
      ).rejects.toMatchObject({ code: 'ASSET.CUSTODY.OUTCOME_FINAL' });
      await expect(
        recordHandoverOutcome(
          prisma,
          both,
          ACTOR,
          HANDOVER,
          outcomeDto({ intent_id: '50000000-0000-4000-8000-000000000003' }),
        ),
      ).rejects.toMatchObject({ code: 'ASSET.CUSTODY.OUTCOME_DUPLICATE' });
      expect(outcomes).toHaveLength(1);
    });

    it('an unknown or out-of-scope handover is ASSET.CUSTODY.HANDOVER_NOT_FOUND', async () => {
      const { prisma } = custodyWorld();
      await expect(
        recordHandoverOutcome(
          prisma,
          { tenantId: TENANT, leafIds: [SCHOOL_C] },
          ACTOR,
          HANDOVER,
          outcomeDto(),
        ),
      ).rejects.toMatchObject({ code: 'ASSET.CUSTODY.HANDOVER_NOT_FOUND' });
      await expect(
        readHandover(
          prisma,
          { tenantId: TENANT, leafIds: [SCHOOL_C] },
          HANDOVER,
        ),
      ).rejects.toMatchObject({ code: 'ASSET.CUSTODY.HANDOVER_NOT_FOUND' });
    });

    it('an outcome needs the capability at both legs; one leaf alone is a 404', async () => {
      const { prisma, outcomes } = custodyWorld();
      await expect(
        recordHandoverOutcome(
          prisma,
          { tenantId: TENANT, leafIds: [SCHOOL_B] },
          ACTOR,
          HANDOVER,
          outcomeDto(),
        ),
      ).rejects.toMatchObject({ code: 'ASSET.CUSTODY.HANDOVER_NOT_FOUND' });
      expect(outcomes).toHaveLength(0);
    });
  });
});
