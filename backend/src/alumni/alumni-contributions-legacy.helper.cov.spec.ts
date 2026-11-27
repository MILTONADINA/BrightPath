import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DeprecatedContributionRead,
  legacyContributionList,
  refuseLegacyAcknowledgment,
} from './alumni-contributions-legacy.helper';
import { listContributions } from './alumni-contribution-read.helper';

jest.mock('./alumni-contribution-read.helper', () => ({
  listContributions: jest.fn().mockResolvedValue({ items: [] }),
}));

describe('legacy contribution routes', () => {
  const req = {
    user: { tenant_id: 'tenant-test-1' },
    organizationScope: { tenantWide: false, organizationIds: ['org-test-1'] },
  };

  it('lists through the contribution index for the caller tenant and scope', async () => {
    const query = { limit: 10 };
    await expect(
      legacyContributionList({} as never, req as never, query as never),
    ).resolves.toEqual({ items: [] });
    expect(listContributions).toHaveBeenCalledWith(
      expect.objectContaining({ prisma: {} }),
      { tenantId: 'tenant-test-1', scope: req.organizationScope },
      query,
    );
  });

  it('refuses a legacy acknowledgment without writing', () => {
    expect(() => refuseLegacyAcknowledgment(req as never)).toThrow(
      DomainException,
    );
    try {
      refuseLegacyAcknowledgment(req as never);
    } catch (error) {
      expect((error as DomainException).code).toBe(
        ErrorCode.ALUMNI_CONTRIBUTION_ACKNOWLEDGMENT_MOVED,
      );
    }
  });

  it('builds the deprecated read decorator', () => {
    expect(typeof DeprecatedContributionRead('list donations')).toBe(
      'function',
    );
  });
});
