/**
 * US-01.4: a teacher saves a grade draft against the exact assessment, scale
 * and base version; errors keep the authored intent; a draft never publishes.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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

function renderEntry(latest: Record<string, GradeVersionView | null>) {
  api.get.mockImplementation((url: string) => {
    const learner = url.split('/').pop() ?? '';
    const v = latest[learner];
    return Promise.resolve({ data: { items: v ? [v] : [] } });
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GradeLifecycleEntry
        assessmentId={A}
        assessmentName="Term 1 Maths"
        maxValue="50"
        learners={[{ learnerId: L1, label: 'Ama Mensah' }, { learnerId: L2, label: 'Kofi Boateng' }]}
        bulkAvailability={{ enabled: false, reason: 'off' }}
        onReloadScale={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

describe('US-01.4 save an authorized grade draft with exact provenance', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });

  it('shows the bound maximum, unit, policy binding and each base version', async () => {
    renderEntry({ [L1]: version({ version: 4 }), [L2]: null });
    const binding = await screen.findByTestId('assessment-binding');
    expect(binding).toHaveTextContent('Maximum score: 50');
    expect(binding).toHaveTextContent('Unit: marks');
    expect(binding).toHaveTextContent(/Policy version/);
    expect(within(screen.getByTestId(`grade-row-${L1}`)).getByText('4')).toBeInTheDocument();
    expect(within(screen.getByTestId(`grade-row-${L2}`)).getByText('none')).toBeInTheDocument();
  });

  it('labels a saved draft as pending, not published', async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ data: version({ learner_id: L2, value: '33' }) });
    renderEntry({ [L1]: version(), [L2]: null });
    const input = await screen.findByLabelText('Score for Kofi Boateng');
    await user.type(input, '33');
    await user.click(screen.getByRole('button', { name: 'Save draft for Kofi Boateng' }));
    const row = screen.getByTestId(`grade-row-${L2}`);
    await waitFor(() =>
      expect(within(row).getByTestId('grade-state-chip')).toHaveTextContent('Draft · pending, not published'),
    );
    expect(within(row).getByTestId('grade-state-chip')).not.toHaveTextContent(/^Published$/);
  });

  it('keeps the authored value when the server refuses a learner not on the roster', async () => {
    const user = userEvent.setup();
    api.put.mockRejectedValue({
      response: { status: 422, data: { error: { code: 'GRADE.LEARNER.NOT_ON_ROSTER', message: 'x' } } },
    });
    renderEntry({ [L1]: null, [L2]: null });
    const input = await screen.findByLabelText('Score for Ama Mensah');
    await user.type(input, '21');
    await user.click(screen.getByRole('button', { name: 'Save draft for Ama Mensah' }));
    expect(await screen.findByText('This learner is not on the assessment roster')).toBeInTheDocument();
    expect(input).toHaveValue('21');
  });

  it('a submitted (non-draftable) grade cannot be edited from the draft screen', async () => {
    renderEntry({ [L1]: version({ state: 'SUBMITTED' }), [L2]: null });
    expect(await screen.findByLabelText('Score for Ama Mensah')).toBeDisabled();
  });

  it('a new intent is used when the authored payload changes', async () => {
    const user = userEvent.setup();
    api.put
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({ data: version({ value: '41' }) });
    renderEntry({ [L1]: null, [L2]: null });
    const input = await screen.findByLabelText('Score for Ama Mensah');
    await user.type(input, '40');
    await user.click(screen.getByRole('button', { name: 'Save draft for Ama Mensah' }));
    await screen.findByText(/Save outcome unknown/);
    await user.clear(input);
    await user.type(input, '41');
    await user.click(screen.getByRole('button', { name: 'Save draft for Ama Mensah' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put.mock.calls[1][1].intent_id).not.toBe(api.put.mock.calls[0][1].intent_id);
  });
});
