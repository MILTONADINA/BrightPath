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
import { emittable } from '@/tests/support/capability-stand-in';

const ORG = '70000000-0000-4000-8000-000000000024';
const VARIANT = '70000000-0000-4000-8000-0000000000aa';
const mockGet = vi.fn();
const mockPost = vi.fn();
// The supersede actions go through `request`.
const mockRequest = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (url: string, config?: unknown) => withSchoolVariants(mockGet, () => VIEW.variants)(url, config),
    post: (...args: unknown[]) => mockPost(...args),
    request: (...args: unknown[]) => mockRequest(...args),
  },
}));
// The row actions render for an admitted operation only: the staging stand-in.
const admission = vi.hoisted(() => ({ operations: new Set<string>() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) => emittable(admission.operations).has(operation),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import { withSchoolVariants } from '@/tests/support/school-variants-stub';
import LevelStructuresPage from '@/pages/settings/locale-policy/LevelStructuresPage';
import { queryClient as appQueryClient } from '@/lib/queryClient';
import { OFFLINE_NOTICE } from '@/pages/settings/locale-policy/LocalePolicyScreenState';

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
    mockRequest.mockReset();
    admission.operations = new Set(['BP-ACADEMIC-LEVEL-001']);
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

  const IN_FORCE_URL = '/academic/level-structures/in-force';
  const CLAIM = /In force on|No level structure version is in force|Version 1 — In force/;
  const CHECKING = 'Checking which version is in force today…';
  const inForce = (version: typeof CREATED | null) => envelope({ on_date: '2027-02-01', version });
  const list = () => envelope({ data: [CREATED], meta: { nextCursor: null, complete: true } });
  /** One stored version; the list and the in-force read answer as given. */
  function stored(answer: () => Promise<unknown>, rows: () => Promise<unknown> = () => Promise.resolve(list())) {
    mockGet.mockImplementation((url: string) => {
      if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
      return url === IN_FORCE_URL ? answer() : rows();
    });
  }
  const goOffline = () => {
    setOnline(false);
    act(() => window.dispatchEvent(new Event('offline')));
  };
  const goOnline = () => {
    setOnline(true);
    act(() => window.dispatchEvent(new Event('online')));
  };
  /** The application's own query defaults (a 5 minute stale time). */
  function renderAsTheApp() {
    const client = new QueryClient({ defaultOptions: appQueryClient.getDefaultOptions() });
    return render(
      <QueryClientProvider client={client}>
        <LevelStructuresPage />
      </QueryClientProvider>,
    );
  }

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] back online within the stale time: nothing is current until a new read answers', async () => {
    stored(() => Promise.resolve(inForce(CREATED)));
    renderAsTheApp();
    expect(await screen.findByText('Version 1 — In force')).toBeInTheDocument();
    goOffline();
    const answers: Array<() => void> = [];
    const later = (value: unknown) => () => new Promise((resolve) => answers.push(() => resolve(value)));
    stored(later(inForce(null)), later(list()));
    goOnline();
    expect(screen.queryByText(CLAIM)).not.toBeInTheDocument();
    expect(screen.getByText(CHECKING)).toBeInTheDocument();
    await act(async () => answers.forEach((answer) => answer()));
    expect(await screen.findByText(/No level structure version is in force on/)).toBeInTheDocument();
    expect(screen.getByText('Version 1 — In force')).toBeInTheDocument();
  });

  /** The list answers only when released; the in-force read answers at once. */
  function heldList(value: () => unknown) {
    const answers: Array<() => void> = [];
    stored(
      () => Promise.resolve(inForce(null)),
      () => new Promise((resolve) => answers.push(() => resolve(value()))),
    );
    return () => act(async () => answers.forEach((answer) => answer()));
  }

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] back online, a row cannot be acted on until the list is read again', async () => {
    stored(() => Promise.resolve(inForce(CREATED)));
    renderScreen();
    const supersede = await screen.findByRole('button', { name: 'Supersede level structure' });
    expect(supersede).toBeEnabled();
    goOffline();
    expect(supersede).toBeDisabled();
    const release = heldList(list);
    goOnline();
    expect(supersede).toBeDisabled();
    await release();
    await waitFor(() => expect(supersede).toBeEnabled());
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] back online, a first version cannot be saved until the list is read again', async () => {
    const user = userEvent.setup();
    renderScreen();
    await fillForm(user);
    goOffline();
    const none = () => envelope({ data: [], meta: { nextCursor: null, complete: true } });
    const release = heldList(none);
    goOnline();
    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
    fireEvent.submit(screen.getByRole('button', { name: SAVE }).closest('form') as HTMLFormElement);
    await new Promise((r) => setTimeout(r, 50));
    expect(mockPost).not.toHaveBeenCalled();
    await release();
    await waitFor(() => expect(screen.getByRole('button', { name: SAVE })).toBeEnabled());
    expect(screen.getByLabelText('Effective from (YYYY-MM-DD)')).toHaveValue('2027-01-01');
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] back online and the re-read fails: no cached claim, the cause and a retry', async () => {
    stored(() => Promise.resolve(inForce(CREATED)));
    renderAsTheApp();
    expect(await screen.findByText('Version 1 — In force')).toBeInTheDocument();
    goOffline();
    mockGet.mockRejectedValue(refusal(503, 'INTERNAL'));
    goOnline();
    expect(await screen.findByRole('button', { name: 'Reload the list' }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText(CLAIM)).not.toBeInTheDocument();
  });

  /** Both reads wait; the returned call answers them all with one stored version. */
  function heldReads() {
    const waiting: Array<() => void> = [];
    const held = (value: unknown) => () => new Promise((resolve) => waiting.push(() => resolve(value)));
    stored(held(inForce(CREATED)), held(list()));
    return () => {
      // Later reads answer at once: only the held ones were slow.
      stored(() => Promise.resolve(inForce(CREATED)));
      return act(async () => waiting.forEach((release) => release()));
    };
  }
  const current = async () => {
    expect(await screen.findByText('Version 1 — In force')).toBeInTheDocument();
    expect(screen.getByText(/In force on 2027-02-01/)).toBeInTheDocument();
  };

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a first read still in flight across a reconnect is asked again by itself', async () => {
    const release = heldReads();
    renderScreen();
    goOffline();
    goOnline();
    await release();
    await current();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] leaving during the first read and coming back still reaches a current answer', async () => {
    const release = heldReads();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const open = () =>
      render(
        <QueryClientProvider client={client}>
          <LevelStructuresPage />
        </QueryClientProvider>,
      );
    open().unmount();
    open();
    await release();
    await current();
  });

  it('[INV-AUTHZ-321 INV-TRUTH-001] a slow in-force read shows a pending state and no answer', async () => {
    stored(() => new Promise(() => undefined));
    renderScreen();
    expect(await screen.findByText(CHECKING)).toBeInTheDocument();
    expect(screen.queryByText(/In force on|No level structure version is in force/)).not.toBeInTheDocument();
  });

  it.each([
    ['denied', 403, 'AUTH_FORBIDDEN', /You do not have permission/],
    ['refused by the release', 404, 'RELEASE.OPERATION.DISABLED', /not available for your school yet/],
    ['failing', 500, 'INTERNAL', /Something went wrong/],
  ])('[INV-AUTHZ-321 INV-TRUTH-001] an in-force read that is %s names the cause and offers a retry', async (_name, status, code, cause) => {
    const user = userEvent.setup();
    let fails = true;
    stored(() => (fails ? Promise.reject(refusal(status, code)) : Promise.resolve(inForce(CREATED))));
    renderScreen();
    expect(await screen.findByText(cause)).toBeInTheDocument();
    expect(screen.queryByText(/In force on|No level structure version is in force/)).not.toBeInTheDocument();
    fails = false;
    await user.click(screen.getByRole('button', { name: 'Check in force again' }));
    expect(await screen.findByText(/In force on 2027-02-01/)).toBeInTheDocument();
    expect(screen.queryByText(cause)).not.toBeInTheDocument();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a list refused after reconnect keeps none of the versions', async () => {
    stored(() => Promise.resolve(inForce(CREATED)));
    renderScreen();
    expect(await screen.findByText('Version 1 — In force')).toBeInTheDocument();
    goOffline();
    mockGet.mockRejectedValue(refusal(403, 'AUTH_FORBIDDEN'));
    goOnline();
    await screen.findByRole('button', { name: 'Reload the list' });
    expect(screen.queryByRole('button', { name: /Supersede level structure/ })).not.toBeInTheDocument();
    expect(screen.queryByText(CLAIM)).not.toBeInTheDocument();
  });

  const listReads = () => mockGet.mock.calls.filter(([url]) => url === '/academic/level-structures').length;

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a server error on a save is indeterminate, never "not saved", and read again', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValueOnce(refusal(502, 'INTERNAL'));
    renderScreen();
    await fillForm(user);
    const before = listReads();
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText(UNCONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(/was not saved/)).not.toBeInTheDocument();
    await waitFor(() => expect(listReads()).toBeGreaterThan(before));
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a server error on a supersede is indeterminate, never "refused", and read again', async () => {
    const user = userEvent.setup();
    mockRequest.mockRejectedValueOnce(refusal(500, 'INTERNAL'));
    stored(() => Promise.resolve(inForce(CREATED)));
    renderScreen();
    await user.click(await screen.findByRole('button', { name: 'Supersede level structure' }));
    await user.type(screen.getByLabelText('New effective from (YYYY-MM-DD)'), '2028-01-01');
    const before = listReads();
    await user.click(screen.getByRole('button', { name: 'Confirm Supersede level structure' }));
    expect(await screen.findByText(/We could not confirm the new version/)).toBeInTheDocument();
    expect(screen.queryByText(/was refused/)).not.toBeInTheDocument();
    await waitFor(() => expect(listReads()).toBeGreaterThan(before));
    expect(mockRequest).toHaveBeenCalledTimes(1);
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
