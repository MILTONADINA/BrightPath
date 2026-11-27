import { Logger } from '@nestjs/common';
import {
  deliverGrantNotification,
  listGrantDeliveries,
  UnconfiguredGrantNotifier,
} from './principal-grant-delivery.helper';

const note = {
  tenantId: 't1',
  organizationId: 'org-1',
  grantId: 'g1',
  principalId: 'p1',
};

function client(updatedCount = 1) {
  return {
    access_grant_deliveries: {
      create: jest.fn().mockResolvedValue({ id: 'd1' }),
      updateMany: jest.fn().mockResolvedValue({ count: updatedCount }),
      findMany: jest.fn(),
    },
  };
}

beforeEach(() => jest.spyOn(Logger.prototype, 'warn').mockImplementation());

describe('deliverGrantNotification', () => {
  it('records SENT after a successful notify, scoped to tenant and school', async () => {
    const c = client();
    const notifier = {
      channel: 'email',
      notifyGrantIssued: jest.fn().mockResolvedValue(undefined),
    };
    const view = await deliverGrantNotification(c as never, notifier, note);
    expect(view).toMatchObject({
      id: 'd1',
      grant_id: 'g1',
      channel: 'email',
      state: 'SENT',
      failure_code: null,
    });
    expect(
      c.access_grant_deliveries.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org-1',
      state: 'PENDING',
    });
    expect(c.access_grant_deliveries.updateMany.mock.calls[0][0].where).toEqual(
      {
        id: 'd1',
        tenant_id: 't1',
        organization_id: 'org-1',
      },
    );
  });

  it('keeps a closed failure code, replaces anything free-form, and never rolls the grant back', async () => {
    const closed = await deliverGrantNotification(
      client() as never,
      new UnconfiguredGrantNotifier(),
      note,
    );
    expect(closed).toMatchObject({
      state: 'FAILED',
      failure_code: 'NOTIFIER_NOT_CONFIGURED',
      channel: 'unconfigured',
    });
    const freeForm = await deliverGrantNotification(
      client() as never,
      {
        channel: 'sms',
        notifyGrantIssued: jest
          .fn()
          .mockRejectedValue(new Error('smtp 550 user@example.com')),
      },
      note,
    );
    expect(freeForm.failure_code).toBe('PROVIDER_FAILED');
    const nonError = await deliverGrantNotification(
      client() as never,
      {
        channel: 'sms',
        notifyGrantIssued: jest.fn().mockRejectedValue('boom'),
      },
      note,
    );
    expect(nonError.failure_code).toBe('PROVIDER_FAILED');
  });

  it('reports PENDING when the outcome row could not be updated', async () => {
    const view = await deliverGrantNotification(
      client(0) as never,
      {
        channel: 'email',
        notifyGrantIssued: jest.fn().mockResolvedValue(undefined),
      },
      note,
    );
    expect(view.state).toBe('PENDING');
  });
});

describe('listGrantDeliveries', () => {
  it('reads the newest 20 deliveries of one grant within tenant and school and maps the view', async () => {
    const c = client();
    const at = new Date('2026-06-01T00:00:00Z');
    c.access_grant_deliveries.findMany.mockResolvedValue([
      {
        id: 'd1',
        grant_id: 'g1',
        channel: 'email',
        state: 'FAILED',
        failure_code: 'X',
        attempted_at: at,
        extra: 'drop',
      },
    ]);
    const out = await listGrantDeliveries(c as never, 't1', null, 'g1');
    expect(c.access_grant_deliveries.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 't1', organization_id: null, grant_id: 'g1' },
      orderBy: { created_at: 'desc' },
      take: 20,
    });
    expect(out).toEqual([
      {
        id: 'd1',
        grant_id: 'g1',
        channel: 'email',
        state: 'FAILED',
        failure_code: 'X',
        attempted_at: at,
      },
    ]);
  });
});
