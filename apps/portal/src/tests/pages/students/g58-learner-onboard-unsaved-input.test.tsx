import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import {
  ELSEWHERE_TEXT,
  LEAVE_PROBE_NAME,
  renderWithLeaveProbe,
} from '@/tests/components/unsaved-input/guarded-screen-harness';

const access = vi.hoisted(() => ({ projection: { status: 'loading' } as CapabilityProjection }));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => access.projection,
}));
vi.mock('@/pages/admin/role-grants/grants-api', () => ({ fetchGrants: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    getCurrentOrganizationId: () => 'org-1',
    profile: { id: 'caller-1', tenant_id: 't1' },
  }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));

import LearnerOnboardPage from '@/pages/students/learner-onboard/LearnerOnboardPage';
import { emittable } from '@/tests/support/capability-stand-in';

const COHORT = {
  id: '22222222-2222-4222-8222-222222222222',
  cohort_key: 'k',
  version_no: 1,
  calendar_version_id: '33333333-3333-4333-8333-333333333333',
  name: 'Grade 7 Blue',
  level_code: 'G7',
  capacity: 40,
  status: 'published',
  published_at: '2027-01-01T00:00:00Z',
};
const ready = (ids: string[]): CapabilityProjection => ({
  status: 'ready',
  admitted: emittable(ids),
  fetchedAtMs: Date.now(),
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithLeaveProbe(
    <QueryClientProvider client={client}>
      <LearnerOnboardPage />
    </QueryClientProvider>
  );
}

async function fillLearner() {
  fireEvent.change(await screen.findByLabelText(/Learner number/), { target: { value: 'ADM-1' } });
  fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Amina' } });
  fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Otieno' } });
  fireEvent.change(screen.getByLabelText(/^Class/), { target: { value: COHORT.id } });
  fireEvent.change(screen.getByLabelText(/Start date/), { target: { value: '2027-01-11' } });
}

const httpError = (status: number, code: string) =>
  Object.assign(new Error('refused'), { response: { status, data: { error: { code } } } });

describe('G5.8 unsaved input: learner onboarding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.projection = ready(['BP-LEARNER-ONBOARD-001']);
    http.get.mockResolvedValue({
      data: { data: [COHORT], meta: { limit: 100, hasMore: false, nextCursor: null } },
    });
  });

  it('warns on in-app navigation with typed learner details, and Stay keeps them', async () => {
    renderPage();
    await fillLearner();

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText('First name')).toHaveValue('Amina');
    expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
  });

  it('the untouched default date is clean, but changing only the date warns until reverted', async () => {
    renderPage();
    const date = await screen.findByLabelText(/Start date/);
    const initial = (date as HTMLInputElement).value;
    fireEvent.change(date, { target: { value: '2001-01-01' } });
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(date).toHaveValue('2001-01-01');
    fireEvent.change(date, { target: { value: initial } });
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leaving an untouched form does not warn for its default date', async () => {
    renderPage();
    await screen.findByLabelText(/Start date/);
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Leave discards the typed learner details and navigates away', async () => {
    renderPage();
    await fillLearner();

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
  });

  it('a refused check keeps every typed field and shows the refusal; leaving still warns', async () => {
    http.post.mockRejectedValueOnce(httpError(409, 'LEARNER_ONBOARD_NUMBER_CONFLICT'));
    renderPage();
    await fillLearner();
    fireEvent.click(screen.getByRole('button', { name: 'Check details' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Learner number already used');
    expect(screen.getByLabelText('Last name')).toHaveValue('Otieno');

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('a saved learner does not warn when leaving', async () => {
    http.post
      .mockResolvedValueOnce({
        data: { mode: 'validate', outcome: 'VALID', learner_action: 'CREATE', learner_id: null },
      })
      .mockResolvedValueOnce({
        data: {
          mode: 'commit',
          outcome: 'CREATED',
          learner_action: 'CREATE',
          learner_id: 'l-1',
          membership: { status: 'active' },
        },
      });
    renderPage();
    await fillLearner();
    fireEvent.click(screen.getByRole('button', { name: 'Check details' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save learner' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Save learner' }));
    expect(await screen.findByText('The learner record was created.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
