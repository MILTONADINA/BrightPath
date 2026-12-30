import { ErrorCode } from '../common/errors/error-codes';
import { correctFundAllocation } from './restricted-fund-allocation.helper';

describe('fund correction capability', () => {
  it('audits and refuses a caller who cannot correct a fund', async () => {
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    await expect(
      correctFundAllocation(
        { prisma: {}, audit } as never,
        {
          tenantId: 't',
          organizationId: 'sch',
          userId: 'u',
          capabilities: new Set(),
        } as never,
        'alloc-1',
        { intent_id: 'idem-test-1', delta_minor: '1', reason: 'fix' },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_CAPABILITY_MISSING });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'alumni_oec_refusal:fund.correct',
        schoolId: 'sch',
      }),
      { failClosed: true },
    );
  });
});
