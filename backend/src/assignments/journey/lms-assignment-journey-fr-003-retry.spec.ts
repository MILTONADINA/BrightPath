import {
  LMS_JOURNEY_RETRYABLE_DELIVERY_STATES,
  LmsAssignmentDeliveryRetry,
  isDeliveryRetryAvailable,
} from './lms-assignment-delivery-retry.helper';
import { deliveryEffectKey } from './lms-assignment-notification.helper';
import {
  ASSIGNMENT,
  INTENT,
  LEARNER,
  ORG,
  PUBLICATION,
  TEACHER,
  TENANT,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

jest.mock(
  '../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
    };
  },
);

const DELIVERY = '00000000-0000-4000-8000-0000000000d1';
const ids = {
  assignmentId: ASSIGNMENT,
  publicationId: PUBLICATION,
  deliveryId: DELIVERY,
};
const dto = { intent_id: INTENT };

function setup(state = 'FAILED', channel = 'SMS') {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withStaffAssignment(prisma);
  prisma.assignment_publications.findFirst.mockResolvedValue({
    id: PUBLICATION,
  });
  prisma.assignment_deliveries.findFirst.mockResolvedValue({
    id: DELIVERY,
    recipient_principal_id: LEARNER,
    channel,
    state,
    idempotency_key: deliveryEffectKey(PUBLICATION, LEARNER, channel),
  });
  return prisma;
}

function expectNothingWritten(prisma: ReturnType<typeof journeyPrismaMock>) {
  expect(prisma.assignment_deliveries.updateMany).not.toHaveBeenCalled();
  expect(prisma.assignment_deliveries.create).not.toHaveBeenCalled();
  expect(prisma.assignment_deliveries.createMany).not.toHaveBeenCalled();
  expect(prisma.assignment_publications.create).not.toHaveBeenCalled();
  expect(prisma.assignment_versions.create).not.toHaveBeenCalled();
}

describe('FR-003 delivery retry re-arms an existing effect and never republishes', () => {
  it('reports retry as unavailable while no external channel is enabled (O-64-2)', () => {
    for (const state of LMS_JOURNEY_RETRYABLE_DELIVERY_STATES) {
      expect(isDeliveryRetryAvailable('SMS', state)).toBe(false);
      expect(isDeliveryRetryAvailable('IN_APP', state)).toBe(false);
    }
    expect(isDeliveryRetryAvailable('SMS', 'FAILED', ['SMS'])).toBe(true);
    expect(isDeliveryRetryAvailable('SMS', 'DELIVERED', ['SMS'])).toBe(false);
  });

  it('deny by default: the dispatch branch answers a typed disabled code and changes nothing', async () => {
    const prisma = setup('FAILED');
    const retry = new LmsAssignmentDeliveryRetry(asPrisma(prisma));
    expect(await codeOf(retry.retry(TENANT, TEACHER, ids, dto))).toBe(
      'LMS.ASSIGNMENT.DELIVERY_DISPATCH_DISABLED',
    );
    expectNothingWritten(prisma);
  });

  it('a delivered, accepted or in-app effect is not retryable', async () => {
    for (const [state, channel] of [
      ['DELIVERED', 'SMS'],
      ['PROVIDER_ACCEPTED', 'EMAIL'],
      ['PENDING', 'IN_APP'],
    ]) {
      const prisma = setup(state, channel);
      const adapter = { send: jest.fn() };
      const retry = new LmsAssignmentDeliveryRetry(asPrisma(prisma), adapter, [
        'SMS',
        'EMAIL',
      ]);
      expect(await codeOf(retry.retry(TENANT, TEACHER, ids, dto))).toBe(
        'LMS.ASSIGNMENT.DELIVERY_NOT_RETRYABLE',
      );
      expect(adapter.send).not.toHaveBeenCalled();
      expectNothingWritten(prisma);
    }
  });

  it('a delivery outside the tenant, leaf or publication answers the neutral 404', async () => {
    const prisma = setup();
    prisma.assignment_deliveries.findFirst.mockResolvedValue(null);
    const retry = new LmsAssignmentDeliveryRetry(asPrisma(prisma));
    expect(await codeOf(retry.retry(TENANT, TEACHER, ids, dto))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
    expect(
      prisma.assignment_deliveries.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      id: DELIVERY,
      publication_id: PUBLICATION,
    });
    expect(
      prisma.assignment_publications.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      id: PUBLICATION,
      assignment_id: ASSIGNMENT,
    });
  });

  it('without a current staff assignment the caller learns nothing', async () => {
    const prisma = setup();
    prisma.class_subjects.findFirst.mockResolvedValue(null);
    const retry = new LmsAssignmentDeliveryRetry(asPrisma(prisma));
    expect(await codeOf(retry.retry(TENANT, TEACHER, ids, dto))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
    expect(prisma.assignment_publications.findFirst).not.toHaveBeenCalled();
  });

  it('sandbox proof: an enabled channel re-arms the same row under the same key, with an audit row', async () => {
    const prisma = setup('FAILED');
    prisma.assignment_deliveries.updateMany.mockResolvedValue({ count: 1 });
    const adapter = {
      send: jest.fn().mockResolvedValue({ outcome: 'ACCEPTED' }),
    };
    const retry = new LmsAssignmentDeliveryRetry(asPrisma(prisma), adapter, [
      'SMS',
    ]);
    const result = await retry.retry(TENANT, TEACHER, ids, dto);
    expect(result).toEqual({
      deliveryId: DELIVERY,
      state: 'PROVIDER_ACCEPTED',
    });
    const rearm = prisma.assignment_deliveries.updateMany.mock.calls[0][0];
    expect(rearm.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      id: DELIVERY,
      publication_id: PUBLICATION,
      idempotency_key: deliveryEffectKey(PUBLICATION, LEARNER, 'SMS'),
      state: { in: ['PENDING', 'INDETERMINATE', 'FAILED'] },
    });
    expect(rearm.data.state).toBe('PENDING');
    expect(adapter.send.mock.calls[0][0].idempotencyKey).toBe(
      deliveryEffectKey(PUBLICATION, LEARNER, 'SMS'),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(prisma.assignment_deliveries.createMany).not.toHaveBeenCalled();
    expect(prisma.assignment_publications.create).not.toHaveBeenCalled();
  });

  it('a concurrent move wins: the retry reports the current state and dispatches nothing', async () => {
    const prisma = setup('INDETERMINATE');
    prisma.assignment_deliveries.updateMany.mockResolvedValue({ count: 0 });
    const adapter = { send: jest.fn() };
    const retry = new LmsAssignmentDeliveryRetry(asPrisma(prisma), adapter, [
      'SMS',
    ]);
    prisma.assignment_deliveries.findFirst
      .mockResolvedValueOnce({
        id: DELIVERY,
        recipient_principal_id: LEARNER,
        channel: 'SMS',
        state: 'INDETERMINATE',
        idempotency_key: deliveryEffectKey(PUBLICATION, LEARNER, 'SMS'),
      })
      .mockResolvedValueOnce({ id: DELIVERY, state: 'DELIVERED' });
    expect(await retry.retry(TENANT, TEACHER, ids, dto)).toEqual({
      deliveryId: DELIVERY,
      state: 'DELIVERED',
    });
    expect(adapter.send).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });
});
