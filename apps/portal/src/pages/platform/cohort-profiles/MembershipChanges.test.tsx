import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import MembershipChanges, { MEMBERSHIP_PATH, SIGNED_CHANGE_MISSING } from './MembershipChanges';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), requestStepUp: vi.fn(), admitted: new Set<string>() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: api.admitted, fetchedAtMs: 0 }),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => api }));

const tenant = '11111111-1111-4111-8111-111111111111';
let changes: unknown[] = [];
beforeEach(() => {
  vi.resetAllMocks();
  changes = [];
  api.requestStepUp.mockResolvedValue(true);
  api.post.mockResolvedValue({ data: {} });
  api.admitted = new Set(Object.values(NAV_OPERATION_BINDINGS));
  api.get.mockImplementation((path: string) => {
    const items = path.endsWith('/schools') ? [{ id: tenant, name: 'Hill School', cohort_key: null }]
      : path.endsWith('/cohorts') ? [{ cohort_key: 'pilot' }]
      : path.endsWith('/signed-changes') ? changes
      : [{ id: 'draft-1', cohort_key: 'pilot', status: 'ACTIVE', reason: 'joins the pilot' }];
    return Promise.resolve({ data: { items, next_cursor: null } });
  });
});
const open = async () => {
  render(<MembershipChanges />);
  fireEvent.click(await screen.findByRole('button', { name: /Hill School/ }));
};

it('AC5 says a signed release change is still missing and offers no publication', async () => {
  await open();
  expect(await screen.findByText(SIGNED_CHANGE_MISSING)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Publish/ })).not.toBeInTheDocument();
});

it('AC5 publishes with a listed signed change after a step-up, never a typed id', async () => {
  changes = [{ effect_id: 'effect-1', committed_at: '2026-12-31T10:00:00Z', signer_roles: ['OWNER_APPROVER'] }];
  await open();
  fireEvent.click(await screen.findByRole('button', { name: /Publish with the change signed .* by OWNER_APPROVER/ }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith(
    '/control/cohort-memberships/drafts/draft-1/publication',
    expect.objectContaining({ tenant_id: tenant, receipt_ref: 'effect-1' }),
  ));
  expect(api.requestStepUp).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE');
  expect(screen.queryByRole('textbox', { name: /receipt/i })).not.toBeInTheDocument();
});

it('AC5 sends nothing when the confirmation is cancelled', async () => {
  api.requestStepUp.mockResolvedValue(false);
  changes = [{ effect_id: 'effect-1', committed_at: '2026-12-31T10:00:00Z', signer_roles: ['OWNER_APPROVER'] }];
  await open();
  fireEvent.click(await screen.findByRole('button', { name: /Publish/ }));
  expect(await screen.findByText(/Nothing was sent/)).toBeInTheDocument();
  expect(api.post).not.toHaveBeenCalled();
});

it('AC4 an account the server would refuse sees a sentence and reads nothing', () => {
  api.admitted = new Set();
  render(<MembershipChanges />);
  expect(screen.getByText(/not available to your account/)).toBeInTheDocument();
  expect(api.get).not.toHaveBeenCalled();
  expect(NAV_OPERATION_BINDINGS[MEMBERSHIP_PATH]).toBe('release.cohort_membership.draft_list');
});

it('AC5 loads further cohort pages, never only the first', async () => {
  const first = api.get.getMockImplementation()!;
  api.get.mockImplementation((path: string, options?: { params?: { cursor?: string } }) =>
    path.endsWith('/cohorts')
      ? Promise.resolve({ data: options?.params?.cursor
        ? { items: [{ cohort_key: 'wider' }], next_cursor: null }
        : { items: [{ cohort_key: 'pilot' }], next_cursor: 'pilot' } })
      : first(path));
  await open();
  fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Cohort/ }));
  expect(await screen.findByRole('option', { name: 'wider' })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'pilot' })).toBeInTheDocument();
});
