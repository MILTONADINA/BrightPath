/**
 * J136 AC4: the operator chooses the tenant and the draft from server lists, a
 * failed read is never shown as empty and the drafter is offered no publish
 * control.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
// Both writes need a fresh FR-049 step-up; the double runs the write.
const stepUp = vi.fn((_purpose: string, operation: () => Promise<unknown>) => operation());
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ runWithStepUp: stepUp }) }));

import CancellationPoliciesPage from './CancellationPoliciesPage';

const BASE = '/platform/commercial-policies/cancellation';
const TENANT = '11111111-1111-4111-8111-111111111111';

const page = (data: unknown[], nextCursor: string | null = null) => ({
  data: { data, meta: { limit: 100, hasMore: nextCursor !== null, nextCursor } },
});

const draft = (id: string, draftedBy: string, publishedAt: string | null = null) => ({
  id,
  tenant_id: TENANT,
  notice_period_days: 30,
  appeal_period_days: 14,
  reactivation_window_days: 60,
  retained_paths: ['security', 'export'],
  source_ref: `ref-${id}`,
  effective_from: null,
  valid_to: null,
  reason: `reason ${id}`,
  drafted_by: draftedBy,
  created_at: '2026-12-01T00:00:00.000Z',
  published_at: publishedAt,
});

function serve(drafts: unknown[], tenantCursor: string | null = null) {
  mockGet.mockImplementation((path: string, options?: { params?: { cursor?: string } }) => {
    if (path === `${BASE}/tenants`) {
      if (options?.params?.cursor) return Promise.resolve(page([{ id: 't2', name: 'Baraka School' }]));
      return Promise.resolve(page([{ id: TENANT, name: 'Amani Academy' }], tenantCursor));
    }
    if (path === `${BASE}/tenants/${TENANT}/drafts`) return Promise.resolve(page(drafts));
    return Promise.reject(new Error(`unexpected ${path}`));
  });
}

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CancellationPoliciesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function chooseTenant(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('combobox', { name: /tenant/i }));
  await user.click(await screen.findByRole('option', { name: 'Amani Academy' }));
}

describe('J136 AC4 cancellation policies page', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    stepUp.mockClear();
  });

  it('offers publication of another person\'s draft and never of your own', async () => {
    serve([draft('d-mine', 'me'), draft('d-other', 'them'), draft('d-done', 'them', '2026-12-02T00:00:00.000Z')]);
    mockPost.mockResolvedValue({ data: { version: 1 } });
    const user = userEvent.setup();
    mount();
    await chooseTenant(user);

    const rows = await screen.findAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).queryByRole('button', { name: /publish/i })).not.toBeInTheDocument();
    expect(rows[0]).toHaveTextContent('Another operator must publish your draft.');
    expect(within(rows[2]).queryByRole('button', { name: /publish/i })).not.toBeInTheDocument();
    expect(rows[2]).toHaveTextContent('Published');

    await user.click(within(rows[1]).getByRole('button', { name: 'Publish' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish policy' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body] = mockPost.mock.calls[0] as [string, { intent_id: string }];
    expect(path).toBe(`${BASE}/drafts/d-other/publication`);
    expect(body.intent_id).toBeTruthy();
    expect(stepUp).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE', expect.any(Function));
  });

  it('drafts what the operator typed, with no default term, and no id field', async () => {
    serve([]);
    mockPost.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    mount();
    await chooseTenant(user);
    await screen.findByText('No cancellation policy has been drafted for this tenant.');

    const notice = screen.getByRole('spinbutton', { name: /notice period/i });
    expect(notice).toHaveValue(null);
    for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked();
    expect(screen.queryByRole('textbox', { name: /\bid\b/i })).not.toBeInTheDocument();

    const save = screen.getByRole('button', { name: 'Save draft' });
    expect(save).toBeDisabled();
    await user.type(notice, '30');
    await user.type(screen.getByRole('spinbutton', { name: /appeal period/i }), '0');
    await user.type(screen.getByRole('spinbutton', { name: /reactivation window/i }), '60');
    await user.click(screen.getByRole('checkbox', { name: 'Data export' }));
    await user.type(screen.getByRole('textbox', { name: /source reference/i }), 'board-minute-4');
    await user.type(screen.getByRole('textbox', { name: /reason/i }), 'First policy');
    await user.click(save);

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body] = mockPost.mock.calls[0] as [string, Record<string, unknown>];
    expect(path).toBe(`${BASE}/tenants/${TENANT}/drafts`);
    expect(body).toEqual({
      intent_id: expect.any(String) as string,
      notice_period_days: 30,
      appeal_period_days: 0,
      reactivation_window_days: 60,
      retained_paths: ['export'],
      source_ref: 'board-minute-4',
      reason: 'First policy',
    });
    expect(stepUp).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE', expect.any(Function));
  });

  it('keeps a failed draft read distinct from an empty list and offers a retry', async () => {
    serve([]);
    const served = mockGet.getMockImplementation() as (p: string) => Promise<unknown>;
    mockGet.mockImplementation((path: string) =>
      path.endsWith('/drafts') ? Promise.reject(new Error('down')) : served(path),
    );
    const user = userEvent.setup();
    mount();
    await chooseTenant(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText('No cancellation policy has been drafted for this tenant.')).not.toBeInTheDocument();
  });

  it('says the screen is not in the release when the backend says so', async () => {
    mockGet.mockRejectedValue(
      Object.assign(new Error('x'), {
        response: { status: 503, data: { error: { code: 'RELEASE.AUTHORITY.UNAVAILABLE' } } },
      }),
    );
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent("This is not available in your school's release.");
  });

  it('never presents the first tenant page as the whole list', async () => {
    serve([], 'next');
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Load more tenants' }));
    await user.click(screen.getByRole('combobox', { name: /tenant/i }));
    expect(await screen.findByRole('option', { name: 'Baraka School' })).toBeInTheDocument();
  });
});
