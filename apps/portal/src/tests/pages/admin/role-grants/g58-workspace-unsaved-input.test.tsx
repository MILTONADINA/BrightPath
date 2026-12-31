import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RoleGrantsPage from '@/pages/admin/role-grants/RoleGrantsPage';
import {
  ELSEWHERE_TEXT,
  LEAVE_PROBE_NAME,
  renderWithLeaveProbe,
} from '@/tests/components/unsaved-input/guarded-screen-harness';
import { emittable } from '@/tests/support/capability-stand-in';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'actor', tenant_id: 'tenant' },
    getCurrentOrganizationId: () => 'school-1',
  }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({
    status: 'ready',
    fetchedAtMs: Date.now(),
    admitted: emittable(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']),
  }),
}));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({
    runWithStepUp: (_purpose: string, action: () => Promise<unknown>) => action(),
  }),
}));
const grant = {
  id: 'grant-1',
  principal_id: 'staff-1',
  principal_display_name: 'Ada Staff',
  school_id: 'school-1',
  role: 'teacher',
  operations: [],
  granted_by: { id: 'actor', display_name: 'Administrator' },
  granted_at: '2026-12-01T08:00:00Z',
  effective_from: '2026-12-03T08:00:00Z',
  effective_to: null,
  state: 'ACTIVE',
  revoked_at: null,
  revocation_reason: null,
};
const refusal = { response: { status: 409, data: { error: { code: 'ACCESS.GRANT.DUPLICATE' } } } };
async function mount() {
  renderWithLeaveProbe(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RoleGrantsPage />
    </QueryClientProvider>
  );
  // Query readiness is fixture setup, not a network-latency acceptance threshold.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled(), {
    timeout: 10_000,
  });
}
async function issue() {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
  fireEvent.change(screen.getByLabelText(/^Staff member/), { target: { value: 'staff-1' } });
  fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'finance_preparer' } });
  fireEvent.change(screen.getByLabelText(/^Effective start/), {
    target: { value: '2026-12-03T08:00' },
  });
  fireEvent.change(screen.getByLabelText(/^Effective end/), {
    target: { value: '2026-12-04T08:00' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm grant' }));
}
async function stayAfterNavigation() {
  fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME, hidden: true }));
  expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
  expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Leave this page?' })).toBeNull()
  );
}
describe('G5.8 real grant workspace request custody', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation(async (url: string) => ({
      data: {
        data: url.endsWith('/candidates')
          ? [{ id: 'staff-1', display_name: 'Ada Staff' }]
          : [grant],
        meta: { total: 1, page: 1, limit: 25, hasMore: false },
      },
    }));
    api.post.mockReset();
    api.post.mockResolvedValue({ data: grant });
  });
  it('a refused issue stays guarded and a corrected request retains all authored fields', async () => {
    api.post.mockRejectedValue(refusal);
    await issue();
    await screen.findByRole('button', { name: 'Retry same request' });
    await stayAfterNavigation();
    fireEvent.click(screen.getByRole('button', { name: 'Start a corrected request' }));
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
    expect(screen.getByLabelText(/^Staff member/)).toHaveValue('staff-1');
    expect(screen.getByLabelText('Role')).toHaveValue('finance_preparer');
    expect(screen.getByLabelText(/^Effective start/)).toHaveValue('2026-12-03T08:00');
    expect(screen.getByLabelText(/^Effective end/)).toHaveValue('2026-12-04T08:00');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
  });
  it('an indeterminate issue stays guarded through a refused retry and reuses the exact request', async () => {
    api.post.mockRejectedValueOnce(new Error('Lost response')).mockRejectedValueOnce(refusal);
    await issue();
    await screen.findByRole('button', { name: 'Retry same request' });
    await stayAfterNavigation();
    fireEvent.click(screen.getByRole('button', { name: 'Retry same request' }));
    await screen.findByText(/already has this role/);
    expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    expect(screen.queryByRole('button', { name: 'Start a corrected request' })).toBeNull();
    await stayAfterNavigation();
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
  });
  it('a pending issue is guarded until an authoritative success, which clears the draft', async () => {
    let accept: ((value: { data: typeof grant }) => void) | undefined;
    api.post.mockImplementation(
      () =>
        new Promise<{ data: typeof grant }>((resolve) => {
          accept = resolve;
        })
    );
    await issue();
    await screen.findByText('Verifying and sending access change…');
    await stayAfterNavigation();
    accept?.({ data: grant });
    await screen.findByText('Access granted.');
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it.each(['Cancel', 'Escape', 'backdrop', 'navigation'])(
    'guards a revoke reason on %s; Stay retains it and discard exits',
    async (exit) => {
      await mount();
      fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
      fireEvent.change(screen.getByLabelText('Reason (optional)'), {
        target: { value: 'Scope changed' },
      });
      const leave = () => {
        const dialog = screen.getByRole('dialog', { name: 'Remove this access?' });
        if (exit === 'Cancel') fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        else if (exit === 'Escape') fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
        else if (exit === 'backdrop') {
          const container = dialog.parentElement;
          if (!container) throw new Error('Dialog container missing');
          fireEvent.mouseDown(container);
          fireEvent.click(container);
        } else fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME, hidden: true }));
      };
      leave();
      expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Leave this page?' })).toBeNull()
      );
      expect(screen.getByLabelText('Reason (optional)')).toHaveValue('Scope changed');
      leave();
      fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(api.post).not.toHaveBeenCalled();
      if (exit === 'navigation')
        expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
      else {
        fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
        expect(screen.getByLabelText('Reason (optional)')).toHaveValue('');
      }
    }
  );
  it('a refused revocation keeps the reason and frozen request guarded', async () => {
    api.post.mockRejectedValue(refusal);
    await mount();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
    fireEvent.change(screen.getByLabelText('Reason (optional)'), {
      target: { value: 'Scope changed' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revocation' }));
    await screen.findByRole('button', { name: 'Retry same request' });
    await stayAfterNavigation();
    fireEvent.click(screen.getByRole('button', { name: 'Retry same request' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    expect(api.post.mock.calls[0][1].reason).toBe('Scope changed');
  });
});
