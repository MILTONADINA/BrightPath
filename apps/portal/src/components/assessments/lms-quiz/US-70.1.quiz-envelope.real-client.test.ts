/**
 * US-70.1 over the real shared client, which unwraps {success, data}: a 201 is
 * the publication and a 200 is the page, not an indeterminate answer.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backend-api-client';
import { answerBodyOf, isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { fetchLmsQuizPage, publishLmsQuiz } from './lmsQuizApi';

vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: 1000 } }) }));

const principal = {
  userId: '20000000-0000-4000-8000-000000000001',
  tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'teacher',
  mustChangePassword: false,
  assurance: 'aal2' as const,
  mfaRequired: false,
};

const originalAdapter = backendApi.defaults.adapter;
afterEach(() => {
  backendApi.defaults.adapter = originalAdapter;
  vi.unstubAllGlobals();
});

function answer(status: number, data: unknown) {
  // The client re-derives its CSRF proof from the session status before a write.
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const proof = 'a'.repeat(43);
      const body = isStatusUrl(url) ? statusBodyOf(principal, proof) : answerBodyOf(principal, proof);
      return new Response(JSON.stringify({ success: true, data: body }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );
  backendApi.defaults.adapter = async (config) => ({
    status,
    statusText: 'OK',
    headers: { 'content-type': 'application/json' },
    config,
    data: { success: true, data },
  });
}

describe('lmsQuizApi over the real client', () => {
  it('reads a successful publish as the publication', async () => {
    answer(201, { id: 'p1', cohort_size: 28 });
    await expect(
      publishLmsQuiz({
        quizId: 'q1',
        organizationId: 'o1',
        intentId: '10000000-0000-4000-8000-000000000001',
        baseVersion: 1,
        windowOpensLocal: '2027-01-01T09:00',
        windowClosesLocal: '2027-01-01T10:00',
        timezone: 'Africa/Nairobi',
        calendarVersionId: 'c1',
      }),
    ).resolves.toMatchObject({ id: 'p1', cohort_size: 28 });
  });

  it('reads a page of quizzes', async () => {
    answer(200, { items: [], next_cursor: null });
    await expect(fetchLmsQuizPage('o1')).resolves.toEqual({ items: [], next_cursor: null });
  });
});
