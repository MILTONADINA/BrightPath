import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import ResearchFamiliesPage from './ResearchFamiliesPage';

// Feature 77 FR-029: the school-named research catalogue approver's way in and screen.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school-a' }) }));

const BASE = '/university/research-catalogue/school-a/activations';
const row = (over: object = {}) => ({
  id: 'act-1',
  family: 'BP-RESEARCH-001',
  profile_version: '2027.1',
  activated_at: '2027-01-04T08:00:00Z',
  activated_by: 'u1',
  reason: 'Board resolution 4',
  revoked_at: null,
  revoked_by: null,
  revoke_reason: null,
  live: true,
  ...over,
});
const page = (items: object[], next_cursor: string | null = null) => ({ data: { items, next_cursor } });
const refusal = (status: number, code: string) => ({ response: { status, data: { error: { code, message: 'no' } } } });

function show() {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <ResearchFamiliesPage />
    </QueryClientProvider>,
  );
}

function entries(admitted: string[]): string[] {
  const projection = { status: 'ready', admitted: new Set(admitted), fetchedAtMs: Date.now() } as unknown as CapabilityProjection;
  const shown: string[] = [];
  addBoundScreenNavItems(
    (item) => shown.push(item.href),
    (href) => routeAdmittedByGrant(href, projection),
  );
  return shown;
}

describe('FR-029 research families way in', () => {
  it('shows the menu entry to the named approver only', () => {
    expect(entries(['BP-BLUEPRINT-0595-001:APPROVE'])).toContain('/university/research/families');
    expect(entries(['BP-GRANT-ISSUE-001', 'BP-BLUEPRINT-0595-001'])).not.toContain('/university/research/families');
  });
});

describe('FR-029 research families screen', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('lists the history in words and loads the next page from the cursor', async () => {
    get.mockResolvedValueOnce(page([row()], 'act-1'));
    get.mockResolvedValueOnce(page([row({ id: 'act-0', profile_version: '2026.1', live: false, revoked_at: '2027-01-01T00:00:00Z', revoke_reason: 'Replaced' })]));
    show();
    expect(await screen.findByText('Research supervision 2027.1')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /load more/i }));
    expect(await screen.findByText('Research supervision 2026.1')).toBeInTheDocument();
    expect(screen.getByText('Withdrawn')).toBeInTheDocument();
    expect(get.mock.calls[1]).toEqual([BASE, { params: { limit: 25, cursor: 'act-1' } }]);
  });

  it('activates a family picked from the list, reusing the intent on retry', async () => {
    get.mockResolvedValue(page([]));
    post.mockRejectedValueOnce({ message: 'network' });
    post.mockResolvedValueOnce({ data: row() });
    show();
    fireEvent.mouseDown(await screen.findByLabelText(/research family/i, { selector: '[role="combobox"]' }));
    fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'Research supervision' }));
    fireEvent.change(screen.getByLabelText(/profile version/i), { target: { value: '2027.1' } });
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'Board resolution 4' } });
    fireEvent.click(screen.getByRole('button', { name: /^activate$/i }));
    expect(await screen.findByText(/not confirmed/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^activate$/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(BASE);
    expect(body).toMatchObject({ family: 'BP-RESEARCH-001', profile_version: '2027.1', reason: 'Board resolution 4' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(post.mock.calls[1][1].intent_id).toBe(body.intent_id);
  });

  it('withdraws the activation picked from the history, with a reason', async () => {
    get.mockResolvedValue(page([row()]));
    post.mockResolvedValueOnce({ data: row({ live: false }) });
    show();
    fireEvent.click(await screen.findByRole('button', { name: /withdraw research supervision 2027.1/i }));
    fireEvent.change(screen.getByLabelText(/reason for withdrawal/i), { target: { value: 'No longer offered' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm withdrawal/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe(`${BASE}/act-1/revoke`);
    expect(post.mock.calls[0][1]).toMatchObject({ reason: 'No longer offered' });
  });

  it('never shows a failed read as an empty history', async () => {
    get.mockRejectedValue(refusal(500, 'SYSTEM.ERROR'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/no research family has been activated/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('says when the operation is not in the release', async () => {
    get.mockRejectedValue(refusal(404, 'RELEASE.OPERATION.DISABLED'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent("This is not available in your school's release.");
  });
});
