import { AssetAccountingPolicyController } from './asset-accounting-policy.controller';
import { AssetEvidenceController } from './asset-evidence.controller';
import { AssetMaintenanceController } from './asset-maintenance.controller';
import { AssetOwnershipController } from './asset-ownership.controller';
import { AssetStockModelLedgerController } from './asset-stock-model-ledger.controller';
import { AssetStockModelController } from './asset-stock-model.controller';

/**
 * Each route forwards the authenticated actor id (never a client-supplied
 * actor) plus its params to the scoped service, and returns its result.
 */
type Case = [string, (c: any, req: any) => unknown, string, unknown[]];
const req = { user: { sub: 'actor-1' } };
const q = { page: 1 } as never;
const dto = { x: 1 } as never;
const ID = '11111111-1111-1111-1111-111111111111';

const suites: Array<[string, new (s: any) => any, Case[]]> = [
  [
    'AssetAccountingPolicyController',
    AssetAccountingPolicyController,
    [['publish', (c, r) => c.publish(r, dto), 'publish', ['actor-1', dto]]],
  ],
  [
    'AssetEvidenceController',
    AssetEvidenceController,
    [
      [
        'acquisitions',
        (c, r) => c.acquisitions(r, ID, q),
        'acquisitions',
        ['actor-1', ID, q],
      ],
      [
        'conditionHistory',
        (c, r) => c.conditionHistory(r, ID, q),
        'conditionHistory',
        ['actor-1', ID, q],
      ],
      [
        'appendCondition',
        (c, r) => c.appendCondition(r, ID, dto),
        'appendCondition',
        ['actor-1', ID, dto],
      ],
    ],
  ],
  [
    'AssetMaintenanceController',
    AssetMaintenanceController,
    [
      [
        'maintenance',
        (c, r) => c.maintenance(r, ID, q),
        'maintenance',
        ['actor-1', ID, q],
      ],
    ],
  ],
  [
    'AssetOwnershipController',
    AssetOwnershipController,
    [
      ['request', (c, r) => c.request(r, dto), 'request', ['actor-1', dto]],
      [
        'approve',
        (c, r) => c.approve(r, ID, dto),
        'approve',
        ['actor-1', ID, dto],
      ],
    ],
  ],
  [
    'AssetStockModelLedgerController',
    AssetStockModelLedgerController,
    [
      [
        'movements',
        (c, r) => c.movements(r, ID, q),
        'stockRecords',
        ['actor-1', ID, 'movements', q],
      ],
      [
        'reservations',
        (c, r) => c.reservations(r, ID, q),
        'stockRecords',
        ['actor-1', ID, 'reservations', q],
      ],
      [
        'counts',
        (c, r) => c.counts(r, ID, q),
        'stockRecords',
        ['actor-1', ID, 'counts', q],
      ],
      [
        'variances',
        (c, r) => c.variances(r, ID, q),
        'stockRecords',
        ['actor-1', ID, 'variances', q],
      ],
    ],
  ],
  [
    'AssetStockModelController',
    AssetStockModelController,
    [
      ['register', (c, r) => c.register(r, q), 'register', ['actor-1', q]],
      ['handover', (c, r) => c.handover(r, ID), 'handover', ['actor-1', ID]],
      [
        'recordOutcome',
        (c, r) => c.recordOutcome(r, ID, dto),
        'recordOutcome',
        ['actor-1', ID, dto],
      ],
      [
        'valuation',
        (c, r) => c.valuation(r, ID, { asOf: '2026-01-01' }),
        'valuation',
        ['actor-1', ID, '2026-01-01'],
      ],
      [
        'custodyHistory',
        (c, r) => c.custodyHistory(r, ID, q),
        'custodyHistory',
        ['actor-1', ID, q],
      ],
    ],
  ],
];

describe.each(suites)('%s delegation', (_name, Ctrl, cases) => {
  it.each(cases)(
    '%s forwards actor and params',
    async (_m, call, svcMethod, args) => {
      const service = {
        [svcMethod]: jest.fn().mockResolvedValue({ result: svcMethod }),
      };
      const ctrl = new Ctrl(service);
      await expect(call(ctrl, req)).resolves.toEqual({ result: svcMethod });
      expect(service[svcMethod]).toHaveBeenCalledWith(...args);
    },
  );

  it('propagates a service denial', async () => {
    const [, call, svcMethod] = cases[0];
    const service = {
      [svcMethod]: jest
        .fn()
        .mockRejectedValue(new Error('ASSET.SCOPE.LEAF_GRANT_REQUIRED')),
    };
    await expect(call(new Ctrl(service), req)).rejects.toThrow(
      'ASSET.SCOPE.LEAF_GRANT_REQUIRED',
    );
  });
});
