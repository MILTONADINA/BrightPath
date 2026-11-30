/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt;
 * local-only intent states its device-loss/RPO and revocation boundary") for
 * the grade draft screen (/grades/class-entry, BP-GRADE-DRAFT-001), the same
 * three assertions the attendance commit carries in
 * `attendance/g52-commit-receipt.test.tsx`:
 *
 * - no saved state is shown before the server's 2xx receipt;
 * - a dropped network (no response) and a 5xx leave an "outcome unknown"
 *   state, never a saved one, and the retry reuses the same intent id;
 * - the screen says unsaved entries live only on this page and are lost with
 *   the tab, and a same-tab reload honestly comes back without them.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title?: string }) => <div data-testid="read-error">{title}</div>,
}));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';
const L2 = '33333333-3333-4333-8333-333333333333';

function version(over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: 'v', assessment_id: A, learner_id: L1, version: 1, state: 'DRAFT', source: 'PORTAL',
    value: '40', value_status: 'ENTERED', max_value: '50', base_version: null,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
    acted_by: 'u1', acted_at: '2026-11-01T00:00:00.000Z', ...over,
  };
}

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const serverError = () => ({
  response: { status: 502, data: { error: { code: 'UPSTREAM', message: 'bad gateway' } } },
});

const SAVED_WORDING = /draft saved/i;

function renderEntry() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GradeLifecycleEntry
        assessmentId={A}
        assessmentName="Term 1 Maths"
        maxValue="50"
        learners={[{ learnerId: L1, label: 'Ama Mensah' }, { learnerId: L2, label: 'Kofi Boateng' }]}
        latestVersions={[]}
        bulkAvailability={{ enabled: false, reason: 'off' }}
        onReloadScale={vi.fn()}
        onReloadCohort={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

async function typeAndSave(user: ReturnType<typeof userEvent.setup>, value: string) {
  const input = await screen.findByLabelText('Score for Ama Mensah');
  await user.type(input, value);
  await user.click(screen.getByRole('button', { name: 'Save draft for Ama Mensah' }));
  return input;
}

describe('G5.2 grade draft: saved only with a server receipt', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.put.mockReset();
    api.post.mockReset();
  });

  it('shows no saved state while the save awaits its 2xx, then the server receipt', async () => {
    const user = userEvent.setup();
    let answer: (value: { data: GradeVersionView }) => void = () => undefined;
    api.put.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    renderEntry();
    await typeAndSave(user, '40');
    const row = screen.getByTestId(`grade-row-${L1}`);

    expect(within(row).getByText('Saving draft…')).toBeInTheDocument();
    expect(within(row).queryByText(SAVED_WORDING)).toBeNull();
    expect(within(row).getByTestId('grade-state-chip')).not.toHaveTextContent(/draft/i);

    await act(async () => answer({ data: version({ value: '40' }) }));
    await waitFor(() => expect(within(row).getByText(SAVED_WORDING)).toBeInTheDocument());
    expect(within(row).getByTestId('grade-state-chip')).toHaveTextContent('Draft · pending, not published');
  });

  it.each([
    ['a network drop (no response)', () => networkDrop()],
    ['a 5xx answer', () => serverError()],
  ])('leaves %s unknown, never saved, and retries the same intent', async (_name, failure) => {
    const user = userEvent.setup();
    api.put.mockRejectedValueOnce(failure()).mockResolvedValueOnce({ data: version({ value: '40' }) });
    renderEntry();
    const input = await typeAndSave(user, '40');
    const row = screen.getByTestId(`grade-row-${L1}`);

    expect(await within(row).findByText(/Save outcome unknown/)).toBeInTheDocument();
    expect(within(row).queryByText(SAVED_WORDING)).toBeNull();
    expect(within(row).getByTestId('grade-state-chip')).not.toHaveTextContent(/draft/i);
    expect(input).toHaveValue('40');

    await user.click(screen.getByRole('button', { name: 'Save draft for Ama Mensah' }));
    await waitFor(() => expect(within(row).getByText(SAVED_WORDING)).toBeInTheDocument());
    expect(api.put).toHaveBeenCalledTimes(2);
    expect(api.put.mock.calls[1][1].intent_id).toBe(api.put.mock.calls[0][1].intent_id);
  });

  it('says unsaved entries are lost with the tab; a same-tab reload comes back without them', async () => {
    const user = userEvent.setup();
    api.put.mockRejectedValueOnce(networkDrop());
    const first = renderEntry();
    expect(screen.getByTestId('assessment-binding')).toHaveTextContent(
      'Online only: unsaved entries are lost if you close this tab.',
    );
    await typeAndSave(user, '40');
    await screen.findByText(/Save outcome unknown/);

    first.unmount(); // the tab reloads
    renderEntry();
    const input = await screen.findByLabelText('Score for Ama Mensah');
    expect(input).toHaveValue('');
    expect(screen.queryByText(SAVED_WORDING)).toBeNull();
    expect(screen.queryByText(/Save outcome unknown/)).toBeNull();
  });
});
