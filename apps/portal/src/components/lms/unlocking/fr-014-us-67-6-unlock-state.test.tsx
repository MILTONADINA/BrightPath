import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Rows FR-014 and US-67.6 (BP-BLUEPRINT-0662-001): module access is shown only
// from the server's unlock state (which prerequisite blocks which module);
// sequential unlocking looks unavailable unless the server reports a saved
// graph; a cycle refusal names the offending edge; the override path needs a
// reason, is shown only with a server-granted capability, sends an intent and
// shows the history the server returns.

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post, put } }));

import { UnlockStateList } from './UnlockStateList';
import { PrerequisiteGraphEditor } from './PrerequisiteGraphEditor';

const COURSE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SCHOOL = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LABELS = { [A]: 'Module A', [B]: 'Module B' };

function failure(code: string, status: number, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, data: null, error: { code, message: 'refused', details } } },
  });
}

function withClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('FR-014 / US-67.6 sequential unlocking (portal)', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    put.mockReset();
  });

  it('shows which prerequisite blocks each module, only from the server state', async () => {
    get.mockResolvedValueOnce({
      data: {
        course_id: COURSE,
        graph_version: 2,
        modules: [
          { module_id: A, unlocked: false, blocked_by: [B] },
          { module_id: B, unlocked: true, blocked_by: [] },
        ],
      },
    });
    withClient(<UnlockStateList courseId={COURSE} organizationId={SCHOOL} moduleLabels={LABELS} />);
    expect(await screen.findByText(/locked — complete first: module b/i)).toBeInTheDocument();
    expect(screen.getByText(/^unlocked$/i)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/lms/courses/${COURSE}/unlock-state`, {
      params: { organization_id: SCHOOL },
    });
    // Deny by default: no override control without a server-granted capability.
    expect(screen.queryByRole('button', { name: /correct unlocking/i })).toBeNull();
  });

  it('looks unavailable when no graph is saved or a disabled/release/capability code answers', async () => {
    get.mockResolvedValueOnce({ data: { course_id: COURSE, graph_version: 0, modules: [] } });
    const first = withClient(<UnlockStateList courseId={COURSE} organizationId={SCHOOL} />);
    expect(await screen.findByText(/sequential unlocking is unavailable/i)).toBeInTheDocument();
    first.unmount();
    for (const [code, status] of [
      ['RELEASE_AUTHORITY_UNAVAILABLE', 503],
      ['RELEASE.OPERATION.DISABLED', 404],
      ['FORBIDDEN', 403],
    ] as const) {
      get.mockReset();
      get.mockRejectedValueOnce(failure(code, status));
      const view = withClient(<UnlockStateList courseId={COURSE} organizationId={SCHOOL} />);
      expect(await screen.findByText(/sequential unlocking is unavailable/i)).toBeInTheDocument();
      view.unmount();
    }
  });

  it('names the offending edge when the server refuses a cycle', async () => {
    put.mockRejectedValueOnce(
      failure('LMS.PREREQUISITE.CYCLE', 422, { edge: { module_id: B, requires_module_id: A } }),
    );
    withClient(
      <PrerequisiteGraphEditor
        courseId={COURSE}
        organizationId={SCHOOL}
        baseVersion={2}
        modules={[{ id: A, label: 'Module A' }, { id: B, label: 'Module B' }]}
        initialEdges={[{ module_id: A, requires_module_id: B }, { module_id: B, requires_module_id: A }]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /save prerequisites/i }));
    expect(await screen.findByText(/contains a cycle/i)).toBeInTheDocument();
    expect(screen.getByText(/“module b requires module a” closes the cycle/i)).toBeInTheDocument();
    const [path, body, config] = put.mock.calls[0];
    expect(path).toBe(`/lms/courses/${COURSE}/prerequisites`);
    expect(body).toMatchObject({ organization_id: SCHOOL, base_version: 2, intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('records a reasoned override through a keyboard-operable dialog and shows the retained history', async () => {
    const state = {
      data: { course_id: COURSE, graph_version: 3, modules: [{ module_id: A, unlocked: false, blocked_by: [B] }] },
    };
    get.mockResolvedValue(state);
    post.mockResolvedValueOnce({ data: { override_id: 'o-2', supersedes_id: 'o-1' } });
    withClient(<UnlockStateList courseId={COURSE} organizationId={SCHOOL} moduleLabels={LABELS} canOverride />);
    const trigger = await screen.findByRole('button', { name: /correct unlocking for module a/i });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: /record override/i });
    fireEvent.change(within(dialog).getByLabelText(/corrected graph version/i), { target: { value: '2' } });
    expect(submit).toBeDisabled(); // a reason is required
    fireEvent.change(within(dialog).getByLabelText(/reason/i), { target: { value: 'Edge added in error' } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    expect(await within(dialog).findByText(/replaces the earlier override o-1/i)).toBeInTheDocument();
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/lms/courses/${COURSE}/overrides`);
    expect(body).toEqual({
      intent_id: expect.any(String),
      organization_id: SCHOOL,
      kind: 'prerequisite',
      module_id: A,
      corrected_version: 2,
      reason: 'Edge added in error',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    fireEvent.click(within(dialog).getByRole('button', { name: /close/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /correct unlocking for module a/i })).toHaveFocus(),
    );
  });
});
