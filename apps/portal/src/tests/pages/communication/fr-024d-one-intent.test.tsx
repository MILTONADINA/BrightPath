/**
 * features/feature-09 FR-024.d: one intent for one content, through a refused
 * answer and an undone edit; the appeal outcome sends the version read.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ORG_ID, apiError, getStub, renderWithProviders, setOnline } from './comm-test-utils';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
vi.mock('@/lib/backend-api', async () => ({
  backendApi: (await import('@/lib/api/backendApi')).backendApi,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1' }, getCurrentOrganizationId: () => ORG_ID }),
}));

import { backendApi } from '@/lib/api/backendApi';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import ModerationWorkspacePage from '@/pages/communication/moderation/ModerationWorkspacePage';

const REPORT = '33333333-3333-4333-8333-333333333333';
const step = (seq: number, kind: string, outcome: string) => ({
  id: `s${seq}`,
  seq,
  kind,
  outcome,
  reasons: 'r',
  created_at: '2026-11-01T00:00:00Z',
});
const kase = {
  report_id: REPORT,
  state: 'appealed',
  purpose: 'abuse',
  reason_code: 'harassment',
  evidence_digest: 'sha256:abc',
  steps: [step(1, 'DECISION', 'violation'), step(2, 'APPEAL', 'filed')],
};

describe('FR-024.d one intent for one content', () => {
  beforeEach(() => {
    __resetProjectionStoreForTests();
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    setOnline(true);
    vi.mocked(backendApi.get).mockImplementation(
      getStub(['communication.moderation.view', 'communication.moderation.appeal.resolve'], {
        [`/communication/moderation/cases/${REPORT}`]: kase,
      }) as never,
    );
  });

  it('keeps the intent over a lost answer and an undone edit, and sends the version read', async () => {
    vi.mocked(backendApi.post).mockRejectedValue(apiError('BOOM', 500));
    renderWithProviders(<ModerationWorkspacePage />, { route: `/?case=${REPORT}` });
    await userEvent.click(await screen.findByLabelText(/Appeal upheld/));
    const reasons = screen.getByLabelText(/^Reasons/);
    const submit = () => userEvent.click(screen.getByRole('button', { name: 'Record appeal outcome' }));
    await userEvent.type(reasons, 'seen');
    await submit();
    await submit();
    await userEvent.type(reasons, 'x');
    await submit();
    await userEvent.type(reasons, '{backspace}');
    await submit();

    const bodies = vi.mocked(backendApi.post).mock.calls.map(
      ([, body]) => body as { intent_id: string; reviewed_version: number },
    );
    expect(bodies).toHaveLength(4);
    const [first, again, edited, undone] = bodies.map((b) => b.intent_id);
    expect(again).toBe(first);
    expect(edited).not.toBe(first);
    expect(undone).toBe(first);
    expect(bodies[0].reviewed_version).toBe(2);
  });
});
