import { BoardingExeatService } from './boarding-exeat.service';
import { recordDeparture } from './boarding-exeat-departure.helper';
import { recordCustodyReview } from './boarding-exeat-review.helper';
import { reopenLeaveForReview } from './boarding-leave-appeal.helper';
import { readLeaveCustodySnapshot } from './boarding-custody-snapshot.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';

jest.mock('./boarding-exeat-departure.helper', () => ({
  recordDeparture: jest.fn().mockResolvedValue('dep'),
}));
jest.mock('./boarding-exeat-review.helper', () => ({
  approveExeatWithCustodyCheck: jest.fn(),
  rejectExeatWithHistory: jest.fn(),
  recordCustodyReview: jest.fn().mockResolvedValue('rev'),
}));
jest.mock('./boarding-leave-appeal.helper', () => ({
  reopenLeaveForReview: jest.fn().mockResolvedValue('reopen'),
}));
jest.mock('./boarding-custody-snapshot.helper', () => ({
  readLeaveCustodySnapshot: jest.fn().mockResolvedValue('snap'),
}));

describe('BoardingExeatService delegation with default tenant-wide scope', () => {
  const prisma = {} as never;
  const svc = new BoardingExeatService(prisma);
  const scoped = { tenantWide: false, organizationIds: ['s1'] } as never;

  it('records a departure with the default scope', async () => {
    await expect(
      svc.recordDeparture('e1', 't1', 'a1', { x: 1 } as never),
    ).resolves.toBe('dep');
    expect(recordDeparture).toHaveBeenCalledWith(
      prisma,
      'e1',
      't1',
      'a1',
      { x: 1 },
      TENANT_WIDE_BOARDING_SCOPE,
    );
  });

  it('records a custody review with the default and explicit scope', async () => {
    await svc.recordCustodyReview('e1', 't1', 'why');
    expect(recordCustodyReview).toHaveBeenCalledWith(
      prisma,
      'e1',
      't1',
      'why',
      TENANT_WIDE_BOARDING_SCOPE,
    );
    await svc.recordCustodyReview('e1', 't1', 'why', scoped);
    expect(recordCustodyReview).toHaveBeenLastCalledWith(
      prisma,
      'e1',
      't1',
      'why',
      scoped,
    );
  });

  it('reads the custody snapshot and reopens leave with default scope', async () => {
    await expect(svc.readCustodySnapshot('e1', 't1')).resolves.toBe('snap');
    expect(readLeaveCustodySnapshot).toHaveBeenCalledWith(
      prisma,
      'e1',
      't1',
      TENANT_WIDE_BOARDING_SCOPE,
    );
    const input = { id: 'e1' } as never;
    await expect(svc.reviewLeaveDecision(input)).resolves.toBe('reopen');
    expect(reopenLeaveForReview).toHaveBeenCalledWith(
      prisma,
      input,
      TENANT_WIDE_BOARDING_SCOPE,
    );
  });
});
