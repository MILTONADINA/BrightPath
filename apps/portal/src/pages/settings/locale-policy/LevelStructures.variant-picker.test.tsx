/**
 * Feature 24 SV-6 and SV-AC8 (audit J049): the level-structure supersede picker,
 * mounted at its own route, takes its choices from the school list of versions
 * in force. Only the transport, the session and the shells are stubbed. The
 * locale-policy view is refused, as it is for every person today.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, useRoutes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { emittable } from '@/tests/support/capability-stand-in';

const ORG = '70000000-0000-4000-8000-000000000024';
const OLD = '70000000-0000-4000-8000-0000000000aa';
const NEW = '70000000-0000-4000-8000-0000000000bb';
const mockGet = vi.fn();
const mockRequest = vi.fn();

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: vi.fn(),
    request: (...args: unknown[]) => mockRequest(...args),
  },
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) => emittable(['BP-ACADEMIC-LEVEL-001']).has(operation),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u' }, getCurrentOrganizationId: () => ORG }),
}));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));
vi.mock('@/components/RBACRoute', () => ({
  RBACRoute: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

import { LOCALE_POLICY_PATHS, localePolicyRoutes } from '@/routes/locale-policy.routes';

const LEVEL = {
  id: '72000000-0000-4000-8000-000000000001',
  organization_id: ORG,
  schema_variant_id: OLD,
  status: 'current',
  version_no: 1,
  effective_from: '2027-01-01',
  effective_to: null,
  levels: [{ id: '73000000-0000-4000-8000-000000000001', code: 'G1', name: 'Grade 1', ordinal: 1 }],
};
const choice = (id: string, name: string) => ({
  id, name, kind: 'curriculum', code: name, version: '2028', effective_from: '2027-01-01T00:00:00.000Z',
});
const page = (data: unknown[], nextCursor: string | null = null, type: string | null = 'PRIMARY') => ({
  data: { success: true, data: { data, meta: { nextCursor, complete: nextCursor === null }, institution_type: type } },
});
const httpError = (status: number, code?: string) =>
  Object.assign(new Error('http'), { response: { status, data: code ? { code } : {}, headers: {} } });

/** What the school list answers; each test sets it. */
let choices: () => Promise<unknown>;
let rows: unknown[];
const asked: string[] = [];

beforeEach(() => {
  mockGet.mockReset();
  mockRequest.mockReset();
  asked.length = 0;
  rows = [LEVEL];
  choices = async () => page([choice(NEW, 'Adopted edition')]);
  mockGet.mockImplementation(async (url: string, config: { params?: unknown }) => {
    if (url.endsWith('/institution-schema-variants/in-force')) {
      asked.push(JSON.stringify(config.params));
      return choices();
    }
    if (url.endsWith('/settings/locale-policy')) throw httpError(403);
    if (url.endsWith('/in-force')) {
      return { data: { success: true, data: { on_date: '2027-02-01', version: LEVEL } } };
    }
    return page(rows);
  });
});

function Routes() {
  return useRoutes(localePolicyRoutes);
}
const open = () =>
  render(
    <MemoryRouter initialEntries={[LOCALE_POLICY_PATHS.levels]}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Routes />
      </QueryClientProvider>
    </MemoryRouter>,
  );

const supersede = () => screen.findByRole('button', { name: 'Supersede level structure' });

describe('SV-AC8 the level-structure supersede picker', () => {
  it('lists the versions in force for this school and sends the chosen one', async () => {
    const user = userEvent.setup();
    mockRequest.mockResolvedValue({ data: { success: true, data: { id: 'n', version_no: 2 } } });
    open();
    const button = await supersede();
    await vi.waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    const form = screen.getByRole('form', { name: 'Supersede level structure' });
    await user.click(within(form).getByRole('combobox', { name: 'New adopted variant' }));
    await user.click(screen.getByRole('option', { name: 'Adopted edition (version 2028)' }));
    await user.type(within(form).getByRole('textbox', { name: /New effective from/ }), '2027-02-01');
    await user.click(within(form).getByRole('button', { name: 'Confirm Supersede level structure' }));
    await vi.waitFor(() => expect(mockRequest).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(mockRequest.mock.calls[0])).toContain(NEW);
    expect(asked[0]).toBe(JSON.stringify({ limit: 100, organization_id: ORG }));
  });

  it('says the choices could not load, offers a retry, and never says there are none', async () => {
    const user = userEvent.setup();
    rows = [];
    let fail = true;
    choices = async () => {
      if (fail) throw httpError(500);
      return page([choice(NEW, 'Adopted edition')]);
    };
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/No variant is available/)).not.toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Load variants again' }));
    await vi.waitFor(() => expect(screen.queryByText('Could not load. Try again.')).not.toBeInTheDocument());
  });

  it('says the function is not in the release when the list is disabled', async () => {
    choices = async () => { throw httpError(404, 'RELEASE.OPERATION.DISABLED'); };
    open();
    expect(await screen.findByText("This is not available in your school's release.")).toBeInTheDocument();
    expect(await supersede()).toBeDisabled();
  });

  it('SV-AC11 shows the type the school list answers and asks no locale-policy view', async () => {
    open();
    expect(await screen.findByText(/Institution type: Primary\./)).toBeInTheDocument();
    expect(mockGet.mock.calls.map(([url]) => url)).not.toContain('/settings/locale-policy');
  });

  it('SV-AC11 says an unclassified school is not classified, not that nothing was published', async () => {
    rows = [];
    choices = async () => page([], null, null);
    open();
    expect(await screen.findByText(/This school is not classified yet\./)).toBeInTheDocument();
    expect(screen.queryByText(/No variant is available/)).not.toBeInTheDocument();
  });

  it('says when only the first 100 are offered', async () => {
    choices = async () => page([choice(NEW, 'Adopted edition')], NEW);
    open();
    expect(await screen.findByText('Showing the first 100 variants.')).toBeInTheDocument();
  });
});
