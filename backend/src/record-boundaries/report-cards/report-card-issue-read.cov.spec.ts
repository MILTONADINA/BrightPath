import { RecordBoundariesReportCardIssueReadService } from './report-card-issue-read.service';
import * as run from './report-card-issue-run.helper';
import * as write from './report-card-issue-write.helper';
import * as view from './report-card-issue-view.helper';

jest.mock('../record-boundary-common.helper', () => ({
  ...jest.requireActual('../record-boundary-common.helper'),
  withRecordSchema: (_m: string, work: () => Promise<unknown>) => work(),
}));
jest.mock('./report-card-issue-run.helper');
jest.mock('./report-card-issue-write.helper');
jest.mock('./report-card-issue-view.helper', () => ({
  ...jest.requireActual('./report-card-issue-view.helper'),
  toReportCardIssueView: jest.fn(),
}));

const T = 't';
const O = 'o';
const callerScope = { tenantWide: false, organizationIds: [O] } as never;

const mk = () => {
  const prisma = {
    report_card_issues: { findFirst: jest.fn(), findMany: jest.fn() },
    report_card_issue_deliveries: { findMany: jest.fn() },
  };
  return {
    prisma,
    svc: new RecordBoundariesReportCardIssueReadService(prisma as never),
  };
};
const del = (issue_id: string, n: number) => ({
  issue_id,
  channel: 'email',
  state: 's',
  failure_code: null,
  recorded_at: new Date(n),
});

beforeEach(() => {
  jest.resetAllMocks();
  (view.toReportCardIssueView as jest.Mock).mockImplementation(
    (row, next, deliveries) => ({ id: row.id, next, deliveries }),
  );
});

describe('get', () => {
  it('404s for an absent issue or one in another school', async () => {
    const { prisma, svc } = mk();
    prisma.report_card_issues.findFirst.mockResolvedValue(null);
    await expect(svc.get(T, callerScope, 'i1')).rejects.toThrow();
    prisma.report_card_issues.findFirst.mockResolvedValue({
      id: 'i1',
      organization_id: 'other',
    });
    await expect(svc.get(T, callerScope, 'i1')).rejects.toThrow();
    expect(prisma.report_card_issues.findFirst.mock.calls[0][0].where).toEqual({
      id: 'i1',
      tenant_id: T,
    });
  });

  it('returns the issue with successor and capped deliveries', async () => {
    const { prisma, svc } = mk();
    prisma.report_card_issues.findFirst.mockResolvedValue({
      id: 'i1',
      organization_id: O,
    });
    (write.successorOf as jest.Mock).mockResolvedValue('i2');
    prisma.report_card_issue_deliveries.findMany.mockResolvedValue(
      Array.from({ length: view.REPORT_CARD_DELIVERY_MAX + 2 }, (_, n) =>
        del('i1', n),
      ),
    );
    const res = (await svc.get(T, callerScope, 'i1')) as unknown as {
      next: string;
      deliveries: unknown[];
    };
    expect(res.next).toBe('i2');
    expect(res.deliveries).toHaveLength(view.REPORT_CARD_DELIVERY_MAX);
    expect(
      prisma.report_card_issue_deliveries.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      organization_id: O,
      issue_id: { in: ['i1'] },
    });
  });

  it('falls back to no deliveries', async () => {
    const { prisma, svc } = mk();
    prisma.report_card_issues.findFirst.mockResolvedValue({
      id: 'i1',
      organization_id: O,
    });
    (write.successorOf as jest.Mock).mockResolvedValue(null);
    prisma.report_card_issue_deliveries.findMany.mockResolvedValue([]);
    const res = (await svc.get(T, callerScope, 'i1')) as unknown as {
      deliveries: unknown[];
    };
    expect(res.deliveries).toEqual([]);
  });
});

describe('list', () => {
  const scope = { tenantId: T, organizationId: O };

  it('pages with lineage and deliveries, scoped to tenant, school and learner', async () => {
    const { prisma, svc } = mk();
    (run.resolveLearnerScope as jest.Mock).mockResolvedValue(scope);
    prisma.report_card_issues.findMany
      .mockResolvedValueOnce([{ id: 'a' }, { id: 'b' }])
      .mockResolvedValueOnce([{ id: 'c', supersedes_id: 'a' }]);
    prisma.report_card_issue_deliveries.findMany.mockResolvedValue([
      del('a', 1),
    ]);
    const res = await svc.list(T, callerScope, {
      student_id: 's',
      term_id: 'tm',
      cursor: 'c0',
      limit: 1,
    } as never);
    expect(res.next_cursor).toBe('a');
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({ id: 'a', next: 'c', document: null });
    expect(prisma.report_card_issues.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: T,
        organization_id: O,
        student_id: 's',
        term_id: 'tm',
        id: { gt: 'c0' },
      },
      take: 2,
    });
  });

  it('returns an empty last page without deliveries lookups', async () => {
    const { prisma, svc } = mk();
    (run.resolveLearnerScope as jest.Mock).mockResolvedValue(scope);
    prisma.report_card_issues.findMany.mockResolvedValue([]);
    const res = await svc.list(T, callerScope, { student_id: 's' } as never);
    expect(res).toEqual({
      items: [],
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
    });
    expect(prisma.report_card_issue_deliveries.findMany).not.toHaveBeenCalled();
    expect(prisma.report_card_issues.findMany.mock.calls[0][0].take).toBe(21);
  });

  it('shows items with no successor or deliveries', async () => {
    const { prisma, svc } = mk();
    (run.resolveLearnerScope as jest.Mock).mockResolvedValue(scope);
    prisma.report_card_issues.findMany
      .mockResolvedValueOnce([{ id: 'a' }])
      .mockResolvedValueOnce([]);
    prisma.report_card_issue_deliveries.findMany.mockResolvedValue([]);
    const res = await svc.list(T, callerScope, { student_id: 's' } as never);
    expect(res.items[0]).toMatchObject({ next: null, deliveries: [] });
    expect(res.next_cursor).toBeNull();
  });
});
