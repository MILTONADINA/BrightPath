import { RecordBoundaryWriteoffService } from './finance-writeoff.service';
import { assertWriteoffProfileApproved } from './finance-writeoff-policy.helper';
import {
  approveWriteoff,
  listWriteoffs,
  prepareWriteoff,
  scopedWriteoff,
  writeoffView,
} from './finance-writeoff-write.helper';

jest.mock('../record-boundary-common.helper', () => ({
  ...jest.requireActual('../record-boundary-common.helper'),
  withRecordSchema: (_m: string, work: () => Promise<unknown>) => work(),
}));
jest.mock('./finance-writeoff-policy.helper');
jest.mock('./finance-writeoff-write.helper', () => ({
  WRITEOFFS_MIGRATION: 'm.sql',
  prepareWriteoff: jest.fn(),
  approveWriteoff: jest.fn(),
  listWriteoffs: jest.fn(),
  scopedWriteoff: jest.fn(),
  writeoffView: jest.fn(),
}));

const scope = { tenantWide: false, organizationIds: ['s-1'] } as never;
const tx = { finance_writeoff_approvals: { findFirst: jest.fn() } };

function setup() {
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { prisma, svc: new RecordBoundaryWriteoffService(prisma as never) };
}

const refusal = new Error('profile off');

describe('RecordBoundaryWriteoffService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (assertWriteoffProfileApproved as jest.Mock).mockImplementation(
      () => undefined,
    );
  });

  it.each([
    [
      'prepare',
      (s: RecordBoundaryWriteoffService) =>
        s.prepare('a', 't', scope, {} as never),
    ],
    [
      'approve',
      (s: RecordBoundaryWriteoffService) =>
        s.approve('a', 't', scope, 'w', {} as never),
    ],
    ['get', (s: RecordBoundaryWriteoffService) => s.get('t', scope, 'w')],
    [
      'list',
      (s: RecordBoundaryWriteoffService) => s.list('t', scope, {} as never),
    ],
  ])('%s is refused by the profile before any transaction', (_n, call) => {
    (assertWriteoffProfileApproved as jest.Mock).mockImplementation(() => {
      throw refusal;
    });
    const { svc, prisma } = setup();
    expect(() => call(svc)).toThrow(refusal);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('prepare runs under a serializable transaction with the caller scope', async () => {
    (prepareWriteoff as jest.Mock).mockResolvedValue({ id: 'w' });
    const { svc, prisma } = setup();
    const dto = { invoice_id: 'i' } as never;
    expect(await svc.prepare('actor', 'ten', scope, dto)).toEqual({ id: 'w' });
    expect(prepareWriteoff).toHaveBeenCalledWith(
      tx,
      'actor',
      'ten',
      scope,
      dto,
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'Serializable' }),
    );
  });

  it('approve passes the writeoff id and a distinct approving actor', async () => {
    (approveWriteoff as jest.Mock).mockResolvedValue({ id: 'w' });
    const { svc, prisma } = setup();
    const dto = {} as never;
    await svc.approve('approver', 'ten', scope, 'w-9', dto);
    expect(approveWriteoff).toHaveBeenCalledWith(
      tx,
      'approver',
      'ten',
      scope,
      'w-9',
      dto,
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'Serializable' }),
    );
  });

  it('get reads the approval within the same tenant and school as the row', async () => {
    const row = { id: 'w-1', organization_id: 's-1' };
    (scopedWriteoff as jest.Mock).mockResolvedValue(row);
    tx.finance_writeoff_approvals.findFirst.mockResolvedValue({
      approved_by: 'x',
    });
    (writeoffView as jest.Mock).mockReturnValue({ view: true });
    const { svc } = setup();
    expect(await svc.get('ten', scope, 'w-1')).toEqual({ view: true });
    expect(scopedWriteoff).toHaveBeenCalledWith(tx, 'ten', scope, {
      id: 'w-1',
    });
    expect(tx.finance_writeoff_approvals.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'ten', organization_id: 's-1', writeoff_id: 'w-1' },
      select: { approved_by: true, approved_at: true },
    });
    expect(writeoffView).toHaveBeenCalledWith(row, { approved_by: 'x' });
  });

  it('list defaults the page to 25 and caps it at 100', async () => {
    (listWriteoffs as jest.Mock).mockResolvedValue({ items: [] });
    const { svc } = setup();
    await svc.list('ten', scope, { invoice_id: 'i', after: 'c' } as never);
    expect(listWriteoffs).toHaveBeenLastCalledWith(
      tx,
      'ten',
      scope,
      'i',
      'c',
      25,
    );
    await svc.list('ten', scope, { limit: 5000 } as never);
    expect(listWriteoffs).toHaveBeenLastCalledWith(
      tx,
      'ten',
      scope,
      undefined,
      undefined,
      100,
    );
  });
});
