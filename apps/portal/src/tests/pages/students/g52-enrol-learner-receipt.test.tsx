/**
 * G5.2 / INV-VERIFY-191, single-learner enrolment: "enrolled" is shown only with
 * the membership receipt; a 5xx, a 408 or a lost answer is "not confirmed" and the
 * retry replays the same intents; a coded refusal is never success.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { emittable } from '@/tests/support/capability-stand-in';

const { http } = vi.hoisted(() => ({ http: { get: vi.fn(), post: vi.fn() } }));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: (): CapabilityProjection => ({
    status: 'ready',
    admitted: emittable(['BP-ENROLMENT-CREATE-001']),
    fetchedAtMs: Date.now(),
  } as CapabilityProjection),
}));
vi.mock('@/pages/admin/role-grants/grants-api', () => ({ fetchGrants: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1', profile: { id: 'caller-1', tenant_id: 't1' } }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import EnrolLearnerPage from '@/pages/students/enrol/EnrolLearnerPage';

const answered = (status: number, code?: string) =>
  Object.assign(new Error('answered'), { response: { status, data: { error: { code } } } });
const keyOf = (call: unknown[]) => (call[2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

async function fillAndSave() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EnrolLearnerPage />
    </QueryClientProvider>,
  );
  await screen.findByRole('option', { name: /Amani/ });
  await screen.findByRole('option', { name: /Grade 4/ });
  fireEvent.change(screen.getByRole('combobox', { name: /^learner/i }), { target: { value: 'learner-1' } });
  fireEvent.change(screen.getByRole('combobox', { name: /class/i }), { target: { value: 'cohort-1' } });
  await screen.findByRole('option', { name: 'ACCEPTED_OFFER' });
  fireEvent.change(screen.getByRole('combobox', { name: /prerequisite kind/i }), { target: { value: 'ACCEPTED_OFFER' } });
  save();
}

const save = () => fireEvent.click(screen.getByRole('button', { name: /^enrol learner$/i }));

describe('G5.2 enrolment: enrolled only with the membership receipt', () => {
  beforeEach(() => {
    http.post.mockReset();
    http.get.mockImplementation((path: string) =>
      Promise.resolve(
        path === '/students/picker'
          ? { data: { items: [{ id: 'learner-1', first_name: 'Amani', last_name: 'Otieno', admission_number: 'A1' }], next_cursor: null } }
          : path === '/enrolment-prerequisite-policies/published'
          ? { data: { policy: { id: 'p-1', version_no: 1, status: 'published', prerequisite_kinds: ['ACCEPTED_OFFER'] } } }
          : { data: { data: [{ id: 'cohort-1', name: 'Grade 4', level_code: 'G4' }], meta: { hasMore: false } } },
      ),
    );
  });

  it.each([
    ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a 408', answered(408)],
    ['a 503', answered(503)],
  ])('%s is "not confirmed", never enrolled, and the retry reuses both intents', async (_label, failure) => {
    const record = { data: { id: 'record-1' } };
    http.post
      .mockResolvedValueOnce(record)
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(record)
      .mockResolvedValueOnce({ data: { id: 'm-1', status: 'active', effective_from: '2026-01-19' } });
    await fillAndSave();
    expect(await screen.findByText(/not confirmed/i)).toBeInTheDocument();
    expect(screen.queryByText(/learner enrolled/i)).not.toBeInTheDocument();
    save();
    expect(await screen.findByText(/learner enrolled/i)).toBeInTheDocument();
    expect(keyOf(http.post.mock.calls[2])).toBe(keyOf(http.post.mock.calls[0]));
    expect(keyOf(http.post.mock.calls[3])).toBe(keyOf(http.post.mock.calls[1]));
  });

  it('a coded 409 refusal is announced and the next create uses a new intent', async () => {
    const record = { data: { id: 'record-1' } };
    http.post
      .mockResolvedValueOnce(record)
      .mockRejectedValueOnce(answered(409, 'ENROLMENT_COHORT_FULL'))
      .mockResolvedValueOnce(record)
      .mockRejectedValueOnce(answered(409, 'ENROLMENT_COHORT_FULL'));
    await fillAndSave();
    expect(await screen.findByRole('alert')).toHaveTextContent('no remaining seat');
    save();
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(4));
    expect(keyOf(http.post.mock.calls[3])).not.toBe(keyOf(http.post.mock.calls[1]));
    expect(screen.queryByText(/learner enrolled/i)).not.toBeInTheDocument();
  });
});
