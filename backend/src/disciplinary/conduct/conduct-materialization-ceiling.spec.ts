import { PayloadTooLargeException } from '@nestjs/common';
import { loadChain } from './conduct-evidence-custody.helper';
import { assertHearingReceiptsBind } from './conduct-hearing-receipt.gate';

/**
 * INV-TRUTH-006: the custody-chain and hearing-receipt pagers read every page,
 * so each carries the shared 200,000-row throwing ceiling. A set one page past
 * the ceiling must fail closed with 413 before that page is materialised,
 * never be answered whole from memory and never from a truncated set.
 */
const CEILING = 200_000;
const PAGE = 100;

/** A stored set exactly one page larger than the ceiling. */
function pastCeiling<T>(row: (n: number) => T) {
  return jest.fn(async (args: { skip: number; take: number }) =>
    Array.from(
      { length: Math.max(0, Math.min(args.take, CEILING + PAGE - args.skip)) },
      (_, i) => row(args.skip + i),
    ),
  );
}

describe('conduct exhaustive reads stop at the materialisation ceiling', () => {
  it('loadChain refuses a custody chain past the ceiling after exactly ceiling rows', async () => {
    const findMany = pastCeiling((n) => ({
      seq: n + 1,
      kind: 'collected',
      object_digest: 'd',
      custodian_id: 'c',
      chain_digest: 'x',
      created_at: new Date('2026-11-10T00:00:00Z'),
    }));
    const prisma = {
      conduct_custody_events: { findMany },
    } as never;

    await expect(loadChain(prisma, 'tenant-1', 'evidence-1')).rejects.toThrow(
      PayloadTooLargeException,
    );
    expect(findMany).toHaveBeenCalledTimes(CEILING / PAGE + 1);
    expect(findMany.mock.calls.at(-1)?.[0]).toMatchObject({ skip: CEILING });
  });

  it('assertHearingReceiptsBind refuses a receipt set past the ceiling', async () => {
    const findMany = pastCeiling(() => ({
      receipt_kind: 'NOTICE',
      party_role: null,
      accessible: true,
      delivered_on: new Date('2026-11-01T00:00:00Z'),
    }));
    const prisma = {
      conduct_hearing_receipts: { findMany },
    } as never;

    await expect(
      assertHearingReceiptsBind(
        prisma,
        'tenant-1',
        'hearing-1',
        new Date('2026-11-20T00:00:00Z'),
      ),
    ).rejects.toThrow(PayloadTooLargeException);
    expect(findMany).toHaveBeenCalledTimes(CEILING / PAGE + 1);
  });
});
