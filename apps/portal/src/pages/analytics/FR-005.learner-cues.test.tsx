/**
 * Feature 63 J062 (PROVISIONAL): a reviewer chooses a learner from a list and
 * sees why each cue was suggested. No typed id, no score for a child, and a
 * failed read is never shown as an empty list. Only the transport, the session
 * school and the network status are stubbed.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), online: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => state.online }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'person-1' }, getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/hooks/usePredictiveAnalytics', () => ({
  useRiskAlerts: () => ({ data: [], isLoading: false, error: null }),
}));
vi.mock('@/pages/analytics/SupportCuesTab', () => ({ SupportCuesTab: () => null }));

import PredictiveAnalytics from './PredictiveAnalytics';

const cue = (cueId: string, reason: string) => ({
  cueId,
  state: 'SUGGESTED',
  reasonCodes: [reason],
  sources: ['attendance'],
  missingSources: ['forum'],
  limits: 'A prompt for human review, not a finding.',
});
const asha = {
  studentId: 's-1',
  firstName: 'Asha',
  lastName: 'Otieno',
  admissionNumber: 'ADM-1',
  cues: [cue('c-1', 'LOW_ATTENDANCE_SIGNAL')],
};
const brian = { ...asha, studentId: 's-2', firstName: 'Brian', admissionNumber: 'ADM-2', cues: [cue('c-2', 'OTHER_CODE')] };

const serve = (rows: unknown[], nextCursor: string | null = null) =>
  state.get.mockResolvedValue({ data: { rows, nextCursor } });
const refuse = (status: number, code: string) =>
  state.get.mockRejectedValue({ response: { status, data: { code } } });

function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PredictiveAnalytics />
    </QueryClientProvider>,
  );
  const tab = screen.getByRole('tab', { name: 'By learner' });
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
}

describe('J062 one learner cues', () => {
  beforeEach(() => {
    state.get.mockReset();
    state.online = true;
  });

  it('lists learners by name and shows the reasons of the chosen one only', async () => {
    serve([asha, brian]);
    open();
    fireEvent.click(await screen.findByRole('button', { name: /Asha Otieno/ }));
    expect(screen.getByText(/Recorded attendance is below the usual range/)).toBeInTheDocument();
    expect(screen.getByText(/A prompt for human review, not a finding\./)).toBeInTheDocument();
    expect(screen.queryByText(/OTHER_CODE/)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(document.body.textContent).not.toMatch(/at.risk|risk score|risk level|severity/i);
    expect(state.get).toHaveBeenCalledWith('/analytics/support-cues/learners', {
      params: { organization_id: 'school-1', limit: 50 },
    });
  });

  it('reads the next page of learners', async () => {
    serve([asha], 's-1');
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Next learners' }));
    await vi.waitFor(() =>
      expect(state.get).toHaveBeenCalledWith('/analytics/support-cues/learners', {
        params: { organization_id: 'school-1', limit: 50, cursor: 's-1' },
      }),
    );
  });

  it('says so when no learner has a cue', async () => {
    serve([]);
    open();
    expect(await screen.findByText('No learner has a cue waiting for review.')).toBeInTheDocument();
  });

  it('shows a failed read as failed, with a retry', async () => {
    refuse(500, 'INTERNAL');
    open();
    expect((await screen.findByText('Could not load. Try again.')).closest('[role="alert"]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText('No learner has a cue waiting for review.')).toBeNull();
  });

  it.each([
    [503, 'RELEASE_AUTHORITY_UNAVAILABLE', "This is not available in your school's release."],
    [404, 'RELEASE.OPERATION.DISABLED', "This is not available in your school's release."],
    [403, 'CAPABILITY.NOT_GRANTED', 'Support cues are not available to you for this school.'],
  ])('answers %s %s in words', async (status, code, words) => {
    refuse(status, code);
    open();
    expect((await screen.findByText(words)).closest('[role="alert"]')).not.toBeNull();
  });

  it('reads nothing offline', () => {
    state.online = false;
    open();
    expect(screen.getByText(/online-only/)).toBeInTheDocument();
    expect(state.get).not.toHaveBeenCalled();
  });
});
