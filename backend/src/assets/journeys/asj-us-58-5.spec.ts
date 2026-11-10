import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { partitionByCurrency, registerState } from './asj-reports.helper';
import { assertClassActivatedFor } from './asj-class-activation.helper';

describe('US-58.5 report exact cohorts and require real operating inputs', () => {
  it('a school with a disposed asset and two currencies gets rows for both states and per-currency totals', () => {
    expect([registerState('disposed', false), registerState('in_use', false)]).toEqual(['DISPOSED', 'ACTIVE']);
    const { partitions } = partitionByCurrency([
      { purchase_currency: 'GHS', _count: { _all: 1 }, _sum: { purchase_price: new Prisma.Decimal('10') } },
      { purchase_currency: 'NGN', _count: { _all: 1 }, _sum: { purchase_price: new Prisma.Decimal('10') } },
    ]);
    expect(partitions.map((p) => p.currency)).toEqual(['GHS', 'NGN']);
    expect(partitions).not.toContainEqual(expect.objectContaining({ recordedCost: '20.0000' }));
  });

  it('activating a class without scanner inputs blocks the dependent operation', () => {
    expect(() => assertClassActivatedFor({ device_network: 'lan' }, 'scan')).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_CLASS_INPUTS_MISSING }),
    );
  });
});
