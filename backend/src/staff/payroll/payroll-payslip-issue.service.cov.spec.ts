import { NotFoundException } from '@nestjs/common';
import { PayrollPayslipIssueService } from './payroll-payslip-issue.service';
import { payslipFor } from './payroll-documents';
import {
  findVisibleRun,
  hasCurrentApproval,
  payrollReadScope,
  runRef,
} from './payroll-run-context';

jest.mock('./payroll-documents', () => ({ payslipFor: jest.fn() }));
jest.mock('./payroll-run-context', () => {
  const actual = jest.requireActual('./payroll-run-context');
  return {
    ...actual,
    requireEnabled: jest.fn(),
    requireFreshStepUp: jest.fn(),
    findVisibleRun: jest.fn(),
    hasCurrentApproval: jest.fn(),
    payrollReadScope: jest.fn(),
    runRef: jest.fn(),
  };
});

const actor = {
  tenantId: 'tenant-a',
  principalId: 'user-1',
  organizationScope: { tenantWide: false, organizationIds: ['org-1'] },
  stepUpAt: '2026-11-18T00:00:00.000Z',
};

describe('PayrollPayslipIssueService', () => {
  const profiles = {
    current: () => ({ payrollEnabled: true, approvedProfileRef: 'p' }),
  };
  const store = {
    payslips: {
      issue: jest.fn(),
      find: jest.fn(),
      listOwn: jest.fn(),
    },
    repository: { recordRead: jest.fn(), currentApprovalKeys: jest.fn() },
  };
  const authority = { capabilitiesOf: jest.fn() };
  const service = new PayrollPayslipIssueService(
    store as never,
    profiles as never,
    authority as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    (payrollReadScope as jest.Mock).mockReturnValue({
      tenantId: 'tenant-a',
      organizationIds: ['org-1'],
    });
  });

  it('issues slips and counts only fresh records', async () => {
    authority.capabilitiesOf.mockResolvedValue(['payroll.export']);
    (runRef as jest.Mock).mockReturnValue({
      id: 'run-1',
      version: 1,
      cohortDigest: 'c',
      calculationDigest: 'd',
    });
    (hasCurrentApproval as jest.Mock).mockReturnValue(true);
    (payslipFor as jest.Mock).mockReturnValue({
      employeeId: 'emp-1',
      lines: [],
    });
    (findVisibleRun as jest.Mock).mockResolvedValue({
      id: 'run-1',
      status: 'APPROVED',
      currency: 'ZAR',
      calculation: { lines: [], contentDigest: 'd' },
      members: [{ employeeId: 'emp-1', userId: 'user-2' }],
    });
    store.payslips.issue.mockResolvedValue([
      {
        payslipId: 'p1',
        employeeId: 'emp-1',
        contentDigest: 'h',
        replay: false,
      },
      {
        payslipId: 'p2',
        employeeId: 'emp-1',
        contentDigest: 'h',
        replay: true,
      },
    ]);
    const result = await service.issue(actor, 'run-1', {
      intentId: 'intent-1',
    });
    expect(result.issued).toBe(1);
    expect(result.payslips).toHaveLength(2);
  });

  it('refuses a missing export capability and a slip that cannot be built', async () => {
    authority.capabilitiesOf.mockResolvedValue([]);
    (findVisibleRun as jest.Mock).mockResolvedValue({
      id: 'run-1',
      members: [],
    });
    await expect(
      service.issue(actor, 'run-1', { intentId: 'intent-1' }),
    ).rejects.toMatchObject({
      status: 403,
    });
    authority.capabilitiesOf.mockResolvedValue(['payroll.export']);
    (runRef as jest.Mock).mockReturnValue(null);
    await expect(
      service.issue(actor, 'run-1', { intentId: 'intent-1' }),
    ).rejects.toBeDefined();
    (runRef as jest.Mock).mockReturnValue({
      id: 'run-1',
      version: 1,
      cohortDigest: 'c',
      calculationDigest: 'd',
    });
    (hasCurrentApproval as jest.Mock).mockReturnValue(true);
    (payslipFor as jest.Mock).mockReturnValue(null);
    (findVisibleRun as jest.Mock).mockResolvedValue({
      id: 'run-1',
      status: 'APPROVED',
      currency: 'ZAR',
      calculation: { lines: [] },
      members: [{ employeeId: 'emp-1', userId: null }],
    });
    await expect(
      service.issue(actor, 'run-1', { intentId: 'intent-1' }),
    ).rejects.toBeDefined();
  });

  it('reads a self payslip and hides a stale one', async () => {
    store.payslips.find.mockResolvedValueOnce(null);
    await expect(service.read(actor, 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    store.payslips.find.mockResolvedValue({
      record: { runId: 'run-1', userId: 'user-1', calculationDigest: 'd' },
      document: { employeeId: 'emp-1' },
    });
    (findVisibleRun as jest.Mock).mockResolvedValue({
      id: 'run-1',
      calculation: { contentDigest: 'd' },
    });
    (hasCurrentApproval as jest.Mock).mockReturnValue(true);
    authority.capabilitiesOf.mockResolvedValue([]);
    await expect(service.read(actor, 'slip-1')).resolves.toMatchObject({
      payslipId: 'slip-1',
      employeeId: 'emp-1',
    });
    expect(store.repository.recordRead).toHaveBeenCalled();
    (hasCurrentApproval as jest.Mock).mockReturnValue(false);
    store.payslips.find.mockResolvedValue({
      record: { runId: 'run-1', userId: 'other', calculationDigest: 'd' },
      document: {},
    });
    await expect(service.read(actor, 'slip-2')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('lists only currently approved own payslips', async () => {
    (payrollReadScope as jest.Mock).mockReturnValueOnce({
      tenantId: 'tenant-a',
      organizationIds: [],
    });
    await expect(service.listMine(actor, {})).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
    (payrollReadScope as jest.Mock).mockReturnValue({
      tenantId: 'tenant-a',
      organizationIds: ['org-1'],
    });
    store.payslips.listOwn.mockResolvedValue([
      { runId: 'run-1', calculationDigest: 'd', seq: 2n, payslipId: 'p1' },
      { runId: 'run-2', calculationDigest: 'old', seq: 1n, payslipId: 'p2' },
    ]);
    store.repository.currentApprovalKeys.mockResolvedValue(
      new Set(['run-1|d']),
    );
    const page = await service.listMine(actor, { limit: 1 });
    expect(page.items).toEqual([
      { runId: 'run-1', calculationDigest: 'd', payslipId: 'p1' },
    ]);
  });
});
