import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockModelService } from '../assets/asset-stock-model.service';
import { AssetStockLedgerService } from '../assets/asset-stock-ledger.service';
import { createLedgerFake } from '../assets/asset-stock-ledger.fake';
import { valueAsset } from '../assets/asset-valuation.helper';
import { readAssetRegister } from '../assets/asset-register-read.helper';
import { recordHandoverOutcome } from '../assets/asset-custody-outcome.helper';
import { readStockRecords } from '../assets/asset-stock-ledger-read.helper';
import { declareApprovalWorkflow } from '../assets/asset-approval-declaration.helper';
import { completeWorkOrderAtomic } from '../maintenance/maintenance-completion.helper';
import {
  AssetStockModelOutcomeDto,
  AssetStockModelRegisterQueryDto,
} from '../assets/dto/asset-stock-model.dto';
import { AssetApprovalDeclarationDto } from '../assets/dto/asset-policy-versions.dto';
import {
  AssetStockMovementDto,
  AssetStockReservationDto,
} from '../assets/dto/asset-stock-ledger.dto';
import { CompleteWorkOrderDto } from '../maintenance/dto/maintenance-completion.dto';

const TENANT = '10000000-0000-4000-8000-000000000001';
const A = '70000000-0000-4000-8000-000000000001';
const B = '70000000-0000-4000-8000-000000000002';
const ASSET = '80000000-0000-4000-8000-000000000001';
const ITEM = '30000000-0000-4000-8000-000000000001';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const OTHER = '40000000-0000-4000-8000-000000000002';
const leaves = { tenantId: TENANT, leafIds: [A, B] };

function tx<T extends Record<string, unknown>>(tables: T) {
  const db: any = { ...tables };
  db.audit_logs = db.audit_logs ?? { create: jest.fn().mockResolvedValue({}) };
  // Audited writers append a chained audit fact in the same transaction (#894).
  const facts = auditFactsFake();
  db.audit_facts = db.audit_facts ?? facts.audit_facts;
  db.$executeRaw = db.$executeRaw ?? facts.$executeRaw;
  db.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(db));
  return db;
}

function valuationDb(classCode: string | null) {
  return tx({
    assets: {
      findFirst: jest.fn().mockResolvedValue({
        id: ASSET,
        organization_id: A,
        asset_category_id: 'cat',
      }),
    },
    asset_categories: {
      findFirst: jest.fn().mockResolvedValue({ asset_class_code: classCode }),
    },
    asset_class_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  });
}

