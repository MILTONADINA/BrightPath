import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import TvetGovernedPage from '@/pages/tvet/governed/TvetGovernedPage';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import {
  NAV_OPERATION_BINDINGS,
  opensRoute,
} from '@/components/navigation/capability-projection/navOperationBindings';

const api = vi.hoisted(() => ({ request: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'me', tenant_id: 'tenant' },
    getCurrentOrganizationId: () => 'school-a',
  }),
}));

const pending = {
  id: 'request-1',
  author_id: 'other',
  payload: { action: 'grant', staffId: 's1', external: false },
  decision: null,
};
const view = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TvetGovernedPage />
    </QueryClientProvider>
  );

beforeEach(() => {
  api.get.mockReset().mockResolvedValue({
    data: { data: [], meta: { total: 0, page: 1, limit: 100 } },
  });
  api.request
    .mockReset()
    .mockImplementation(async () => ({ data: { data: [pending], next_cursor: null } }));
});

it('J161 AC1 the entry opens for a holder of the list operation only', () => {
  const links = (held: string[]) => {
    const found: string[] = [];
    addBoundScreenNavItems(
      (item) => found.push(item.href),
      (path) => opensRoute(path, NAV_OPERATION_BINDINGS[path], new Set(held))
    );
    return found;
  };
  expect(links(['tvet.assessor_qualification_request.list'])).toContain('/tvet/governed');
  expect(links([])).not.toContain('/tvet/governed');
});

it('J161 AC2 a second person reads the stored values and approves the request', async () => {
  view();
  fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
  expect(screen.getAllByText('external: false').length).toBeGreaterThan(1);
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'checked' } });
  fireEvent.change(screen.getByLabelText(/Evidence reference/), { target: { value: 'ref-1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm approval' }));
  await waitFor(() =>
    expect(api.request.mock.calls.some(([call]) => call.data?.decision === 'approve')).toBe(true)
  );
  const call = api.request.mock.calls.map(([c]) => c).find((c) => c.data)!;
  expect(call.url).toBe('/tvet/assessor-qualification-requests/request-1/review');
  expect(call.data).toMatchObject({ organization_id: 'school-a', reason: 'checked' });
  expect(call.headers['Idempotency-Key']).toBe(call.data.intent_id);
});

it('J161 AC3 the author is offered no decision on their own request', async () => {
  api.request.mockResolvedValue({
    data: { data: [{ ...pending, author_id: 'me' }], next_cursor: null },
  });
  view();
  await screen.findByText('Waiting for a second person');
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
});

it('J161 AC4 a failed read is not shown as empty', async () => {
  api.request.mockRejectedValue(new Error('down'));
  view();
  expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
  expect(screen.queryByText('No requests yet.')).toBeNull();
});
