/**
 * FR-004 (BP-GRADE-DRAFT-001): portal half of saving one learner grade draft
 * with exact base and provenance through the backend API.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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

function version(over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: 'v1', assessment_id: A, learner_id: L1, version: 1, state: 'DRAFT', source: 'PORTAL',
    value: '40', value_status: 'ENTERED', max_value: '50', base_version: null,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
    acted_by: 'u1', acted_at: '2026-11-01T00:00:00.000Z', ...over,
  };
}

function refusal(status: number, code: string, details: Record<string, unknown> | null = null) {
  return { response: { status, data: { success: false, data: null, error: { code, message: 'x', details } } } };
}

function renderEntry(latest: GradeVersionView | null = null) {
  api.get.mockResolvedValue({ data: { items: latest ? [latest] : [] } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GradeLifecycleEntry
        assessmentId={A}
        assessmentName="Term 1 Maths"
        maxValue="50"
        learners={[{ learnerId: L1, label: 'Ama Mensah' }]}
        latestVersions={latest ? [latest] : []}
        bulkAvailability={{ enabled: false, reason: 'off' }}
        onReloadScale={vi.fn()}
        onReloadCohort={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

const scoreInput = () => screen.findByLabelText('Score for Ama Mensah');
const saveButton = () => screen.getByRole('button', { name: 'Save draft for Ama Mensah' });

describe('FR-004 grade draft (portal)', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); api.post.mockReset(); });

  it('shows a blank cell as Not entered and never sends it as zero', async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ data: version({ value: null, value_status: 'NOT_ENTERED' }) });
    renderEntry();
    const input = await scoreInput();
    expect(input).toHaveAttribute('placeholder', 'Not entered');
    expect(screen.getByTestId('grade-state-chip')).toHaveTextContent('Not entered');
    await user.type(input, '5');
    await user.clear(input);
    await user.click(saveButton());
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const [, body] = api.put.mock.calls[0];
    expect(body.value).toBeNull();
    expect(body.value).not.toBe('0');
  });

  it('never saves on focus, blur or typing alone', async () => {
    const user = userEvent.setup();
    renderEntry();
    const input = await scoreInput();
    await user.click(input);
    await user.type(input, '12');
    await user.tab();
    expect(api.put).not.toHaveBeenCalled();
  });

  it('sends an exact decimal string, the base, the drafted maximum and the intent as Idempotency-Key', async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ data: version({ version: 2, value: '42.5', base_version: 1 }) });
    renderEntry(version());
    const input = await scoreInput();
    await user.clear(input);
    await user.type(input, '42.5');
    await user.click(saveButton());
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.put.mock.calls[0];
    expect(url).toBe(`/academic-publication/grades/drafts/${A}/${L1}`);
    expect(body).toEqual({ intent_id: expect.any(String), base_version: 1, value: '42.5', drafted_max_value: '50' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(Object.keys(body)).not.toContain('total');
  });

  it('refuses an out-of-range or malformed value locally and keeps the entry', async () => {
    const user = userEvent.setup();
    renderEntry();
    const input = await scoreInput();
    await user.type(input, '60');
    await user.click(saveButton());
    expect(await screen.findByText('Must be at most 50')).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, '-1');
    await user.click(saveButton());
    expect(await screen.findByText(/at most 4 decimal places/)).toBeInTheDocument();
    expect(input).toHaveValue('-1');
    expect(api.put).not.toHaveBeenCalled();
  });

  it('reuses the same intent when retrying after a lost response', async () => {
    const user = userEvent.setup();
    api.put.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: version() });
    renderEntry();
    const input = await scoreInput();
    await user.type(input, '40');
    await user.click(saveButton());
    expect(await screen.findByText(/Save outcome unknown/)).toBeInTheDocument();
    expect(input).toHaveValue('40');
    await user.click(screen.getByRole('button', { name: 'Save draft for Ama Mensah' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put.mock.calls[1][1].intent_id).toBe(api.put.mock.calls[0][1].intent_id);
  });

  it('opens a conflict showing the authored intent and the current server version on a stale base', async () => {
    const user = userEvent.setup();
    renderEntry(version());
    const input = await scoreInput();
    api.get.mockReset();
    api.get.mockResolvedValue({
      data: {
        assessment_id: A, max_value: '50', truncated: false,
        learners: [{ learner_id: L1, label: 'Ama Mensah' }],
        latest_versions: [version({ version: 3, value: '35' })],
      },
    });
    api.put.mockRejectedValue(refusal(409, 'GRADE.VERSION.STALE_BASE', { current_version: 3 }));
    await user.clear(input);
    await user.type(input, '44');
    await user.click(saveButton());
    const authored = await screen.findByTestId('conflict-authored');
    expect(authored).toHaveTextContent('44');
    expect(authored).toHaveTextContent('Based on version: 1');
    const current = screen.getByTestId('conflict-current');
    expect(current).toHaveTextContent('35');
    expect(current).toHaveTextContent('Version: 3');
    // BP-GRADE-DRAFT-001: the current version comes from the cohort read, never per-learner history.
    const paths = api.get.mock.calls.map((c) => String(c[0]));
    expect(paths).toContain(`/academic-publication/grades/drafts/${A}/cohort`);
    expect(paths.some((p) => p.includes('/grades/history/'))).toBe(false);
  });

  it('conflicts on a changed scale without rounding the entry', async () => {
    const user = userEvent.setup();
    renderEntry();
    const input = await scoreInput();
    api.put.mockRejectedValue(refusal(409, 'GRADE.SCALE.CHANGED'));
    await user.type(input, '49.75');
    await user.click(saveButton());
    expect(await screen.findByText('The assessment scale changed')).toBeInTheDocument();
    expect(screen.getByTestId('conflict-authored')).toHaveTextContent('49.75');
  });

  it('blocks entry when the assignment changed and keeps the typed value', async () => {
    const user = userEvent.setup();
    renderEntry();
    const input = await scoreInput();
    api.put.mockRejectedValue(refusal(403, 'GRADE.ASSIGNMENT.REQUIRED'));
    await user.type(input, '30');
    await user.click(saveButton());
    expect(await screen.findByTestId('assignment-changed')).toBeInTheDocument();
    expect(await scoreInput()).toHaveValue('30');
    expect(saveButton()).toBeDisabled();
  });
});
