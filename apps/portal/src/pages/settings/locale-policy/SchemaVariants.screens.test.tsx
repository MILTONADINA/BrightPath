/**
 * Feature 24 SV-4/SV-AC5 and FR-007: the operator's variant screen and the
 * school's list of variants in force, mounted at their own routes. Only the
 * transport, the session and the shells are stubbed.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, useRoutes, type RouteObject } from 'react-router-dom';
import type { ReactNode } from 'react';

const ORG = '70000000-0000-4000-8000-000000000024';
const ME = '10000000-0000-4000-8000-000000000001';
const OTHER = '10000000-0000-4000-8000-000000000002';
const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: ME }, getCurrentOrganizationId: () => ORG }),
}));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));
vi.mock('@/components/RBACRoute', () => ({
  RBACRoute: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

import { LOCALE_POLICY_PATHS, localePolicyRoutes } from '@/routes/locale-policy.routes';
import { platformRoutes } from '@/routes/platform.routes';

const OPERATOR = '/platform-admin/tenants/provisioning/schema-variants';
const page = (data: unknown[] = [], nextCursor: string | null = null) => ({
  data: { data, meta: { nextCursor, complete: nextCursor === null } },
});
const httpError = (status: number, code?: string) =>
  Object.assign(new Error('http'), { response: { status, data: code ? { code } : {}, headers: {} } });
const draft = (id: string, drafted_by: string, name: string) => ({
  id, drafted_by, name, version: '2027', kind: 'curriculum', code: `code-${id}`, availability: 'admitted',
  institution_types: ['PRIMARY'], effective_from: '2027-01-01T00:00:00.000Z', reason: 'New edition',
  supersedes_variant_id: null,
});

function Routes({ routes }: { routes: RouteObject[] }) {
  return useRoutes(routes);
}
function open(path: string) {
  const routes = path === OPERATOR ? platformRoutes.filter((r) => r.path === OPERATOR) : localePolicyRoutes;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Routes routes={routes} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe('SV-AC5 the school list of variants in force', () => {
  const school = () => open(LOCALE_POLICY_PATHS.variants);

  it('asks for the signed-in school only and lists what the server returns', async () => {
    mockGet.mockResolvedValue(page([{
      id: 'p1', kind: 'curriculum', code: 'c-1', name: 'Competency curriculum', version: '2027',
      effective_from: '2027-01-01T00:00:00.000Z',
    }]));
    school();
    expect(await screen.findByRole('heading', { level: 3, name: 'Competency curriculum · 2027' })).toBeInTheDocument();
    expect(mockGet.mock.calls[0][1]).toEqual({ params: { limit: 25, after: undefined, organization_id: ORG } });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('says it is loading, then says an empty list is empty', async () => {
    let answer: (value: unknown) => void = () => undefined;
    mockGet.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    school();
    expect(await screen.findByText('Loading versions in force…')).toBeInTheDocument();
    answer(page());
    expect(await screen.findByText('No published versions are in force for this type of school.')).toBeInTheDocument();
  });

  it('a failed read is an error with a retry, never an empty list (INV-TRUTH-001)', async () => {
    mockGet.mockRejectedValueOnce(httpError(500)).mockResolvedValue(page());
    school();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/No published versions/)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/No published versions/)).toBeInTheDocument();
  });

  it('a release that does not offer the list says so', async () => {
    mockGet.mockRejectedValue(httpError(403, 'RELEASE.OPERATION.DISABLED'));
    school();
    expect(await screen.findByRole('alert')).toHaveTextContent("This is not available in your school's release.");
  });

  it('offline it asks for a connection and makes no request', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    school();
    expect(await screen.findByText('Connect to the internet to see this list.')).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('follows the server cursor to the next page', async () => {
    mockGet.mockResolvedValueOnce(page([], 'cursor-2')).mockResolvedValue(page());
    school();
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('No more entries.')).toBeInTheDocument();
    expect(mockGet.mock.calls[mockGet.mock.calls.length - 1][1].params.after).toBe('cursor-2');
  });
});

describe('SV-4 the operator screen', () => {
  const serve = () =>
    mockGet.mockImplementation(async (url: string) =>
      url.endsWith('/drafts')
        ? page([draft('d-mine', ME, 'My draft'), draft('d-theirs', OTHER, 'Their draft')])
        : page(),
    );

  it('offers publication of another operator\'s draft only, and takes no typed id', async () => {
    serve();
    open(OPERATOR);
    await screen.findByRole('heading', { level: 3, name: 'My draft · 2027' });
    expect(screen.getAllByRole('button', { name: 'Review for publication' })).toHaveLength(1);
    expect(screen.getByText(/You drafted this version/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('offers no older draft for publication (LC-010)', async () => {
    mockGet.mockImplementation(async (url: string) =>
      url.endsWith('/drafts')
        ? page([{ ...draft('d-old', OTHER, 'Old draft'), is_newest: false }])
        : page());
    open(OPERATOR);
    expect(await screen.findByText(/A newer draft of this line exists/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review for publication' })).toBeNull();
  });

  it('an undone edit sends the same intent again', async () => {
    serve();
    mockPost.mockRejectedValueOnce(httpError(409, 'LOCALE.STALE_BASE_VERSION')).mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    open(OPERATOR);
    await user.click(await screen.findByRole('button', { name: 'Review for publication' }));
    const source = screen.getByRole('textbox', { name: /Decision source/ });
    await user.type(source, 'Board minute 4');
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await screen.findByRole('alert');
    await user.type(source, '5{Backspace}');
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Version published.')).toBeInTheDocument();
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
  });

  it('publishes the chosen draft with a decision source and one intent', async () => {
    serve();
    mockPost.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    open(OPERATOR);
    await user.click(await screen.findByRole('button', { name: 'Review for publication' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: /Decision source/ }), 'Board minute 4');
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Version published.')).toBeInTheDocument();
    const [path, body, options] = mockPost.mock.calls[0];
    expect(path).toContain('/d-theirs/');
    expect(body).toEqual({ decision_ref: 'Board minute 4', intent_id: options.headers['Idempotency-Key'] });
  });

  it('an unanswered write is retried as the same request', async () => {
    serve();
    mockPost.mockRejectedValueOnce(new Error('timeout')).mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    open(OPERATOR);
    await user.click(await screen.findByRole('button', { name: 'Review for publication' }));
    await user.type(screen.getByRole('textbox', { name: /Decision source/ }), 'Board minute 4');
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not confirm');
    await user.click(screen.getByRole('button', { name: 'Retry same request' }));
    expect(await screen.findByText('Version published.')).toBeInTheDocument();
    expect(mockPost.mock.calls[1].slice(0, 2)).toEqual(mockPost.mock.calls[0].slice(0, 2));
  });

  it('a failed draft list is an error, not "No drafts"', async () => {
    mockGet.mockImplementation(async (url: string) => {
      if (url.endsWith('/drafts')) throw httpError(500);
      return page();
    });
    open(OPERATOR);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No drafts have been created.')).not.toBeInTheDocument();
  });
});
