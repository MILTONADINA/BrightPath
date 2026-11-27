import {
  LMS_JOURNEY_ENABLED_EXTERNAL_CHANNELS,
  deliveryEffectKey,
  deliveryStateFromProvider,
  dispatchExternalDelivery,
  enqueueExternalDeliveries,
} from './lms-assignment-notification.helper';
import {
  LEARNER,
  ORG,
  PUBLICATION,
  TENANT,
  asPrisma,
  journeyPrismaMock,
} from './lms-assignment-journey.spec-helper';

const ref = {
  tenantId: TENANT,
  organizationId: ORG,
  publicationId: PUBLICATION,
};

describe('FR-003 external notification is a separate post-commit effect', () => {
  it('enables no external channel while O-64-2 is in-app only', async () => {
    expect(LMS_JOURNEY_ENABLED_EXTERNAL_CHANNELS).toEqual([]);
    const prisma = journeyPrismaMock();
    expect(
      await enqueueExternalDeliveries(asPrisma(prisma), ref, [LEARNER]),
    ).toBe(0);
    expect(prisma.assignment_deliveries.createMany).not.toHaveBeenCalled();
  });

  it('keys each effect by publication, recipient and channel and starts PENDING', async () => {
    const prisma = journeyPrismaMock();
    prisma.assignment_deliveries.createMany.mockResolvedValue({ count: 1 });
    await enqueueExternalDeliveries(
      asPrisma(prisma),
      ref,
      [LEARNER],
      ['EMAIL'],
    );
    const call = prisma.assignment_deliveries.createMany.mock.calls[0][0];
    expect(call.skipDuplicates).toBe(true);
    expect(call.data[0]).toMatchObject({
      state: 'PENDING',
      channel: 'EMAIL',
      idempotency_key: deliveryEffectKey(PUBLICATION, LEARNER, 'EMAIL'),
    });
  });

  it('a provider outage leaves the delivery INDETERMINATE and never touches the publication', async () => {
    const prisma = journeyPrismaMock();
    const adapter = { send: jest.fn().mockRejectedValue(new Error('timeout')) };
    const state = await dispatchExternalDelivery(
      asPrisma(prisma),
      adapter,
      ref,
      {
        id: 'd1',
        recipient_principal_id: LEARNER,
        channel: 'SMS',
        idempotency_key: 'k-123456789',
      },
    );
    expect(state).toBe('INDETERMINATE');
    expect(
      prisma.assignment_deliveries.updateMany.mock.calls[0][0].where.state,
    ).toEqual({
      in: ['PENDING', 'INDETERMINATE'],
    });
    expect(prisma.assignment_publications.create).not.toHaveBeenCalled();
    expect(adapter.send.mock.calls[0][0].idempotencyKey).toBe('k-123456789');
  });

  it('maps provider answers without inferring a read', () => {
    expect(deliveryStateFromProvider('ACCEPTED')).toBe('PROVIDER_ACCEPTED');
    expect(deliveryStateFromProvider('DELIVERED')).toBe('DELIVERED');
    expect(deliveryStateFromProvider('FAILED')).toBe('FAILED');
    expect(deliveryStateFromProvider('LOST')).toBe('INDETERMINATE');
  });
});
