import { describe, expect, it } from 'vitest';
import { withLeaveIntent } from '@/lib/api/leave-intent';

describe('leave mutation intent', () => {
  it.each([
    '/staff/leave/requests',
    '/staff/leave/requests/request-id/approve',
    '/staff/leave/requests/request-id/reject',
    '/staff/leave/requests/request-id/deny',
    '/staff/leave/requests/request-id/cancel',
    '/staff/leave/requests/request-id/decisions',
    '/staff/leave/emergency-records/record-id/reconcile',
  ])('adds a UUID to %s and retains it when serialized transport is retried', (url) => {
    const body = withLeaveIntent('post', url, { reason: 'Coverage' });
    expect(body).toEqual({ reason: 'Coverage', intent_id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i) });
    expect(withLeaveIntent('post', url, JSON.stringify(body))).toEqual(body);
  });

  it('preserves an authored intent and supports body-less deprecated approvals', () => {
    const body = { intent_id: crypto.randomUUID() };
    expect(withLeaveIntent('post', '/staff/leave/requests', body)).toBe(body);
    expect(withLeaveIntent('post', '/staff/leave/requests/id/approve', undefined)).toHaveProperty('intent_id');
  });

  it('leaves reads and unrelated mutations unchanged', () => {
    const body = { reason: 'Coverage' };
    expect(withLeaveIntent('get', '/staff/leave/requests', body)).toBe(body);
    expect(withLeaveIntent('post', '/other', body)).toBe(body);
  });
});
