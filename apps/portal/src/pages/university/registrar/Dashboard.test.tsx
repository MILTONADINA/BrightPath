/**
 * US-90.11 (BP-BLUEPRINT-0589-AC-001): reaching an example GPA publishes nothing
 * automatically. The registrar dashboard's recognition section lists award projections
 * and publishes nothing unless a versioned award rule/decision, learner consent and the
 * issuer disclosure policy all permit it.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentTenantId: () => 't1', profile: { id: 'u1', tenant_id: 't1' } }),
}));

const idle = { isLoading: false, error: null, refetch: vi.fn() };
vi.mock('@/hooks/useUniversity', () => ({
  useRegistrarStats: () => ({ ...idle, data: { totalStudents: 1, activeEnrollments: 1, pendingApplications: 0, transcriptRequests: 0 } }),
  useRecentStudents: () => ({ ...idle, data: [] }),
  useTranscriptRequests: () => ({ ...idle, data: [] }),
}));
vi.mock('./RecentStudentsCard', () => ({ RecentStudentsCard: () => <div data-testid="recent-students" /> }));

import RegistrarDashboard from './Dashboard';

const STUDENT = '11111111-1111-4111-8111-111111111111';

function httpError(status: number, code: string) {
  const error = new AxiosError(code, 'ERR_BAD_RESPONSE');
  error.response = { status, data: { error: { code, message: code } }, statusText: '', headers: {}, config: {} as never };
  return error;
}

async function openRecognition() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><RegistrarDashboard /></QueryClientProvider>);
  const user = userEvent.setup();
  await user.click(screen.getByRole('tab', { name: /recognition/i }));
  const learner = await screen.findByRole('textbox', { name: /learner id/i });
  fireEvent.change(learner, { target: { value: STUDENT } });
  await user.click(screen.getByRole('button', { name: /show decisions/i }));
}

describe('RegistrarDashboard recognition', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it('BP-BLUEPRINT-0589-AC-001 publishes no recognition without a versioned award and lawful disclosure decision', async () => {
    // A learner with a high GPA but no award decision: the backend has no projection.
    get.mockRejectedValue(httpError(404, 'AWARD.PROJECTION.NONE'));
    await openRecognition();
    expect(await screen.findByText('No award projections')).toBeTruthy();
    expect(screen.getByText(/Reaching a GPA publishes nothing on its own/)).toBeTruthy();
    expect(screen.queryByText('Published')).toBeNull();
    // Nothing is published or evaluated automatically, and no GPA is read.
    expect(post).not.toHaveBeenCalled();
    for (const [url] of get.mock.calls) expect(String(url)).not.toMatch(/gpa/i);
  });

  it('US-90.11 withdrawn consent and a pending award stay withheld with their reasons', async () => {
    get.mockResolvedValue({ data: [
      {
        id: 'a0000000-0000-4000-8000-000000000001', student_id: STUDENT, award_code: 'first_class',
        projection_no: 2, rule_version_no: 3, decision_id: '99999999-9999-4999-8999-999999999991',
        outcome: 'withheld', withheld_reason: 'consent_not_granted', audience: 'issuer_transcript',
        published: false, created_at: '2026-11-02T00:00:00.000Z',
      },
      {
        id: 'a0000000-0000-4000-8000-000000000002', student_id: STUDENT, award_code: 'deans_award',
        projection_no: 1, rule_version_no: 1, decision_id: '99999999-9999-4999-8999-999999999992',
        outcome: 'withheld', withheld_reason: 'no_approved_award', audience: 'issuer_transcript',
        published: false, created_at: '2026-11-01T00:00:00.000Z',
      },
    ] });
    await openRecognition();
    const consent = await screen.findByTestId('award-projection-a0000000-0000-4000-8000-000000000001');
    expect(within(consent).getByText('Withheld')).toBeTruthy();
    expect(within(consent).getByText(/consent to disclose is not granted/i)).toBeTruthy();
    const pending = screen.getByTestId('award-projection-a0000000-0000-4000-8000-000000000002');
    expect(within(pending).getByText(/No approved award decision/)).toBeTruthy();
    expect(screen.queryByText('Published')).toBeNull();
  });
});
