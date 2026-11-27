import { isWebhookFeatureAdmitted } from '../../integrations/webhook-admission.guard';
import { WebhookProcessor } from './webhook.processor';

jest.mock('../../integrations/webhook-admission.guard', () => ({
  isWebhookFeatureAdmitted: jest.fn(),
}));

const admitted = isWebhookFeatureAdmitted as jest.Mock;

describe('WebhookProcessor drain', () => {
  const findMany = jest.fn();
  const updateMany = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    webhook_deliveries: { findMany, updateMany, findFirst },
  };
  const processor = new WebhookProcessor(prisma as never, {} as never);

  beforeEach(() => jest.clearAllMocks());

  it('returns zero when the feature is not admitted', async () => {
    admitted.mockReturnValue(false);
    await expect(
      processor.drain('worker-1', 2, new Date('2026-01-01T00:00:00Z')),
    ).resolves.toBe(0);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('skips a lost claim and counts a reclaimed in-flight delivery', async () => {
    admitted.mockReturnValue(true);
    const now = new Date('2026-01-01T00:00:00Z');
    findMany.mockResolvedValue([
      { id: 'd1', tenant_id: 't1', status: 'PENDING' },
      { id: 'd2', tenant_id: 't1', status: 'IN_FLIGHT' },
    ]);
    updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    findFirst.mockResolvedValue({
      id: 'd2',
      tenant_id: 't1',
      organization_id: 'org-1',
      outbox_id: 'o1',
      subscription_id: 's1',
      attempt: 2,
    });
    const attempt = jest.spyOn(processor, 'attempt').mockResolvedValue();
    await expect(processor.drain('worker-1', 2, now)).resolves.toBe(1);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 2 }));
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'd2',
          tenant_id: 't1',
          status: 'IN_FLIGHT',
        }),
      }),
    );
    expect(attempt).toHaveBeenCalled();
  });
});
