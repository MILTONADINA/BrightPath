jest.mock('./provider-operation-store.helper', () => ({
  transitionOperation: jest.fn(async () => true),
  auditOperation: jest.fn(),
  loadExactDecisions: jest.fn(),
}));
jest.mock('./provider-operation-records.helper', () => ({
  recordOperationRecordStatus: jest.fn(),
}));
import { ErrorCode } from '../common/errors/error-codes';
import { applyProviderResult } from './provider-operation-dispatch.helper';

const intent = {
  id: 'i1',
  state: 'AWAITING_PROVIDER',
  operation: 'PAYOUT',
  account_ref: 'acct',
  currency: 'KES',
  tenant_id: 'tenant-1',
  organization_id: 'sch',
};
const effect = { id: 'e1' };

function deps() {
  const prisma = {
    $transaction: jest.fn(async (cb: (tx: object) => unknown) =>
      cb({
        provider_operation_reservations: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      }),
    ),
  };
  return { prisma, adapter: {}, encryption: {} };
}

describe('provider result terminal branches', () => {
  it('fails a throttled dispatch and tells the caller to retry with a new intent', async () => {
    await expect(
      applyProviderResult(
        deps() as never,
        intent as never,
        effect as never,
        {
          outcome: 'THROTTLED',
          providerRef: null,
          accountRef: null,
          currency: null,
        },
        'actor',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROVIDER_THROTTLED });
  });

  it('fails a result the provider never sent', async () => {
    const out = await applyProviderResult(
      deps() as never,
      intent as never,
      effect as never,
      {
        outcome: 'NOT_SENT',
        providerRef: null,
        accountRef: null,
        currency: null,
      },
      'actor',
    );
    expect(out).toEqual({ hostedEntryRef: null });
  });

  it('keeps the prior state when a query result is neither success nor failure', async () => {
    const out = await applyProviderResult(
      deps() as never,
      intent as never,
      effect as never,
      {
        outcome: 'ACCEPTED',
        providerRef: null,
        accountRef: null,
        currency: null,
      },
      'actor',
      'query',
    );
    expect(out).toEqual({ hostedEntryRef: null });
  });
});
