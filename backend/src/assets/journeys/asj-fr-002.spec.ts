import { Prisma } from '@prisma/client';
import {
  assertUnitMatches,
  planReceiptLines,
  resolveDuplicateDelivery,
} from './asj-acquisition.helper';
import { ErrorCode } from '../../common/errors/error-codes';

const d = (v: string) => new Prisma.Decimal(v);

describe('FR-002 receipts record exact accepted and refused quantities', () => {
  it('records a partial delivery as accepted only', () => {
    const lines = planReceiptLines({
      committed: d('10'),
      previouslyAccepted: d('0'),
      delivered: d('4'),
      refused: d('0'),
      excessPolicy: 'REFUSE',
    });
    expect(lines).toEqual([
      { kind: 'ACCEPTED', quantity: d('4'), reason: null },
    ]);
  });

  it('records refused quantities with a reason', () => {
    const lines = planReceiptLines({
      committed: d('10'),
      previouslyAccepted: d('0'),
      delivered: d('5'),
      refused: d('2'),
      refusalReason: 'DAMAGED',
      excessPolicy: 'REFUSE',
    });
    expect(lines.map((l) => [l.kind, l.quantity.toString()])).toEqual([
      ['REFUSED', '2'],
      ['ACCEPTED', '3'],
    ]);
  });

  it('refuses excess by default and never alters the commitment', () => {
    const lines = planReceiptLines({
      committed: d('10'),
      previouslyAccepted: d('8'),
      delivered: d('5'),
      refused: d('0'),
      excessPolicy: 'REFUSE',
    });
    expect(lines.map((l) => [l.kind, l.quantity.toString()])).toEqual([
      ['ACCEPTED', '2'],
      ['REFUSED', '3'],
    ]);
  });

  it('accepts excess only with a reason when policy says so', () => {
    expect(() =>
      planReceiptLines({
        committed: d('1'),
        previouslyAccepted: d('1'),
        delivered: d('1'),
        refused: d('0'),
        excessPolicy: 'ACCEPT_EXCESS',
      }),
    ).toThrow();
    const lines = planReceiptLines({
      committed: d('1'),
      previouslyAccepted: d('1'),
      delivered: d('1'),
      refused: d('0'),
      excessPolicy: 'ACCEPT_EXCESS',
      excessReason: 'donated spare',
    });
    expect(lines[0].kind).toBe('ACCEPTED_EXCESS');
  });

  it('returns the same receipt for a duplicate delivery note', () => {
    expect(
      resolveDuplicateDelivery({ id: 'r1', request_digest: 'x' }, 'x'),
    ).toEqual({
      replayOf: 'r1',
    });
  });

  it('refuses the same delivery reference with a different quantity, naming the first receipt', () => {
    expect(() =>
      resolveDuplicateDelivery({ id: 'r1', request_digest: 'x' }, 'y'),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_RECEIPT_CONFLICT }),
    );
  });

  it('rejects unit mixing', () => {
    expect(() => assertUnitMatches('box', 'piece')).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_UNIT_MISMATCH }),
    );
  });
});
