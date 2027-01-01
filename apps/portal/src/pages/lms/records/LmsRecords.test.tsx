import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { sharedRoutes } from '@/routes/shared.routes';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { emittable } from '@/tests/support/capability-stand-in';

const http = vi.hoisted(() => ({ get: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: http }));
vi.mock('@/components/layout/RoleBasedLayout', async () => ({
  RoleBasedLayout: (await import('react-router-dom')).Outlet,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: '00000000-0000-4000-8000-000000000001', school_id: null },
    roles: [],
    grantSchools: [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false, error: null, refetch: vi.fn(), shouldRedirect: false, redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));

interface Sent { method: string; url: string; data?: Record<string, unknown> }
const row = (over: object) => ({
  id: 'draft-1', action: 'set', summary: 'Stored record', reason: 'Why', evidenceRef: 'Ref',
  baseVersion: 0, version: null, draftedByMe: false, newest: true, ...over,
});
let history: object[];
const writes: Sent[] = [];
let lost = false;

beforeEach(() => {
  history = [];
  writes.length = 0;
  lost = false;
  http.request.mockReset().mockImplementation(async (sent: Sent & { params?: { kind?: string } }) => {
    if (sent.method.toUpperCase() === 'POST') {
      writes.push(sent);
      if (lost) {
        lost = false;
        throw new Error('lost');
      }
      return { data: { id: 'draft-1', baseVersion: 0 } };
    }
    if (sent.url.endsWith('/choices')) {
      const kind = sent.params?.kind;
      return { data: { items: [{ id: `${kind}-1`, label: `Pick ${kind}` }], nextAfter: null } };
    }
    return { data: { items: history, nextAfter: null } };
  });
});

function Menu() {
  return useRoutes([{ path: '/', element: <AppSidebar /> }, ...sharedRoutes]);
}
async function openFromMenu(grant: string, entry: RegExp) {
  __resetProjectionStoreForTests();
  const ids = emittable([grant]);
  http.get.mockResolvedValue({ data: {
    release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
    items: [...ids].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
    meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
  } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><Menu /></MemoryRouter>
    </QueryClientProvider>,
  );
  await userEvent.click(await screen.findByRole('link', { name: entry }));
}
async function pick(label: RegExp, option: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: label }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}
async function evidence() {
  await userEvent.type(screen.getByLabelText('Reason'), 'Agreed');
  await userEvent.type(screen.getByLabelText('Evidence reference'), 'minutes-1');
}

describe('J183 J186 J189 screens', () => {
  it('J183 drafts from an empty history and keeps one intent through a lost answer', async () => {
    await openFromMenu('lms.discussion.policy.draft', /Discussion policy/);
    await screen.findByText(/No records yet/);
    await userEvent.type(screen.getByLabelText('Appeal window in days'), '7');
    await pick(/Replies under/, 'Hidden');
    await evidence();
    lost = true;
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByRole('alert');
    await userEvent.type(screen.getByLabelText('Reason'), ' ');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    expect(writes[0].url).toBe('/lms/discussion-policies/drafts');
    expect(writes[0].data).toMatchObject({ action: 'set', appealWindowDays: 7, quarantineHidesDescendants: true });
    expect(writes[1].data).toEqual(writes[0].data);
  });

  it('J186 picks every reference from a list', async () => {
    await openFromMenu('lms.completion.evidence.draft', /Completion records/);
    await pick(/Course/, 'Pick course');
    await pick(/Module/, 'Pick module');
    await pick(/Learner/, 'Pick learner');
    await evidence();
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText(/Draft saved/);
    expect(writes[0].data).toMatchObject({ courseId: 'course-1', moduleId: 'module-1', learnerId: 'learner-1' });
  });

  it('J189 a publisher alone reaches the screen and publishes the newest draft', async () => {
    history = [row({}), row({ id: 'old', newest: false })];
    await openFromMenu('lms.media.representation.record', /Lesson media versions/);
    const buttons = await screen.findAllByRole('button', { name: 'Publish' });
    expect(buttons).toHaveLength(1);
    await userEvent.click(buttons[0]);
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].url).toBe('/lms/media-representations/drafts/draft-1/publish');
    expect(writes[0].data).toMatchObject({ baseVersion: 0 });
  });

  it('offers a withdrawal draft on a published record and no self-publish', async () => {
    history = [row({ version: 1 }), row({ id: 'mine', draftedByMe: true })];
    await openFromMenu('lms.discussion.policy.publish', /Discussion policy/);
    await userEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Why withdraw'), 'Replaced');
    await userEvent.type(screen.getByLabelText('Withdrawal evidence'), 'minutes-2');
    await userEvent.click(screen.getByRole('button', { name: 'Save withdrawal draft' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].data).toMatchObject({ action: 'withdraw', targetDraftId: 'draft-1' });
  });
});
