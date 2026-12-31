/**
 * US-09.2 moderation workspace (features/feature-09 FR-007 to FR-011). Written
 * per the owner order of 2026-11-10; not run until the whole platform is coded.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { latestDecisionId } from '@/lib/api/comm-moderation';
import { ORG_ID, UUID_RE, apiError, getStub, renderWithProviders, setOnline } from './comm-test-utils';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
// The named school grants come from GET /me/capabilities (FR-024.a), answered by
// getStub with the list each case hands it. The stand-in below is for the ids
// that are not named grants, which nothing publishes.
vi.mock('@/lib/backend-api', async () => ({
  backendApi: (await import('@/lib/api/backendApi')).backendApi,
}));
vi.mock('@/lib/api/comm-safety', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/comm-safety')>()),
  fetchCommCapabilities: async () => {
    const { backendApi } = await import('@/lib/api/backendApi');
    const { data } = await backendApi.get<{ capabilities: string[] }>('/communication/capabilities');
    return new Set(data.capabilities);
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1' }, getCurrentOrganizationId: () => ORG_ID }),
}));

import { backendApi } from '@/lib/api/backendApi';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import ModerationWorkspacePage from '@/pages/communication/moderation/ModerationWorkspacePage';

const REPORT = '33333333-3333-4333-8333-333333333333';
const DECISION = '44444444-4444-4444-8444-444444444444';

const summary = (state: string) => ({ report_id: REPORT, state, purpose: 'abuse', reason_code: 'harassment' });
const kase = (state: string, steps: unknown[] = []) => ({
  report_id: REPORT,
  state,
  purpose: 'abuse',
  reason_code: 'harassment',
  evidence_digest: 'sha256:abc',
  steps,
});

function stub(caps: string[], state: string, steps: unknown[] = []) {
  vi.mocked(backendApi.get).mockImplementation(
    getStub(caps, {
      '/communication/moderation/cases': { data: [summary(state)], meta: { limit: 25, hasMore: false, nextCursor: null } },
      [`/communication/moderation/cases/${REPORT}`]: kase(state, steps),
    }) as never,
  );
}

/** FR-024.a: a holder without triage has no list; the case comes from the link sent. */
function renderSentCase() {
  renderWithProviders(<ModerationWorkspacePage />, { route: `/?case=${REPORT}` });
}

async function openCase() {
  await userEvent.click(await screen.findByText(/Abuse · Harassment/));
}

