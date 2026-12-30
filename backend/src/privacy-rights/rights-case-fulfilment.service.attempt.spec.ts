import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';
import { loadScopedCase } from './privacy-rights-scope.helper';

jest.mock('./privacy-rights-scope.helper', () => ({
  ...jest.requireActual('./privacy-rights-scope.helper'),
  loadScopedCase: jest.fn(),
}));

const actor = {
  tenantId: 't1',
  userId: 'u1',
  scope: { tenantWide: false, organizationIds: ['s1'] },
};
const dto = (over: Record<string, unknown> = {}) =>
  ({ attempt_id: 'a1', outcome: 'DONE', ...over }) as never;
const item = (over: Record<string, unknown> = {}) => ({
  id: 'wi1',
  state: 'PENDING',
  retries: 0,
  attempt_ids: [],
  ...over,
});

function setup(found: unknown) {
  const tx = {
    rights_work_items: {
      findFirst: jest.fn().mockResolvedValue(found),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, svc: new RightsCaseFulfilmentService(prisma as never) };
}

beforeEach(() => {
  jest.clearAllMocks();
  (loadScopedCase as jest.Mock).mockResolvedValue({ id: 'case1' });
});

describe('RightsCaseFulfilmentService.recordAttempt', () => {
  it('checks the case scope first, then the work item of that store in the tenant', async () => {
    const { tx, svc } = setup(item());
    await svc.recordAttempt(actor, 'case1', 'SEARCH_INDEX' as never, dto());
    expect(loadScopedCase).toHaveBeenCalledWith(tx, actor, 'case1');
    expect(tx.rights_work_items.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      case_id: 'case1',
      store: 'SEARCH_INDEX',
    });
  });

  it('a store with no work item is the non-disclosing not-found and writes nothing', async () => {
    const { tx, svc } = setup(null);
    await expect(
      svc.recordAttempt(actor, 'case1', 'X' as never, dto()),
    ).rejects.toMatchObject({ code: expect.stringContaining('UNRESOLVED') });
    expect(tx.rights_work_items.updateMany).not.toHaveBeenCalled();
  });

  it('records a new attempt by compare-and-set on state and retries, and audits state only', async () => {
    const { tx, svc } = setup(
      item({ state: 'FAILED', retries: 1, attempt_ids: ['old'] }),
    );
    await expect(
      svc.recordAttempt(actor, 'case1', 'BACKUP' as never, dto()),
    ).resolves.toEqual({
      store: 'BACKUP',
      state: 'DONE',
      retries: 2,
      changed: true,
    });
    expect(tx.rights_work_items.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        id: 'wi1',
        tenant_id: 't1',
        case_id: 'case1',
        state: 'FAILED',
        retries: 1,
      },
      data: { state: 'DONE', retries: 2, attempt_ids: ['old', 'a1'] },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'privacy.rights_work_item.attempted',
      resource_id: 'case1',
      changes: { store: 'BACKUP', state: 'DONE' },
    });
  });

  it('a replayed attempt changes and audits nothing', async () => {
    const { tx, svc } = setup(
      item({ state: 'FAILED', retries: 1, attempt_ids: ['a1'] }),
    );
    await expect(
      svc.recordAttempt(actor, 'case1', 'BACKUP' as never, dto()),
    ).resolves.toEqual({
      store: 'BACKUP',
      state: 'FAILED',
      retries: 1,
      changed: false,
    });
    expect(tx.rights_work_items.updateMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('a terminal item stays terminal', async () => {
    const { tx, svc } = setup(item({ state: 'DONE' }));
    await expect(
      svc.recordAttempt(
        actor,
        'case1',
        'BACKUP' as never,
        dto({ outcome: 'FAILED' }),
      ),
    ).resolves.toMatchObject({ state: 'DONE', changed: false });
    expect(tx.rights_work_items.updateMany).not.toHaveBeenCalled();
  });

  it('a lost compare-and-set is a stale version and is not audited', async () => {
    const { tx, svc } = setup(item());
    tx.rights_work_items.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      svc.recordAttempt(actor, 'case1', 'BACKUP' as never, dto()),
    ).rejects.toBeDefined();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
