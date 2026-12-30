import { ErrorCode } from '../common/errors/error-codes';
import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';

describe('LmsDiscussionRetentionService', () => {
  it('refuses a missing, wrong-purpose, or unapproved plan', async () => {
    // A found plan is read again once the school lock is held.
    const other = { purpose: 'other', organization_id: 'org-1' };
    const draft = {
      purpose: 'discussion_content',
      status: 'draft',
      approved_at: null,
      policy_ref: null,
      organization_id: 'org-1',
    };
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(other)
      .mockResolvedValueOnce(other)
      .mockResolvedValue(draft);
    const tx = {
      lms_discussion_retention_plans: { findFirst },
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    const engine = { run: jest.fn((fn: (t: unknown) => unknown) => fn(tx)) };
    const svc = new LmsDiscussionRetentionService(engine as never, {} as never);
    const actor = { tenantId: 't1', actorId: 'u1', organizationIds: ['org-1'] };
    const dto = {} as never;
    await expect(svc.execute(actor, 'plan-1', dto)).rejects.toBeDefined();
    await expect(svc.execute(actor, 'plan-1', dto)).rejects.toBeDefined();
    await expect(svc.execute(actor, 'plan-1', dto)).rejects.toMatchObject({
      code: ErrorCode.LMS_RETENTION_PLAN_NOT_APPROVED,
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'plan-1', tenant_id: 't1' }),
      }),
    );
  });
});
