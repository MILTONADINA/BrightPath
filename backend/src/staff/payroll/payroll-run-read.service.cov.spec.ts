import { PayrollRunReadService } from './payroll-run-read.service';
import { findVisibleRun } from './payroll-run-context';
import { summarizeRun } from './payroll-run-view';

jest.mock('./payroll-run-context', () => {
  const actual = jest.requireActual('./payroll-run-context');
  return { ...actual, requireEnabled: jest.fn(), findVisibleRun: jest.fn() };
});
jest.mock('./payroll-run-view', () => ({
  summarizeRun: jest.fn(() => ({ id: 'run-1', status: 'APPROVED' })),
}));

const actor = {
  tenantId: 'tenant-a',
  principalId: 'user-1',
  organizationScope: { tenantWide: false, organizationIds: ['org-1', 'org-2'] },
  stepUpAt: '2026-11-18T00:00:00.000Z',
};

describe('PayrollRunReadService', () => {
  const store = { repository: { listRuns: jest.fn() } };
  const service = new PayrollRunReadService(
    store as never,
    {
      current: () => ({ payrollEnabled: true, approvedProfileRef: 'p' }),
    } as never,
  );

  it('filters the list to one school and returns an empty page outside scope', async () => {
    store.repository.listRuns.mockResolvedValue([
      { id: 'b', seq: 2n },
      { id: 'a', seq: 1n },
    ]);
    const page = await service.list(actor, {
      organizationId: 'org-2',
      limit: 1,
    });
    expect(store.repository.listRuns).toHaveBeenCalledWith(
      { tenantId: 'tenant-a', organizationIds: ['org-2'] },
      { before: null, limit: 2 },
    );
    expect(page.items).toEqual([{ id: 'b' }]);
    expect(page.nextCursor).toEqual(expect.any(String));
    const emptyActor = {
      ...actor,
      organizationScope: { tenantWide: false, organizationIds: [] },
    };
    await expect(service.list(emptyActor, {})).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
  });

  it('returns detail without a correction version list', async () => {
    (findVisibleRun as jest.Mock).mockResolvedValue({
      id: 'run-1',
      organizationId: 'org-1',
      snapshot: {
        periodStart: '2026-01-01',
        periodEnd: '2026-01-31',
        parentRunId: null,
      },
      currency: 'ZAR',
      approvals: [],
      exports: [
        {
          exportId: 'e1',
          purpose: 'BANK',
          contentDigest: 'd',
          employeeCount: 1,
        },
      ],
      ledgers: [{ id: 'i' }],
      calculation: null,
    });
    const detail = await service.get(actor, 'run-1');
    expect(summarizeRun).toHaveBeenCalled();
    expect(detail.correctionVersionCount).toBe(0);
    expect(detail.instructionCount).toBe(1);
    expect(detail.exports[0].exportId).toBe('e1');
    expect(detail.approvalCurrent).toBe(false);
  });
});