describe('US-09.2 moderation workspace', () => {
  beforeEach(() => {
    __resetProjectionStoreForTests();
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    setOnline(true);
  });

  it('is denied without moderation.triage or view and never lists cases', async () => {
    stub([], 'reported');
    renderWithProviders(<ModerationWorkspacePage />);
    expect(await screen.findByText('You do not have access to this area.')).toBeInTheDocument();
    expect(vi.mocked(backendApi.get).mock.calls.some(([p]) => p === '/communication/moderation/cases')).toBe(false);
  });

  it('lists cases with the minimum projection and shows no content, only a digest', async () => {
    stub(['communication.moderation.view', 'communication.moderation.triage'], 'reported');
    renderWithProviders(<ModerationWorkspacePage />);
    await openCase();
    expect(await screen.findByText(/Evidence fingerprint/)).toBeInTheDocument();
    expect(screen.getByText(/The reported content is not shown here/)).toBeInTheDocument();
  });

  it('renders no tab or button for a capability the caller lacks (absent, not disabled)', async () => {
    stub(['communication.moderation.view'], 'reported');
    renderSentCase();
    await screen.findByText(/Evidence fingerprint/);
    expect(screen.queryByRole('tab', { name: 'Triage' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record triage' })).not.toBeInTheDocument();
  });

  it('shows a tab per held capability', async () => {
    stub(['communication.moderation.view', 'communication.moderation.triage'], 'reported');
    renderWithProviders(<ModerationWorkspacePage />);
    expect(await screen.findByRole('tab', { name: 'Triage' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Decisions' })).not.toBeInTheDocument();
  });

  it('requires reasons and sends intent_id with a matching Idempotency-Key', async () => {
    stub(['communication.moderation.view', 'communication.moderation.decide'], 'triaged');
    vi.mocked(backendApi.post).mockResolvedValue({ data: { id: 's1' } } as never);
    renderSentCase();
    await userEvent.click(await screen.findByLabelText('The rules were broken'));
    await userEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(screen.getByText(/Please write the reasons/)).toBeInTheDocument();
    expect(backendApi.post).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText(/Reasons/), 'Repeated threats in the thread.');
    await userEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    const [path, body, config] = vi.mocked(backendApi.post).mock.calls[0];
    expect(path).toBe(`/communication/moderation/cases/${REPORT}/decision`);
    expect(body).toMatchObject({ outcome: 'violation', reasons: 'Repeated threats in the thread.' });
    expect((body as { intent_id: string }).intent_id).toMatch(UUID_RE);
    expect(config).toEqual({ headers: { 'Idempotency-Key': (body as { intent_id: string }).intent_id } });
  });

  it('shows the conflict banner and removes the forms on a conflict code', async () => {
    stub(['communication.moderation.view', 'communication.moderation.decide'], 'triaged');
    vi.mocked(backendApi.post).mockRejectedValue(apiError('MODERATION_ACTOR_CONFLICTED'));
    renderSentCase();
    await userEvent.click(await screen.findByLabelText('The rules were not broken'));
    await userEvent.type(screen.getByLabelText(/Reasons/), 'No breach found.');
    await userEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    const banners = await screen.findAllByText('This case was passed to another reviewer because of a conflict.');
    expect(banners.length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Record decision' })).not.toBeInTheDocument();
  });

  it('restricts under the latest decision step', async () => {
    const steps = [
      { id: 'tri', seq: 1, kind: 'TRIAGE', outcome: 'accept', reasons: 'r', created_at: '2026-11-01T00:00:00Z' },
      { id: DECISION, seq: 2, kind: 'DECISION', outcome: 'violation', reasons: 'r', created_at: '2026-11-02T00:00:00Z' },
    ];
    expect(latestDecisionId(steps)).toBe(DECISION);
    stub(['communication.moderation.view', 'communication.moderation.restrict'], 'decided_violation', steps);
    vi.mocked(backendApi.post).mockResolvedValue({ data: {} } as never);
    renderSentCase();
    const form = (await screen.findByRole('heading', { name: 'Restriction' })).closest('form') as HTMLElement;
    await userEvent.click(within(form).getByRole('combobox'));
    await userEvent.click(await screen.findByRole('option', { name: 'Stop sending in this conversation' }));
    await userEvent.type(within(form).getByLabelText(/Duration in hours/), '48');
    await userEvent.type(within(form).getByLabelText(/^Conditions/), 'Use respectful language.');
    await userEvent.type(within(form).getByLabelText(/Notice to the restricted person/), 'You cannot send here for 48 hours.');
    await userEvent.type(within(form).getByLabelText(/^Reasons/), 'Violation confirmed.');
    await userEvent.click(within(form).getByRole('button', { name: 'Impose restriction' }));
    const [path, body] = vi.mocked(backendApi.post).mock.calls[0];
    expect(path).toBe(`/communication/moderation/decisions/${DECISION}/restrictions`);
    expect(body).toMatchObject({ scope: 'conversation_send', duration_hours: 48 });
  });

  it('shows the offline state and does not list cases offline', async () => {
    setOnline(false);
    stub(['communication.moderation.triage'], 'reported');
    renderWithProviders(<ModerationWorkspacePage />);
    expect(await screen.findByText('Online required; nothing is saved here')).toBeInTheDocument();
    expect(vi.mocked(backendApi.get).mock.calls.some(([p]) => p === '/communication/moderation/cases')).toBe(false);
  });
});
