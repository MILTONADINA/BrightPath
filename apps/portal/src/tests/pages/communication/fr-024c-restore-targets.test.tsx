/**
 * features/feature-09 FR-024.c: the restore form picks targets from the case and
 * has no typed reference; the list header shows the cases with no school.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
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
const DECISION = '44444444-4444-4444-8444-444444444444';
const RECIPIENT = '55555555-5555-4555-8555-555555555555';
const TARGETS = `/communication/moderation/decisions/${DECISION}/remedy-targets`;
const VIEW = 'communication.moderation.view';
const RESTORE = 'communication.moderation.restore';

const steps = [{ id: DECISION, seq: 1, kind: 'DECISION', outcome: 'violation', reasons: 'r', created_at: '2026-11-01T00:00:00Z' }];
const kase = { report_id: REPORT, state: 'appeal_resolved', purpose: 'abuse', reason_code: 'harassment', evidence_digest: 'sha256:abc', steps };
const list = (meta: Record<string, unknown>) => ({ data: [], meta: { limit: 25, hasMore: false, nextCursor: null, ...meta } });

function openRestore(targets: unknown) {
  vi.mocked(backendApi.get).mockImplementation(
    getStub([VIEW, RESTORE], {
      [`/communication/moderation/cases/${REPORT}`]: kase,
      [TARGETS]: targets,
    }) as never,
  );
  renderWithProviders(<ModerationWorkspacePage />, { route: `/?case=${REPORT}` });
}

const restoreForm = async () =>
  (await screen.findByRole('heading', { name: 'Restoration' })).closest('form') as HTMLElement;

describe('FR-024.c restore targets are picked from the case', () => {
  beforeEach(() => {
    __resetProjectionStoreForTests();
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    setOnline(true);
  });

  it('offers the case targets, has no reference field and sends the picked one', async () => {
    openRestore({
      data: [{ kind: 'message_visibility', target_ref: RECIPIENT, label: 'Recipient 1', purpose: null }],
      complete: true,
    });
    vi.mocked(backendApi.post).mockResolvedValue({ data: { step: {}, remedies: [] } } as never);
    const form = await restoreForm();
    expect(within(form).queryByRole('textbox', { name: /Reference/ })).not.toBeInTheDocument();
    await userEvent.click(within(form).getByRole('combobox', { name: /Remedy/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Message visibility' }));
    await userEvent.click(within(form).getByRole('combobox', { name: /Applies to/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Recipient 1' }));
    await userEvent.type(within(form).getByLabelText(/^Reasons/), 'Appeal upheld.');
    await userEvent.click(within(form).getByRole('button', { name: 'Record restoration' }));
    const [path, body] = vi.mocked(backendApi.post).mock.calls[0];
    expect(path).toBe(`/communication/moderation/decisions/${DECISION}/restorations`);
    expect(body).toMatchObject({ remedies: [{ kind: 'message_visibility', target_ref: RECIPIENT }] });
  });

  it('shows a failed read as a failure with a retry, never as nothing to restore', async () => {
    openRestore(apiError('BOOM', 500));
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record restoration' })).not.toBeInTheDocument();
  });

  it('has no second-factor message of its own: the shared step-up asks', async () => {
    openRestore(apiError('SECURITY.STEP_UP.REQUIRED'));
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText(/second factor/i)).not.toBeInTheDocument();
  });

  it('says so when the list left targets out', async () => {
    openRestore({ data: [], complete: false });
    expect(await screen.findByText('Not every target of this case is listed.')).toBeInTheDocument();
  });
});

describe('FR-024.c the list header counts the cases with no school', () => {
  beforeEach(() => {
    __resetProjectionStoreForTests();
    vi.mocked(backendApi.get).mockReset();
    setOnline(true);
  });

  const open = (meta: Record<string, unknown>) => {
    vi.mocked(backendApi.get).mockImplementation(
      getStub(['communication.moderation.triage'], { '/communication/moderation/cases': list(meta) }) as never,
    );
    renderWithProviders(<ModerationWorkspacePage />);
  };

  it('shows the count the list returns', async () => {
    open({ without_school_count: 3 });
    expect(await screen.findByText('Cases with no school: 3')).toBeInTheDocument();
  });

  it('says it was not counted when the value is null', async () => {
    open({ without_school_count: null });
    expect(await screen.findByText('Cases with no school: not counted')).toBeInTheDocument();
  });

  it('shows nothing to a caller who is not given the count', async () => {
    open({});
    expect(await screen.findByText('No cases here.')).toBeInTheDocument();
    expect(screen.queryByText(/Cases with no school/)).not.toBeInTheDocument();
  });
});
