/**
 * US-36.3: restrict, suspend, cancel and delete without confusing them. The
 * tenant lifecycle page reads GET /platform/tenants/:id/lifecycle
 * keyset-paged (<=100, Load more), shows control-plane facts only, offers
 * separately worded actions, links restriction rows to the restriction screen
 * and opens the lift dialog for a suspension row. Denied and offline states
 * are neutral.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: (...a: unknown[]) => mockGet(...a), post: vi.fn() } }));
// The page asks the capability projection whether to offer the invitation link.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: null }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));

import PlatformTenantLifecyclePage from '../PlatformTenantLifecyclePage';
import { SUSPENSION_ID, TENANT_ID, TENANT_NAME, refusal, renderWithClient } from './render-helpers';

const RESTRICTION_ID = '66666666-6666-4666-8666-666666666666';

function entry(source: string, id: string, subject: string, transition: string) {
  return { id, source, subject_id: subject, transition, occurred_at: '2026-11-01T08:00:00.000Z', effective_at: '2026-11-02T08:00:00.000Z', actor_id: null, reason: 'Ops review' };
}

function routeGet(lifecyclePages: unknown[]) {
  let page = 0;
  mockGet.mockImplementation((path: string) => {
    if (path === `/platform/tenants/${TENANT_ID}`) return Promise.resolve({ data: { id: TENANT_ID, name: TENANT_NAME } });
    if (path === `/platform/tenants/${TENANT_ID}/lifecycle`) return Promise.resolve({ data: lifecyclePages[page++] });
    return Promise.reject(refusal('RESOURCE.NOT_FOUND', 404));
  });
}

function renderPage() {
  return renderWithClient(<PlatformTenantLifecyclePage />, `/platform-admin/tenants/${TENANT_ID}/lifecycle`, '/platform-admin/tenants/:id/lifecycle');
}

describe('US-36.3 platform tenant lifecycle page', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('pages the timeline with Load more and distinct, separately worded actions', async () => {
    routeGet([
      { items: [entry('restriction', 'e1', RESTRICTION_ID, 'restricted')], next_cursor: 'cursor-1' },
      { items: [entry('cancellation', 'e2', 'c1', 'scheduled')], next_cursor: null },
    ]);
    renderPage();
    expect(await screen.findByText('Restriction: restricted')).toBeInTheDocument();
    const lifecycleCalls = () => mockGet.mock.calls.filter(([p]) => String(p).endsWith('/lifecycle'));
    expect(lifecycleCalls()[0][1].params).toEqual({ limit: 100 });
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Service cancellation: scheduled')).toBeInTheDocument();
    expect(lifecycleCalls()[1][1].params).toEqual({ limit: 100, cursor: 'cursor-1' });
    for (const name of ['Activate terms', 'Start trial', 'Suspend entitlements', 'Cancel service']) {
      expect(screen.getByRole('button', { name })).toBeEnabled();
    }
    expect(screen.getByRole('link', { name: 'Open restriction' })).toHaveAttribute(
      'href',
      `/platform-admin/tenants/${TENANT_ID}/restriction?restriction=${RESTRICTION_ID}`,
    );
    expect(screen.getByRole('button', { name: 'Execute plan' })).toBeDisabled();
    expect(document.body.textContent ?? '').not.toMatch(/\bdeleted\b/i);
  });

  it('opens the lift dialog for the chosen suspension and returns focus on cancel', async () => {
    routeGet([{ items: [entry('suspension', 'e3', SUSPENSION_ID, 'suspended')], next_cursor: null }]);
    renderPage();
    const lift = await screen.findByRole('button', { name: 'Lift this suspension' });
    await waitFor(() => expect(lift).toBeEnabled());
    lift.focus();
    fireEvent.click(lift);
    expect(await screen.findByRole('dialog', { name: `Lift the suspension for ${TENANT_NAME}` })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toBe(lift));
  });

  it('shows the neutral denied state when the timeline grant is missing', async () => {
    mockGet.mockImplementation((path: string) =>
      path.endsWith('/lifecycle')
        ? Promise.reject(refusal('LIFECYCLE.OPERATION.NOT_GRANTED', 403))
        : Promise.resolve({ data: { id: TENANT_ID, name: TENANT_NAME } }),
    );
    renderPage();
    expect(await screen.findByText('This action is not available for your account.')).toBeInTheDocument();
  });

  it('shows the empty timeline state', async () => {
    routeGet([{ items: [], next_cursor: null }]);
    renderPage();
    expect(await screen.findByText('No lifecycle events have been recorded for this tenant.')).toBeInTheDocument();
  });

  it('disables actions and says nothing was saved while offline', async () => {
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    routeGet([{ items: [], next_cursor: null }]);
    renderPage();
    expect((await screen.findAllByText(/You are offline; nothing was saved/)).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel service' })).toBeDisabled());
    spy.mockRestore();
  });
});
