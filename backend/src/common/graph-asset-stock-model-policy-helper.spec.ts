import { ValidationPipe } from '@nestjs/common';
import {
  assertAssetClassEnabled,
  isAssetClassEnabled,
} from '../assets/asset-class-enablement.helper';
import { policyInForce } from '../assets/asset-policy-in-force.helper';
import { approvalRecipeDigest } from '../assets/asset-approval-declaration.helper';
import {
  OUTCOME_CAPABILITY,
  outcomeDigest,
} from '../assets/asset-custody-outcome.helper';
import {
  deriveStockEquation,
  StockEquationUnitError,
  stockEquationStrings,
} from '../assets/stock-equation.helper';
import {
  AssetStockModelOutcomeDto,
  AssetStockModelRegisterQueryDto,
} from '../assets/dto/asset-stock-model.dto';
import { AssetApprovalDeclarationDto } from '../assets/dto/asset-policy-versions.dto';
import { assertPatchDoesNotComplete } from '../maintenance/maintenance-completion.helper';
import { UpdateMaintenanceRequestDto } from '../maintenance/dto/maintenance.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

function recipe(over: Partial<AssetApprovalDeclarationDto> = {}) {
  return Object.assign(new AssetApprovalDeclarationDto(), {
    intent_id: '50000000-0000-4000-8000-000000000001',
    organizationId: '70000000-0000-4000-8000-000000000001',
    approverActors: ['bursar', 'head'],
    statuses: ['REQUESTED', 'APPROVED'],
    separationOfDuties: true,
    offlineSemantics: 'online only',
    safetySemantics: 'none',
    accountingSemantics: 'capitalised',
    ...over,
  });
}

describe('graph asset-stock-model policy', () => {
  it('BP-BLUEPRINT-0749-AC-001: Furniture can be enabled without enabling hazardous or clinical stock', () => {
    expect(isAssetClassEnabled('ORDINARY_FURNITURE')).toBe(true);
    for (const code of ['HAZARDOUS', 'MEDICAL', 'LABORATORY', 'FOOD', null]) {
      expect(isAssetClassEnabled(code)).toBe(false);
      expect(() => assertAssetClassEnabled(code)).toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            code: 'ASSET.CLASS.NOT_ENABLED',
          }),
        }),
      );
    }
  });

  it('BP-BLUEPRINT-0750-AC-001: Valuation uses approved policy versions, not a category label', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'old' });
    const state = await policyInForce(
      { asset_class_policy_versions: { findFirst } } as never,
      'tenant',
      'category',
      'school',
      new Date('2026-11-12T00:00:00Z'),
    );
    expect(state).toEqual({ state: 'NO_VERSION_IN_FORCE' });
    for (const [args] of findFirst.mock.calls) {
      expect(args.where).toMatchObject({
        tenant_id: 'tenant',
        organization_id: 'school',
        category_id: 'category',
      });
      expect(JSON.stringify(args)).not.toContain('depreciation_rate');
    }
  });

  it('BP-BLUEPRINT-0751-AC-001: Value and evidence cannot be overwritten', async () => {
    for (const field of ['current_value', 'photo_url', 'tenant_id']) {
      await expect(
        pipe.transform(
          { [field]: '1' },
          { type: 'query', metatype: AssetStockModelRegisterQueryDto },
        ),
      ).rejects.toBeDefined();
      await expect(
        pipe.transform(
          {
            intent_id: '50000000-0000-4000-8000-000000000001',
            outcome: 'REJECTED',
            reason: 'r',
            [field]: '1',
          },
          { type: 'body', metatype: AssetStockModelOutcomeDto },
        ),
      ).rejects.toBeDefined();
    }
  });

  it('BP-BLUEPRINT-0752-AC-001: Maintenance completes only with current acceptance evidence', () => {
    expect(() =>
      assertPatchDoesNotComplete(
        Object.assign(new UpdateMaintenanceRequestDto(), {
          status: 'completed',
        }),
      ),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'MAINTENANCE.ACCEPTANCE.MISSING',
        }),
      }),
    );
  });

  it('BP-BLUEPRINT-0753-AC-001: Custody handover never changes legal ownership', () => {
    expect(new Set(Object.values(OUTCOME_CAPABILITY)).size).toBe(3);
    for (const cap of Object.values(OUTCOME_CAPABILITY)) {
      expect(cap.startsWith('asset.custody.outcome.')).toBe(true);
      expect(cap).not.toContain('ownership');
    }
    const base = Object.assign(new AssetStockModelOutcomeDto(), {
      intent_id: '50000000-0000-4000-8000-000000000001',
      outcome: 'REJECTED',
      reason: 'damaged',
    });
    expect(outcomeDigest('h1', base)).toBe(outcomeDigest('h1', { ...base }));
    expect(outcomeDigest('h1', base)).not.toBe(
      outcomeDigest('h1', { ...base, outcome: 'CANCELLED' }),
    );
  });

  it('BP-BLUEPRINT-0754-AC-001: On-hand and available stock derive from signed movements', () => {
    const result = deriveStockEquation(
      'box',
      [
        { bucket: 'ON_HAND', quantity: '10', unit: 'box' },
        { bucket: 'ON_HAND', quantity: '-3', unit: 'box' },
      ],
      [
        { id: 'r1', state: 'RELEASED', quantity: '2', unit: 'box' },
        { id: 'r2', state: 'HELD', quantity: '2', unit: 'box' },
        { id: 'r2', state: 'HELD', quantity: '2', unit: 'box' },
      ],
    );
    expect(stockEquationStrings(result)).toMatchObject({
      on_hand: '7',
      committed: '2',
      available: '5',
    });
  });

  it('BP-BLUEPRINT-0755-AC-001: Counts and variances never overwrite the ledger', () => {
    const result = deriveStockEquation(
      'box',
      [
        { bucket: 'ON_HAND', quantity: '10', unit: 'box' },
        { bucket: 'IN_TRANSIT', quantity: '3', unit: 'box' },
        { bucket: 'QUARANTINED', quantity: '1', unit: 'box' },
      ],
      [],
    );
    expect(stockEquationStrings(result)).toMatchObject({
      on_hand: '10',
      in_transit: '3',
      quarantined: '1',
      committed: '0',
    });
    expect(() =>
      deriveStockEquation(
        'box',
        [{ bucket: 'ON_HAND', quantity: '12', unit: 'kg' }],
        [],
      ),
    ).toThrow(StockEquationUnitError);
  });

  it('BP-BLUEPRINT-0756-AC-001: Approval recipe is declared per asset class', () => {
    const furniture = recipe();
    expect(approvalRecipeDigest(furniture)).toBe(
      approvalRecipeDigest(recipe({ approverActors: ['head', 'bursar'] })),
    );
    expect(approvalRecipeDigest(furniture)).not.toBe(
      approvalRecipeDigest(recipe({ safetySemantics: 'cold chain, expiry' })),
    );
  });
});
