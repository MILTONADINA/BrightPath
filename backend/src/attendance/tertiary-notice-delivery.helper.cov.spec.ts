import { parseNoticePolicy } from './tertiary-policy-rules.helper';
import { revalidatePendingDeliveriesDetailed } from './tertiary-notice-delivery.helper';

describe('revalidatePendingDeliveriesDetailed', () => {
  it('counts a denial when the current preference source withdraws the audience', async () => {
    const policy = parseNoticePolicy({
      id: 'rule-1',
      version_no: 1,
      rule: {
        audiences: ['LEARNER'],
        channels: ['IN_APP'],
        authenticated_channels: ['IN_APP'],
        wording_keys: ['attendance.advisory'],
        locales: ['en'],
      },
    });
    const tx = {
      attendance_notice_deliveries: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            {
              id: 'd-1',
              audience: 'LEARNER',
              channel: 'IN_APP',
              recipient_ref: null,
            },
          ]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const result = await revalidatePendingDeliveriesDetailed(
      tx as never,
      { tenantId: 'tenant-1', organizationId: 'org-1' },
      {
        id: 'notice-1',
        wordingKey: 'attendance.advisory',
        locale: 'en',
        carriesSensitivePercentage: false,
      },
      policy,
      new Date('2026-11-10T00:00:00Z'),
    );
    expect(result.admitted).toEqual([]);
    expect(result.denied).toBe(1);
    expect(tx.attendance_notice_deliveries.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          id: 'd-1',
        }),
        data: expect.objectContaining({
          state: 'DENIED',
          denial_code: 'preference_withdrawn',
        }),
      }),
    );
  });
});
