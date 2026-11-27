import { RecordBoundaryStatementReceiptService } from './statement-receipt.service';
import { assertStatementReceiptProfileApproved } from './statement-receipt-settlement.helper';
import {
  deliverReceipt,
  retrieveDeliveredReceipt,
} from './statement-receipt-delivery.helper';
import {
  correctReceipt,
  issueReceipt,
  receiptView,
  scopedReceipt,
} from './statement-receipt-write.helper';

jest.mock('../record-boundary-common.helper', () => ({
  ...jest.requireActual('../record-boundary-common.helper'),
  withRecordSchema: (_m: string, work: () => Promise<unknown>) => work(),
}));
jest.mock('./statement-receipt-settlement.helper', () => ({
  NO_APPROVED_SETTLEMENT_EVIDENCE: { read: jest.fn() },
  assertStatementReceiptProfileApproved: jest.fn(),
}));
jest.mock('./statement-receipt-delivery.helper', () => ({
  deliverReceipt: jest.fn(),
  retrieveDeliveredReceipt: jest.fn(),
}));
jest.mock('./statement-receipt-write.helper', () => ({
  RECEIPTS_MIGRATION: 'm.sql',
  correctReceipt: jest.fn(),
  issueReceipt: jest.fn(),
  receiptView: jest.fn(),
  scopedReceipt: jest.fn(),
}));

const scope = { tenantWide: false, organizationIds: ['s-1'] } as never;
const tx = {};
const SER = expect.objectContaining({ isolationLevel: 'Serializable' });

function setup() {
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return {
    prisma,
    svc: new RecordBoundaryStatementReceiptService(prisma as never),
  };
}
const refusal = new Error('profile off');
const evidence = jest.requireMock(
  './statement-receipt-settlement.helper',
).NO_APPROVED_SETTLEMENT_EVIDENCE;

describe('RecordBoundaryStatementReceiptService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (assertStatementReceiptProfileApproved as jest.Mock).mockImplementation(
      () => undefined,
    );
  });

  it.each([
    [
      'issue',
      (s: RecordBoundaryStatementReceiptService) =>
        s.issue('a', 't', scope, {} as never),
    ],
    [
      'correct',
      (s: RecordBoundaryStatementReceiptService) =>
        s.correct('a', 't', scope, 'r', {} as never),
    ],
    [
      'deliver',
      (s: RecordBoundaryStatementReceiptService) =>
        s.deliver('a', 't', scope, 'r', {} as never),
    ],
  ])('%s is refused by the release profile before any read', (_n, call) => {
    (assertStatementReceiptProfileApproved as jest.Mock).mockImplementation(
      () => {
        throw refusal;
      },
    );
    const { svc, prisma } = setup();
    expect(() => call(svc)).toThrow(refusal);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('issue binds the fail-closed settlement evidence reader', async () => {
    (issueReceipt as jest.Mock).mockResolvedValue({ id: 'r' });
    const { svc, prisma } = setup();
    const dto = {} as never;
    expect(await svc.issue('actor', 'ten', scope, dto)).toEqual({ id: 'r' });
    expect(issueReceipt).toHaveBeenCalledWith(
      tx,
      'actor',
      'ten',
      scope,
      dto,
      evidence,
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), SER);
  });

  it('correct targets the receipt id under the same evidence reader', async () => {
    (correctReceipt as jest.Mock).mockResolvedValue({ id: 'r2' });
    const { svc, prisma } = setup();
    const dto = {} as never;
    await svc.correct('actor', 'ten', scope, 'r-1', dto);
    expect(correctReceipt).toHaveBeenCalledWith(
      tx,
      'actor',
      'ten',
      scope,
      'r-1',
      dto,
      evidence,
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), SER);
  });

  it('deliver runs serializably for the actor, tenant and receipt', async () => {
    (deliverReceipt as jest.Mock).mockResolvedValue({ id: 'd' });
    const { svc, prisma } = setup();
    const dto = {} as never;
    expect(await svc.deliver('actor', 'ten', scope, 'r-1', dto)).toEqual({
      id: 'd',
    });
    expect(deliverReceipt).toHaveBeenCalledWith(
      tx,
      'actor',
      'ten',
      scope,
      'r-1',
      dto,
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), SER);
  });

  it('get proves tenant and school scope on the receipt before rendering', async () => {
    const row = { id: 'r-1' };
    (scopedReceipt as jest.Mock).mockResolvedValue(row);
    (receiptView as jest.Mock).mockReturnValue({ view: 1 });
    const { svc } = setup();
    expect(await svc.get('ten', scope, 'r-1')).toEqual({ view: 1 });
    expect(scopedReceipt).toHaveBeenCalledWith(tx, 'ten', scope, { id: 'r-1' });
    expect(receiptView).toHaveBeenCalledWith(tx, row);
  });

  it('get does not render when the scoped lookup refuses', async () => {
    (scopedReceipt as jest.Mock).mockRejectedValue(new Error('404'));
    const { svc } = setup();
    await expect(svc.get('ten', scope, 'r-1')).rejects.toThrow('404');
    expect(receiptView).not.toHaveBeenCalled();
  });

  it('getDelivered re-proves the recipient through the delivery helper', async () => {
    (retrieveDeliveredReceipt as jest.Mock).mockResolvedValue({ id: 'r' });
    const { svc } = setup();
    expect(await svc.getDelivered('payer', 'ten', 'del-1')).toEqual({
      id: 'r',
    });
    expect(retrieveDeliveredReceipt).toHaveBeenCalledWith(
      tx,
      'payer',
      'ten',
      'del-1',
    );
  });
});