describe('graph asset-stock-model acceptance', () => {
  it('BP-BLUEPRINT-0749-AC-001: Furniture can be enabled without enabling hazardous or clinical stock', async () => {
    await expect(
      valueAsset(valuationDb('HAZARDOUS'), leaves, ACTOR, ASSET, '2026-11-12'),
    ).rejects.toMatchObject({ response: { code: 'ASSET.CLASS.NOT_ENABLED' } });
    await expect(
      valueAsset(
        valuationDb('ORDINARY_FURNITURE'),
        leaves,
        ACTOR,
        ASSET,
        '2026-11-12',
      ),
    ).resolves.toMatchObject({ status: 'POLICY_MISSING' });
    // deny-by-default: no grant source exists for the new read capabilities
    const service = new AssetStockModelService({
      profiles: { findUnique: jest.fn() },
    } as unknown as PrismaService);
    await expect(
      service.register(ACTOR, new AssetStockModelRegisterQueryDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-BLUEPRINT-0750-AC-001: Valuation uses approved policy versions, not a category label', async () => {
    await expect(
      valueAsset(
        valuationDb('ORDINARY_FURNITURE'),
        leaves,
        ACTOR,
        ASSET,
        '2026-11-12',
      ),
    ).resolves.toEqual({
      status: 'POLICY_MISSING',
      reason: 'UNVERSIONED',
      asset_id: ASSET,
      as_of: '2026-11-12',
    });
  });

  it('BP-BLUEPRINT-0751-AC-001: Value and evidence cannot be overwritten', async () => {
    const db: any = {
      assets: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: ASSET,
            asset_code: 'D-1',
            asset_name: 'Desk',
            organization_id: A,
            legal_owner_organization_id: A,
            status: 'in_use',
            purchase_price: new Prisma.Decimal('100'),
            purchase_currency: 'ZAR',
            custody_version: 1,
            created_at: new Date(),
            asset_categories: { asset_class_code: 'ORDINARY_FURNITURE' },
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      },
      asset_ownership_transactions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const page = await readAssetRegister(
      db,
      leaves,
      new AssetStockModelRegisterQueryDto(),
    );
    expect(page.items[0].valuation_status).toBe('POLICY_MISSING');
    expect(page.items[0]).not.toHaveProperty('current_value');
    expect(page.items[0]).not.toHaveProperty('photo_url');
  });

  it('BP-BLUEPRINT-0752-AC-001: Maintenance completes only with current acceptance evidence', async () => {
    const db = tx({
      profiles: { findFirst: jest.fn() },
      maintenance_completions: { create: jest.fn() },
      maintenance_requests: { updateMany: jest.fn() },
    });
    await expect(
      completeWorkOrderAtomic(
        db,
        {
          tenantId: TENANT,
          scope: { tenantWide: false, organizationIds: [A] },
        },
        'req-1',
        OTHER,
        Object.assign(new CompleteWorkOrderDto(), {
          intent_id: '50000000-0000-4000-8000-000000000001',
          workOrderVersion: 1,
          performerRef: ACTOR,
          performedAt: '2026-11-10T08:00:00Z',
          cost: { amount: '10.00', currency: 'ZAR' },
          financeRef: 'F',
          inspectionRef: 'I',
          inspectionAccepted: false,
          nextDueRule: 'annual',
        }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'MAINTENANCE.ACCEPTANCE.MISSING' },
    });
    expect(db.maintenance_requests.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0753-AC-001: Custody handover never changes legal ownership', async () => {
    const created: unknown[] = [];
    const db = tx({
      asset_custody_handovers: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'h1',
          asset_id: ASSET,
          source_organization_id: A,
          destination_organization_id: B,
        }),
      },
      asset_custody_handover_outcomes: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: object }) => {
          const row = { id: 'o1', created_at: new Date(), ...data };
          created.push(row);
          return Promise.resolve(row);
        }),
      },
      assets: { updateMany: jest.fn() },
      asset_ownership_transactions: { create: jest.fn() },
    });
    const result = await recordHandoverOutcome(
      db,
      leaves,
      ACTOR,
      'h1',
      Object.assign(new AssetStockModelOutcomeDto(), {
        intent_id: '50000000-0000-4000-8000-000000000001',
        outcome: 'INDETERMINATE',
        reason: 'receipt not confirmed',
      }),
    );
    expect(result).toMatchObject({ outcome: 'INDETERMINATE', replayed: false });
    expect(created).toHaveLength(1);
    expect(db.assets.updateMany).not.toHaveBeenCalled();
    expect(db.asset_ownership_transactions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0754-AC-001: On-hand and available stock derive from signed movements', async () => {
    const db = createLedgerFake({
      id: ITEM,
      organization_id: A,
      unit: 'box',
      asset_class_code: 'ORDINARY_FURNITURE',
      is_active: true,
    });
    db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    db.user_roles.findMany.mockResolvedValue([
      { role: 'store_keeper', organization_id: A },
    ]);
    const ledger = new AssetStockLedgerService(db as unknown as PrismaService);
    const move = (intent: string, type: string, quantity: string) =>
      Object.assign(new AssetStockMovementDto(), {
        intent_id: intent,
        itemId: ITEM,
        type,
        quantity,
        unit: 'box',
        reason: 'r',
      });
    const hold = (intent: string) =>
      Object.assign(new AssetStockReservationDto(), {
        intent_id: intent,
        action: 'HOLD',
        itemId: ITEM,
        quantity: '2',
        unit: 'box',
        reason: 'r',
      });
    for (let pass = 0; pass < 2; pass += 1) {
      await ledger.appendMovement(ACTOR, move('m-receipt', 'RECEIPT', '10'));
      await ledger.applyReservation(ACTOR, hold('h-a'));
      await ledger.applyReservation(ACTOR, hold('h-b'));
      await ledger.applyReservation(
        ACTOR,
        Object.assign(new AssetStockReservationDto(), {
          intent_id: 'rel-a',
          action: 'RELEASE',
          reservationId: 'res-1',
          expectedStateVersion: 1,
        }),
      );
      await ledger.appendMovement(ACTOR, move('m-issue', 'ISSUE', '-3'));
    }
    expect(await ledger.getBalance(ACTOR, ITEM)).toMatchObject({
      on_hand: '7',
      committed: '2',
      available: '5',
    });
    expect(db.stock_movements.rows).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0755-AC-001: Counts and variances never overwrite the ledger', async () => {
    const list = (rows: unknown[]) => ({
      findMany: jest.fn().mockResolvedValue(rows),
    });
    const db = tx({
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: ITEM,
          organization_id: A,
          unit: 'box',
          asset_class_code: 'ORDINARY_FURNITURE',
        },
      ]),
      $executeRaw: jest.fn(),
      stock_movements: list([]),
      stock_variances: list([
        {
          id: 'v1',
          count_id: 'c1',
          variance_quantity: new Prisma.Decimal('2'),
          unit: 'box',
          created_at: new Date(),
        },
      ]),
      stock_corrections: list([]),
    });
    const page = await readStockRecords(db, leaves, ITEM, 'variances', {});
    expect(page.items[0]).toMatchObject({
      variance_quantity: '2',
      corrected: false,
    });
    expect(db.$executeRaw).not.toHaveBeenCalled();
    expect(db.stock_movements.findMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0756-AC-001: Approval recipe is declared per asset class', async () => {
    const db = tx({
      asset_class_approval_declarations: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ class_code: 'ORDINARY_FURNITURE' }),
        create: jest.fn(),
      },
    });
    await expect(
      declareApprovalWorkflow(
        db,
        {
          tenantId: TENANT,
          scope: { tenantWide: false, organizationIds: [A] },
        },
        ACTOR,
        'MEDICAL',
        Object.assign(new AssetApprovalDeclarationDto(), {
          intent_id: '50000000-0000-4000-8000-000000000001',
          organizationId: A,
          approverActors: ['head'],
          statuses: ['REQUESTED', 'APPROVED'],
          separationOfDuties: true,
          offlineSemantics: 'online only',
          safetySemantics: 'none',
          accountingSemantics: 'capitalised',
        }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'ASSET.APPROVAL.GENERIC_REUSE' },
    });
    expect(db.asset_class_approval_declarations.create).not.toHaveBeenCalled();
  });
});
