import { Prisma } from '@prisma/client';
import { CounselingCaseReassignService } from './counseling-case-reassign.service';
import * as access from './counseling-case-access.helper';
import * as open from './counseling-case-open.helper';
import * as plan from './counseling-support-plan.helper';
import {
  intentConflict,
  versionConflict,
} from './counseling-case-notes.helper';

jest.mock('./counseling-case-access.helper', () => ({
  requireCaseAccess: jest.fn(),
}));
jest.mock('./counseling-case-open.helper', () => ({
  assigneeNotInSchool: jest.fn(() => new Error('assignee-not-in-school')),
  isStaffInSchool: jest.fn(),
  reassignDigest: jest.fn(),
  toAssignmentDto: jest.fn(),
}));
jest.mock('./counseling-support-plan.helper', () => ({
  withdrawSupportShares: jest.fn(),
}));

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
const actor = { tenantId: 't1', actorId: 'a1' };
const dto = {
  intent_id: 'i1',
  from_principal_id: 'from',
  to_principal_id: 'to',
  reason_code: 'WORKLOAD',
} as never;

describe('CounselingCaseReassignService', () => {
  const assignments = {
    findFirst: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn(),
  };
  const prisma = {
    counseling_case_assignments: assignments,
    $transaction: jest.fn(),
  };
  const audit = { logAwait: jest.fn() };
  const service = new CounselingCaseReassignService(
    prisma as never,
    audit as never,
    'capability' as never,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    (open.assigneeNotInSchool as jest.Mock).mockReturnValue(
      new Error('assignee-not-in-school'),
    );
    (open.reassignDigest as jest.Mock).mockReturnValue('digest-1');
    (open.toAssignmentDto as jest.Mock).mockImplementation((r: object) => ({
      dto: r,
    }));
    (open.isStaffInSchool as jest.Mock).mockResolvedValue(true);
    (access.requireCaseAccess as jest.Mock).mockResolvedValue({
      id: 'case-1',
      organization_id: 'o1',
    });
    (plan.withdrawSupportShares as jest.Mock).mockResolvedValue(2);
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    assignments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'cur', professional_principal_id: 'from' });
    assignments.updateMany.mockResolvedValue({ count: 1 });
    assignments.create.mockResolvedValue({ id: 'new' });
  });

  it('closes the current interval, withdraws shares and opens the new one in one transaction', async () => {
    await expect(service.reassign(actor, 'case-1', dto)).resolves.toEqual({
      dto: { id: 'new' },
    });
    expect(access.requireCaseAccess.mock.calls[0][2]).toMatchObject({
      tenantId: 't1',
      caseId: 'case-1',
      operation: 'counseling.case.reassign',
      requireAssignment: false,
    });
    expect(assignments.updateMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      id: 'cur',
      effective_to: null,
    });
    expect(plan.withdrawSupportShares).toHaveBeenCalledWith(
      prisma,
      't1',
      'case-1',
      'from',
      expect.any(Date),
    );
    expect(assignments.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      case_id: 'case-1',
      professional_principal_id: 'to',
      assigned_by: 'a1',
      request_digest: 'digest-1',
    });
    const entry = audit.logAwait.mock.calls[0][0];
    expect(entry).toMatchObject({
      tenantId: 't1',
      userId: 'a1',
      action: 'UPDATE',
    });
    expect(JSON.stringify(entry.changes)).toContain('WORKLOAD');
    expect(audit.logAwait.mock.calls[0][1]).toEqual({ tx: prisma });
  });

  it('replays an identical earlier reassignment and refuses a different one', async () => {
    assignments.findFirst.mockReset();
    assignments.findFirst.mockResolvedValue({
      id: 'prior',
      request_digest: 'digest-1',
    });
    await expect(service.reassign(actor, 'case-1', dto)).resolves.toEqual({
      dto: { id: 'prior', request_digest: 'digest-1' },
    });
    expect(assignments.updateMany).not.toHaveBeenCalled();
    assignments.findFirst.mockResolvedValue({
      id: 'prior',
      request_digest: 'other',
    });
    await expect(service.reassign(actor, 'case-1', dto)).rejects.toMatchObject({
      message: intentConflict().message,
    });
  });

  it('refuses a stale base or a missing current assignment', async () => {
    assignments.findFirst.mockReset();
    assignments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'cur',
        professional_principal_id: 'someone-else',
      });
    await expect(service.reassign(actor, 'case-1', dto)).rejects.toMatchObject({
      message: versionConflict().message,
    });
    assignments.findFirst.mockReset();
    assignments.findFirst.mockResolvedValue(null);
    await expect(service.reassign(actor, 'case-1', dto)).rejects.toMatchObject({
      message: versionConflict().message,
    });
  });

  it('refuses an assignee outside the case school before closing anything', async () => {
    (open.isStaffInSchool as jest.Mock).mockResolvedValue(false);
    await expect(service.reassign(actor, 'case-1', dto)).rejects.toThrow(
      'assignee-not-in-school',
    );
    expect(open.isStaffInSchool).toHaveBeenCalledWith(prisma, 't1', 'o1', 'to');
    expect(assignments.updateMany).not.toHaveBeenCalled();
  });

  it('refuses when the interval was closed concurrently', async () => {
    assignments.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.reassign(actor, 'case-1', dto)).rejects.toMatchObject({
      message: versionConflict().message,
    });
    expect(assignments.create).not.toHaveBeenCalled();
  });

  it('retries once after a unique violation, then reports a version conflict', async () => {
    const write = jest.spyOn(
      service as never,
      'writeReassign' as never,
    ) as unknown as jest.Mock;
    write.mockRejectedValueOnce(unique()).mockResolvedValueOnce('winner');
    await expect(service.reassign(actor, 'case-1', dto)).resolves.toBe(
      'winner',
    );
    write.mockReset();
    write.mockRejectedValue(unique());
    await expect(service.reassign(actor, 'case-1', dto)).rejects.toMatchObject({
      message: versionConflict().message,
    });
    const boom = new Error('db');
    write.mockReset();
    write.mockRejectedValueOnce(unique()).mockRejectedValueOnce(boom);
    await expect(service.reassign(actor, 'case-1', dto)).rejects.toBe(boom);
    write.mockReset();
    write.mockRejectedValue(boom);
    await expect(service.reassign(actor, 'case-1', dto)).rejects.toBe(boom);
    write.mockRestore();
  });
});
