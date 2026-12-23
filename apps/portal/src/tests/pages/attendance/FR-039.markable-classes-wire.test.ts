/**
 * Feature 31 FR-039 on the portal: the class list reader, with the real client,
 * is fed what the wire sends (the success envelope around one LIVE_KEYSET page)
 * and reads past the first 100 classes. Only the network is faked.
 */
import { describe, expect, it } from 'vitest';
import type { InternalAxiosRequestConfig } from 'axios';
import { listMarkableCohorts } from '@/lib/api/attendance-configured';
import { backendApi } from '@/lib/api/backendApi';

const rows = (from: number, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `class-${from + index}`,
    name: `Form ${from + index}`,
    code: null,
    capacity: null,
  }));

const wire = (data: unknown[], nextCursor: string | null) => ({
  success: true,
  data: {
    pagination: 'LIVE_KEYSET',
    paging_mode: 'LIVE_KEYSET',
    data,
    meta: { limit: 100, hasMore: nextCursor !== null, nextCursor },
  },
  meta: { timestamp: '2026-12-23T00:00:00.000Z' },
});

describe('BP-ATTENDANCE-COMMIT-001 FR-039 portal class list over the wire', () => {
  it('BP-ATTENDANCE-COMMIT-001 FR-039: reads 150 classes in two calls through the response envelope', async () => {
    const sent: InternalAxiosRequestConfig[] = [];
    backendApi.defaults.adapter = async (config) => {
      sent.push(config);
      const body = config.params?.cursor ? wire(rows(100, 50), null) : wire(rows(0, 100), 'c1.next');
      return { data: body, status: 200, statusText: 'OK', headers: { 'content-type': 'application/json' }, config };
    };

    const cohorts = await listMarkableCohorts();

    expect(cohorts).toHaveLength(150);
    expect(cohorts[149]).toMatchObject({ id: 'class-149', name: 'Form 149' });
    expect(sent.map((config) => config.params)).toEqual([{ limit: 100 }, { limit: 100, cursor: 'c1.next' }]);
  });
});
