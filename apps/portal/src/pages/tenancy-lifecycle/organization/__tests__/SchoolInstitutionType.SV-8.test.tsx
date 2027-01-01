/**
 * Feature 24 SV-AC10 (audit J049): the owner's school type screen at its own
 * route. The school is picked from the list, the type chosen with a reason and
 * confirmed in a second step. Only the transport and the shells are stubbed.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, useRoutes } from 'react-router-dom';
import type { ReactNode } from 'react';

const SCHOOL = '70000000-0000-4000-8000-000000000001';
const DONE = '70000000-0000-4000-8000-000000000002';
const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
const requestStepUp = vi.fn();
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp }) }));
vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));
vi.mock('@/components/RBACRoute', () => ({
  RBACRoute: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

import { ownerRoutes } from '@/routes/owner.routes';

const page = (data: unknown[], nextCursor: string | null = null) => ({
  data: { success: true, data: { data, institution_types: [
    { code: 'PRIMARY', name: 'Primary' }, { code: 'COLLEGE', name: 'College' },
  ], meta: { nextCursor, complete: nextCursor === null }, pagination: 'LIVE_KEYSET' } },
});
const httpError = (status: number, code: string) =>
  Object.assign(new Error('http'), { response: { status, data: { code } } });
const SCHOOLS = [
  { organization_id: SCHOOL, name: 'Hill School', institution_type: null },
  { organization_id: DONE, name: 'Lake College', institution_type: 'COLLEGE' },
];

beforeEach(() => {
  requestStepUp.mockReset().mockResolvedValue(true);
  mockGet.mockReset();
  mockPost.mockReset();
  mockGet.mockResolvedValue(page(SCHOOLS));
});

function Routes() {
  return useRoutes(ownerRoutes);
}
/** Opens the screen and passes the owner's step-up gate. */
const open = async () => {
  render(
    <MemoryRouter initialEntries={['/owner/schools/institution-type']}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Routes />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Confirm identity' }, { timeout: 15_000 }));
};

async function choose(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Choose type for Hill School' }));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('combobox', { name: 'Institution type' }));
  await user.click(screen.getByRole('option', { name: 'Primary' }));
  await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Registered as primary');
  await user.click(within(dialog).getByRole('button', { name: 'Continue' }));
  return dialog;
}

describe('SV-AC10 the owner picks the institution type', () => {
  it('offers retry instead of local options when the taxonomy is empty', async () => {
    const response = page(SCHOOLS);
    response.data.data.institution_types = [];
    mockGet.mockResolvedValue(response);
    await open();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Choose type for Hill School' })).not.toBeInTheDocument();
  });

  it('offers only the returned codes and confirms the server name', async () => {
    const response = page(SCHOOLS);
    response.data.data.institution_types = [{ code: 'PRIMARY', name: 'Primary school' }];
    mockGet.mockResolvedValue(response);
    const user = userEvent.setup();
    await open();
    await user.click(await screen.findByRole('button', { name: 'Choose type for Hill School' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Institution type' }));
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await user.click(screen.getByRole('option', { name: 'Primary school' }));
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Registered');
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }));
    expect(dialog).toHaveTextContent('Set Hill School to Primary school');
  });

  it('chooses, confirms and sends the pick for the listed school', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: { success: true, data: { organization_id: SCHOOL, institution_type: 'PRIMARY', draft_no: 1 } } });
    await open();
    const dialog = await choose(user);
    expect(mockPost).not.toHaveBeenCalled();
    expect(dialog).toHaveTextContent('Set Hill School to Primary');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText(/Primary is saved for Hill School\. Another person must publish it/)).toBeInTheDocument();
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/organization/school-institution-types/${SCHOOL}`);
    expect(body).toMatchObject({ institution_type: 'PRIMARY', reason: 'Registered as primary' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.queryByRole('button', { name: 'Choose type for Lake College' })).not.toBeInTheDocument();
  });

  it.each([true, false])('SV-AC12 retries only after confirmation (%s), once with identical input', async (confirmed) => {
    const user = userEvent.setup();
    await open();
    const dialog = await choose(user);
    let finish!: (answer: boolean) => void;
    requestStepUp.mockClear().mockReturnValue(new Promise<boolean>((resolve) => { finish = resolve; }));
    mockPost.mockRejectedValueOnce(httpError(403, 'LIFECYCLE.OPERATION.NOT_GRANTED')).mockResolvedValue({ data: {} });
    await user.dblClick(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(requestStepUp).toHaveBeenCalledExactlyOnceWith('TENANT_LIFECYCLE');
    expect(mockPost).toHaveBeenCalledTimes(1);
    await act(async () => finish(confirmed));
    if (confirmed) {
      expect(await screen.findByText(/Primary is saved for Hill School\. Another person must publish it/)).toBeInTheDocument();
      expect(mockPost).toHaveBeenCalledTimes(2);
      expect(mockPost.mock.calls[1]).toEqual(mockPost.mock.calls[0]);
    } else {
      expect(mockPost).toHaveBeenCalledTimes(1);
      expect(dialog).toBeInTheDocument();
    }
  });

  it('keeps one intent through a lost answer, an undone edit and a reopened dialog', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue({ code: 'ERR_NETWORK' });
    await open();
    let dialog = await choose(user);
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await within(dialog).findByRole('alert');
    await user.click(within(dialog).getByRole('button', { name: 'Back' }));
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'x{Backspace}');
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }));
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await within(dialog).findByRole('alert');
    await user.click(within(dialog).getByRole('button', { name: 'Back' }));
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    dialog = await choose(user);
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(mockPost).toHaveBeenCalledTimes(3);
    expect(new Set(mockPost.mock.calls.map((call) => call[1].intent_id)).size).toBe(1);
  }, 30_000);

  it('says which saved type still waits for another person to publish it', async () => {
    mockGet.mockResolvedValue(page([{ ...SCHOOLS[0], draft_institution_type: 'PRIMARY' }]));
    await open();
    expect(await screen.findByText('Primary is waiting for another person to publish it.')).toBeInTheDocument();
  });

  it('keeps the dialog and announces a refused pick', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(httpError(409, 'INSTITUTION.VERSION.CONFLICT'));
    await open();
    const dialog = await choose(user);
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already has a type');
  });

  it('says it could not load and offers a retry, never that there are no schools', async () => {
    const user = userEvent.setup();
    mockGet.mockRejectedValueOnce(httpError(500, 'INTERNAL'));
    await open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No schools are listed for you.')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Hill School')).toBeInTheDocument();
  });

  it('says the function is not in the release when it is disabled', async () => {
    mockGet.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    await open();
    expect(await screen.findByText("This is not available in your school's release.")).toBeInTheDocument();
  });
});
