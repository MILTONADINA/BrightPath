import { expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backend-api-client';
import { dutyIntent, sendDuty, type Pair } from './duty-api';

vi.mock('@/lib/api/auth/web-session', () => ({ currentCsrfToken: () => 'test-token-1' }));

it('AC2 lost reply: reordered pairs and duplicates send the same school body and key', async () => {
  const original = backendApi.defaults.adapter;
  const sent: { path: string | undefined; key: unknown; body: string }[] = [];
  backendApi.defaults.adapter = async config => {
    sent.push({ path: config.url, key: config.headers.get('Idempotency-Key'), body: config.data });
    if (sent.length === 1) throw new Error('lost reply');
    return { data: {}, status: 201, statusText: 'Created', headers: { 'content-type': 'application/json' }, config };
  };
  try {
    const ids = new Map<string, string>();
    const school = '20000000-0000-4000-8000-000000000001';
    const send = (pairs: Pair[]) => sendDuty(dutyIntent(ids, 'actor', school, '', {
      reason: 'Separate duties', base_version: 0, pairs,
    }));
    const a = { operation_a: 'assignment.grade', operation_b: 'payroll.prepare' };
    const b = { operation_a: 'payroll.approve', operation_b: 'payroll.prepare' };
    await expect(send([b, a])).rejects.toThrow();
    await send([a, { operation_a: b.operation_b, operation_b: b.operation_a }, b]);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
    expect(ids.size).toBe(1);
    expect(sent[0].path).toBe('/access/duty-rules/school/drafts');
    expect(JSON.parse(sent[0].body)).toEqual({
      organization_id: school, intent_id: sent[0].key, base_version: 0, reason: 'Separate duties', pairs: [a, b],
    });
  } finally {
    backendApi.defaults.adapter = original;
  }
});
