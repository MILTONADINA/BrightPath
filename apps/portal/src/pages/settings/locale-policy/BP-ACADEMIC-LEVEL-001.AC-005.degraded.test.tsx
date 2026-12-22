/**
 * INV-AUTHZ-321: BP-GLOBAL-AC-005 for BP-ACADEMIC-LEVEL-001 on its portal screen,
 * inside the FIRST_SCHOOL_PORTAL_V1 online-only boundary (profile section 6:
 * "On lost connectivity the portal shows an explicit offline state and saves
 * nothing locally"). The level-structure write and the in-force read show an
 * explicit offline, pending, indeterminate, refused or conflicted state; a lost
 * response is retried only by the user and only under the same intent; nothing
 * is queued, replayed or kept in browser storage.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const ORG = '70000000-0000-4000-8000-000000000024';
const VARIANT = '70000000-0000-4000-8000-0000000000aa';
const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import LevelStructuresPage from './LevelStructuresPage';
import { OFFLINE_NOTICE } from './LocalePolicyScreenState';

const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const VIEW = {
  organization_id: ORG,
  institution_type: 'secondary',
  jurisdiction: { status: 'not_configured', country_code: null, matrix_version: null, rights_deadline_policy_ref: null, retention_policy_ref: null },
  variants: [{ id: VARIANT, kind: 'curriculum', code: 'SCH', name: 'School variant', version: '1', availability: 'available' }],
  variants_truncated: false,
};
const CREATED = {
  id: '71000000-0000-4000-8000-000000000001',
  organization_id: ORG,
  institution_type: 'secondary',
  schema_variant_id: VARIANT,
  version_no: 1,
  status: 'current',
  effective_from: '2027-01-01',
  effective_to: null,
  prior_version_id: null,
  levels: [{ id: '72000000-0000-4000-8000-000000000001', code: 'G7', name: 'Grade 7', ordinal: 1 }],
};
const refusal = (status: number, code: string) => ({
  response: { status, data: { success: false, data: null, error: { code, message: 'refused' } }, headers: {} },
});
const SAVE = 'Save level structure';
const UNCONFIRMED = /We could not confirm whether the level structure was saved/;

function reads() {
  mockGet.mockImplementation((url: string) => {
    if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
    if (url === '/academic/level-structures/in-force')
      return Promise.resolve(envelope({ on_date: '2026-12-18', version: null }));
    return Promise.resolve(envelope({ data: [], meta: { nextCursor: null, complete: true } }));
  });
}

function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LevelStructuresPage />
    </QueryClientProvider>,
  );
}

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  expect(await screen.findByText('No levels yet.')).toBeInTheDocument();
  await user.click(screen.getByLabelText('Adopted variant'));
  await user.click(await screen.findByRole('option', { name: 'School variant (version 1)' }));
  await user.type(screen.getByLabelText('Effective from (YYYY-MM-DD)'), '2027-01-01');
  await user.type(screen.getByLabelText('Levels, one per line as CODE, Name'), 'G7, Grade 7');
}

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}

describe('INV-AUTHZ-321 BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001: degraded states, nothing queued', () => {
  const onLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
  let setItem: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    localStorage.clear();
    sessionStorage.clear();
    setItem = vi.spyOn(Storage.prototype, 'setItem');
    setOnline(true);
    reads();
  });
  afterEach(() => {
    // Restore React Query's global online manager even if a transition assertion fails.
    setOnline(true);
    act(() => window.dispatchEvent(new Event('online')));
    // Nothing of the form, the intent or the answer is kept in browser storage.
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length + sessionStorage.length).toBe(0);
    setItem.mockRestore();
    if (onLine) Object.defineProperty(window.navigator, 'onLine', onLine);
    else delete (window.navigator as unknown as Record<string, unknown>).onLine;
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a lost response is indeterminate, never success or failure; only the user retries, under the same intent', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce(envelope(CREATED));
    renderScreen();
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText(UNCONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(/saved as version/)).not.toBeInTheDocument();
    expect(screen.queryByText(/not saved|Nothing was saved|Reload and try again/)).not.toBeInTheDocument();
    // No automatic retry: one request until the user presses Save again.
    await new Promise((r) => setTimeout(r, 50));
    expect(mockPost).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText('Level structure saved as version 1.')).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(2);
    const [[url1, body1, config1], [url2, body2, config2]] = mockPost.mock.calls;
    expect(url1).toBe('/academic/level-structures');
    expect(url2).toBe(url1);
    expect(body2).toEqual(body1);
    expect(body1.intent_id).toMatch(/^lp-[0-9a-f-]{36}$/);
    expect(config1).toEqual({ headers: { 'Idempotency-Key': body1.intent_id } });
    expect(config2).toEqual(config1);
    expect(screen.queryByText(UNCONFIRMED)).not.toBeInTheDocument();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] pending shows no success until the server answers', async () => {
    const user = userEvent.setup();
    let answer: (value: unknown) => void = () => undefined;
    mockPost.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    renderScreen();
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.queryByText(/saved as version/)).not.toBeInTheDocument();
    await act(async () => answer(envelope(CREATED)));
    expect(await screen.findByText('Level structure saved as version 1.')).toBeInTheDocument();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] going offline with a filled form shows the offline state, disables Save and sends nothing', async () => {
    const user = userEvent.setup();
    renderScreen();
    await fillForm(user);
    setOnline(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
    // Even a forced form submission sends and queues nothing.
    fireEvent.submit(screen.getByRole('button', { name: SAVE }).closest('form') as HTMLFormElement);
    await new Promise((r) => setTimeout(r, 50));
    expect(mockPost).not.toHaveBeenCalled();
    // Back online: nothing was replayed behind the user's back.
    setOnline(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(screen.getByRole('button', { name: SAVE })).toBeEnabled());
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] opened offline: the offline state, no read, no stale in-force version', () => {
    setOnline(false);
    renderScreen();
    expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
    expect(screen.queryByText(/In force on|No level structure version is in force/)).not.toBeInTheDocument();
  });

  it.each([null, CREATED])('[INV-AUTHZ-321] loaded in-force answer %j is hidden offline, including timeline status, then refreshed on reconnect', async (version) => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
      if (url === '/academic/level-structures/in-force') return Promise.resolve(envelope({ on_date: '2026-12-18', version }));
      return Promise.resolve(envelope({ data: version ? [version] : [], meta: { nextCursor: null, complete: true } }));
    });
    renderScreen();
    expect(await screen.findByText(/In force on|No level structure version is in force/)).toBeInTheDocument();
    if (version) expect(screen.getByText('Version 1 — In force')).toBeInTheDocument();
    setOnline(false);
    act(() => window.dispatchEvent(new Event('offline')));
    expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
    expect(screen.queryByText(/In force on|No level structure version is in force|Version 1 — In force/)).not.toBeInTheDocument();
    const readsBeforeReconnect = mockGet.mock.calls.length;
    setOnline(true);
    act(() => window.dispatchEvent(new Event('online')));
    expect(await screen.findByText(/In force on|No level structure version is in force/)).toBeInTheDocument();
    await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(readsBeforeReconnect));
    expect(mockPost).not.toHaveBeenCalled();
  });

  it.each([
    ['RELEASE.OPERATION.DISABLED (the release gate refusal)', 404, 'RELEASE.OPERATION.DISABLED', 'Saving a level structure is not available for your school yet. Nothing was saved.'],
    ['a missing capability', 403, 'AUTH_FORBIDDEN', 'You do not have permission to change the level structure for this school. Nothing was saved.'],
    ['a conflict', 409, 'LOCALE_POLICY_CONFLICT', 'This school already has a level structure, or it changed since you opened it. Reload and try again.'],
  ])('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a refused write (%s) names its cause, saves nothing and is not retried', async (_name, status, code, message) => {
    const user = userEvent.setup();
    mockPost.mockRejectedValueOnce(refusal(status, code));
    renderScreen();
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect((await screen.findByText(message)).closest('[role="alert"]')).not.toBeNull();
    expect(screen.queryByText(/saved as version/)).not.toBeInTheDocument();
    expect(screen.queryByText(UNCONFIRMED)).not.toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    expect(mockPost).toHaveBeenCalledTimes(1);
  });
});
