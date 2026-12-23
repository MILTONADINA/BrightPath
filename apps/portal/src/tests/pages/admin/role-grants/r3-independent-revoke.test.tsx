import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RoleGrantsPage from '@/pages/admin/role-grants/RoleGrantsPage';
import { expectGuardedReplacement } from '@/tests/components/unsaved-input/in-place-replacement';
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
function page() {
  return (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RoleGrantsPage />
    </QueryClientProvider>
  );
}
async function refusedRevoke() {
  fireEvent.click(await screen.findByRole('button', { name: 'Revoke access' }));
  fireEvent.change(screen.getByLabelText('Reason (optional)'), {
    target: { value: 'Scope changed' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm revocation' }));
  await screen.findByRole('button', { name: 'Start a corrected request' });
  fireEvent.click(screen.getByRole('button', { name: 'Start a corrected request' }));
}
async function correctedRevoke() {
  renderWithLeaveProbe(page());
  await refusedRevoke();
}
async function enterIssue() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled());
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
describe('R3 independent revoke correction probe', () => {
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

  it('correcting a definitely refused revocation cannot silently disarm navigation', async () => {
    api.post.mockRejectedValue(refusal);
    await correctedRevoke();
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
  });
  it('reopening a corrected revocation retains its target and authored reason', async () => {
    api.post.mockRejectedValue(refusal);
    await correctedRevoke();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
    expect(screen.getByLabelText('Reason (optional)')).toHaveValue('Scope changed');
    expect(screen.getByRole('dialog', { name: 'Remove this access?' })).toHaveTextContent(
      'grant-1'
    );
  });
  it.each(['revoke', 'issue'])(
    'a successful sibling request must not discard a corrected %s draft',
    async (draftKind) => {
      api.post.mockRejectedValueOnce(refusal).mockResolvedValue({ data: grant });
      if (draftKind === 'revoke') {
        await correctedRevoke();
        await enterIssue();
        await screen.findByText('Access granted.');
      } else {
        renderWithLeaveProbe(page());
        await enterIssue();
        fireEvent.click(await screen.findByRole('button', { name: 'Start a corrected request' }));
        fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm revocation' }));
        await screen.findByText(
          'Access removed. Other grants and the staff account are unchanged.'
        );
      }
      fireEvent.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME, hidden: true }));
      expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      if (draftKind === 'revoke') {
        fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
        expect(screen.getByLabelText('Reason (optional)')).toHaveValue('Scope changed');
      } else {
        fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
        expect(screen.getByLabelText('Role')).toHaveValue('finance_preparer');
        expect(screen.getByLabelText(/^Effective start/)).toHaveValue('2026-12-03T08:00');
      }
    }
  );
  it('replacing a corrected revocation target requires Stay or discard', async () => {
    api.post.mockRejectedValue(refusal);
    await expectGuardedReplacement({
      page: page(),
      prepare: async () => {
        await screen.findByRole('button', { name: 'Revoke access' });
      },
      dirty: async () => {
        await refusedRevoke();
        api.get.mockResolvedValue({
          data: {
            data: [{ ...grant, id: 'grant-2' }],
            meta: { total: 1, page: 1, limit: 25, hasMore: false },
          },
        });
        fireEvent.change(screen.getByLabelText('Access status'), { target: { value: 'all' } });
        await screen.findByText('All', { selector: 'option' });
        await waitFor(() =>
          expect(screen.getByRole('button', { name: 'Revoke access' })).toBeEnabled()
        );
      },
      replace: () => {
        fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
      },
      retained: () =>
        expect(screen.queryByRole('dialog', { name: 'Remove this access?' })).toBeNull(),
      discarded: () => {
        expect(screen.getByRole('dialog', { name: 'Remove this access?' })).toHaveTextContent(
          'grant-2'
        );
        expect(screen.getByLabelText('Reason (optional)')).toHaveValue('');
      },
    });
  });
});
