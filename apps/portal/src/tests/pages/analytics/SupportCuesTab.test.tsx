import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { SupportCueQueuePage } from '@/lib/api/analytics';

const queueState = vi.hoisted(() => ({
  data: undefined as unknown,
  isLoading: false,
  isError: false,
  error: null as unknown,
  refetch: vi.fn(),
}));
const reviewState = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isError: false }));
const online = vi.hoisted(() => ({ value: true }));
const organization = vi.hoisted(() => ({ id: 'school-1' as string | null }));

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => organization.id }),
}));
vi.mock('@/hooks/useSupportCues', () => ({
  useSupportCueQueue: () => queueState,
  useReviewSupportCue: () => reviewState,
}));

import { SupportCuesTab } from '@/pages/analytics/SupportCuesTab';

const page: SupportCueQueuePage = {
  rows: [
    {
      cueId: 'cue-1',
      state: 'SUGGESTED',
      reasonCodes: ['LOW_ATTENDANCE_SIGNAL'],
      sources: ['attendance'],
      missingSources: ['forum'],
      limits: 'A prompt for human review, not a finding.',
    },
  ],
  nextCursor: null,
  totalOpen: 7,
};

describe('SupportCuesTab (US-63.2, FR-005)', () => {
  beforeEach(() => {
    queueState.data = page;
    queueState.isLoading = false;
    queueState.isError = false;
    queueState.error = null;
    reviewState.mutate.mockClear();
    online.value = true;
    organization.id = 'school-1';
  });

  it('US-63.2 shows reasons, sources, the missing source and limits with a banner that cues are not decisions', () => {
    const { container } = render(<SupportCuesTab />);
    expect(screen.getByText('Support cues - need your review')).toBeInTheDocument();
    expect(screen.getByText(/Cues are suggestions, not decisions/)).toBeInTheDocument();
    expect(screen.getByText('Suggested - needs review')).toBeInTheDocument();
    expect(screen.getByText(/Recorded attendance is below the usual range/)).toBeInTheDocument();
    expect(screen.getByText(/Missing: forum\./)).toBeInTheDocument();
    expect(screen.getByText(/A prompt for human review, not a finding\./)).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 7 open cues.')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/at.risk|risk score|severity/i);
  });

  it.each([
    ['Confirm', 'CONFIRM'],
    ['Dismiss', 'DISMISS'],
    ['Need more info', 'NEEDS_INFO'],
  ])('US-63.2 the %s button records the %s outcome for that cue', (label, outcome) => {
    render(<SupportCuesTab />);
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(reviewState.mutate).toHaveBeenCalledWith({ cueId: 'cue-1', outcome });
  });

  it('US-63.2 says cues are online-only when offline and shows no queue', () => {
    online.value = false;
    render(<SupportCuesTab />);
    expect(screen.getByText(/online-only/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
  });

  it('US-63.2 a denied queue is a distinct denied state, not an empty list', () => {
    queueState.data = undefined;
    queueState.isError = true;
    queueState.error = { response: { status: 403 } };
    render(<SupportCuesTab />);
    expect(screen.getByText('Support cues are not available to you for this school.')).toBeInTheDocument();
    expect(screen.queryByText('No support cues need review.')).toBeNull();
  });

  it('US-63.2 a failed read is an error with retry, not an empty list', () => {
    queueState.data = undefined;
    queueState.isError = true;
    queueState.error = new Error('boom');
    render(<SupportCuesTab />);
    expect(screen.getByText(/could not be loaded/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(queueState.refetch).toHaveBeenCalledOnce();
    expect(screen.queryByText('No support cues need review.')).toBeNull();
  });

  it('US-63.2 shows an empty state only for a successful empty queue', () => {
    queueState.data = { rows: [], nextCursor: null, totalOpen: 0 };
    render(<SupportCuesTab />);
    expect(screen.getByText('No support cues need review.')).toBeInTheDocument();
  });

  it('US-63.2 asks for a school before reading when the profile has none', () => {
    organization.id = null;
    render(<SupportCuesTab />);
    expect(screen.getByText('Select a school to see its support cues.')).toBeInTheDocument();
  });
});
