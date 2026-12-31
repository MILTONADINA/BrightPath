/**
 * INV-AUTHZ-321: BP-GLOBAL-AC-005 for BP-ACADEMIC-SUBJECT-001 on its portal
 * screen, inside the FIRST_SCHOOL_PORTAL_V1 online-only boundary (profile
 * section 6), modelled on the level-structure screen's test. The subject writes
 * and reads show an explicit offline, pending, indeterminate, refused,
 * conflicted or stale state; a lost response is retried only by the user and
 * only under the same intent; nothing is queued, replayed or kept in browser
 * storage.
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
    get: (...args: unknown[]) => mockGet(...args),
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

import SubjectVersionsPage from '@/pages/settings/locale-policy/SubjectVersionsPage';
import { queryClient as appQueryClient } from '@/lib/queryClient';
import { OFFLINE_NOTICE } from '@/pages/settings/locale-policy/LocalePolicyScreenState';

const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const VIEW = {
  organization_id: ORG,
  institution_type: 'school',
  jurisdiction: { status: 'not_configured', country_code: null, matrix_version: null, rights_deadline_policy_ref: null, retention_policy_ref: null },
  variants: [{ id: VARIANT, kind: 'curriculum', code: 'SCH', name: 'School variant', version: '1', availability: 'available' }],
  variants_truncated: false,
};
const SUBJECT = {
  id: '71000000-0000-4000-8000-000000000001',
  subject_key: '71000000-0000-4000-8000-000000000001',
  organization_id: ORG,
  code: 'MATH',
  name: 'Mathematics',
  curriculum_version: '2027',
  schema_variant_id: VARIANT,
  status: 'active',
  version_no: 1,
  prior_version_id: null,
  effective_from: '2027-01-01',
  effective_to: null,
};
const refusal = (status: number, code: string) => ({
  response: { status, data: { success: false, data: null, error: { code, message: 'refused' } }, headers: {} },
});
const SAVE = 'Create subject';
const ARCHIVE = 'Archive Mathematics';
const UNCONFIRMED = /We could not confirm whether the subject was created/;
const ARCHIVE_UNCONFIRMED = /We could not confirm whether the subject was archived/;
const CREATED = 'Subject MATH created as version 1.';
const IN_FORCE = /Subjects in force on/;
const STALE = 'You are seeing the list as it was last loaded. It may be out of date.';

function reads(subjects: (typeof SUBJECT)[] = []) {
  mockGet.mockImplementation((url: string) => {
    if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
    const page = { data: subjects, meta: { nextCursor: null, complete: true } };
    if (url === '/academic/subject-versions/in-force')
      return Promise.resolve(envelope({ on_date: '2027-02-01', pagination: 'LIVE_KEYSET', ...page }));
    return Promise.resolve(envelope(page));
  });
}

function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SubjectVersionsPage />
    </QueryClientProvider>,
  );
}

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  expect(await screen.findByText('No subjects yet.')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Subject code'), 'MATH');
  await user.type(screen.getByLabelText('Subject name'), 'Mathematics');
  await user.type(screen.getByLabelText('Curriculum version'), '2027');
  await user.type(screen.getByLabelText('Effective from (YYYY-MM-DD)'), '2027-01-01');
  await user.click(screen.getByLabelText('Adopted variant'));
  await user.click(await screen.findByRole('option', { name: 'School variant (version 1)' }));
}

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}
const goOffline = () => {
  setOnline(false);
  act(() => window.dispatchEvent(new Event('offline')));
};
const goOnline = () => {
  setOnline(true);
  act(() => window.dispatchEvent(new Event('online')));
};
const settle = () => new Promise((r) => setTimeout(r, 50));

describe('INV-AUTHZ-321 BP-GLOBAL-AC-005 BP-ACADEMIC-SUBJECT-001: degraded states, nothing queued', () => {
  const onLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
  let setItem: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockRequest.mockReset();
    admission.operations = new Set(['BP-ACADEMIC-SUBJECT-001']);
    localStorage.clear();
    sessionStorage.clear();
    setItem = vi.spyOn(Storage.prototype, 'setItem');
    setOnline(true);
    reads();
  });
  afterEach(() => {
    // Restore React Query's global online manager even if a transition assertion fails.
    goOnline();
    // Nothing of the form, the intent or the answer is kept in browser storage.
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length + sessionStorage.length).toBe(0);
    setItem.mockRestore();
    if (onLine) Object.defineProperty(window.navigator, 'onLine', onLine);
    else delete (window.navigator as { onLine?: boolean }).onLine;
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a lost create response is indeterminate, never success or failure; only the user retries, under the same intent', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce(envelope(SUBJECT));
    renderScreen();
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText(UNCONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(CREATED)).not.toBeInTheDocument();
    expect(screen.queryByText(/not created|Nothing was saved/)).not.toBeInTheDocument();
    await settle();
    expect(mockPost).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText(CREATED)).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(2);
    const [[url1, body1, config1], [url2, body2, config2]] = mockPost.mock.calls;
    expect(url1).toBe('/academic/subject-versions');
    expect(url2).toBe(url1);
    expect(body2).toEqual(body1);
    expect(body1.intent_id).toMatch(/^lp-[0-9a-f-]{36}$/);
    expect(config1).toEqual({ headers: { 'Idempotency-Key': body1.intent_id } });
    expect(config2).toEqual(config1);
    expect(screen.queryByText(UNCONFIRMED)).not.toBeInTheDocument();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a late answer: pending shows no success and takes no second submission', async () => {
    const user = userEvent.setup();
    let answer: (value: unknown) => void = () => undefined;
    mockPost.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    renderScreen();
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.queryByText(CREATED)).not.toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(1);
    await act(async () => answer(envelope(SUBJECT)));
    expect(await screen.findByText(CREATED)).toBeInTheDocument();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] going offline with a filled form shows the offline state, disables Create and sends nothing', async () => {
    const user = userEvent.setup();
    renderScreen();
    await fillForm(user);
    goOffline();
    expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
    // Even a forced form submission sends and queues nothing.
    fireEvent.submit(screen.getByRole('button', { name: SAVE }).closest('form') as HTMLFormElement);
    await settle();
    expect(mockPost).not.toHaveBeenCalled();
    goOnline();
    await waitFor(() => expect(screen.getByRole('button', { name: SAVE })).toBeEnabled());
    expect(mockPost).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Subject code')).toHaveValue('MATH');
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] opened offline: the offline state, no read, no in-force claim', () => {
    setOnline(false);
    renderScreen();
    expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
    expect(screen.queryByText(IN_FORCE)).not.toBeInTheDocument();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a loaded list goes stale offline: labelled, no in-force claim, no write, then refreshed', async () => {
    reads([SUBJECT]);
    renderScreen();
    expect(await screen.findByText(IN_FORCE)).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Yes' })).toBeInTheDocument();
    goOffline();
    expect(screen.getByText(STALE)).toBeInTheDocument();
    expect(screen.queryByText(IN_FORCE)).not.toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'Yes' })).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Unknown offline' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ARCHIVE })).toBeDisabled();
    const readsBeforeReconnect = mockGet.mock.calls.length;
    goOnline();
    expect(await screen.findByText(IN_FORCE)).toBeInTheDocument();
    expect(screen.queryByText(STALE)).not.toBeInTheDocument();
    await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(readsBeforeReconnect));
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a lost archive response is indeterminate and retried only by the user, under the same intent', async () => {
    const user = userEvent.setup();
    reads([SUBJECT]);
    mockPost.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce(envelope({ ...SUBJECT, status: 'archived' }));
    renderScreen();
    await user.click(await screen.findByRole('button', { name: ARCHIVE }));
    expect(await screen.findByText(ARCHIVE_UNCONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(/Subject archived\.|not archived/)).not.toBeInTheDocument();
    await settle();
    expect(mockPost).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: ARCHIVE }));
    expect(await screen.findByText(/Subject archived\./)).toBeInTheDocument();
    const [first, second] = mockPost.mock.calls;
    expect(second).toEqual(first);
  });

  /** The application's own query defaults (a 5 minute stale time). */
  function renderAsTheApp() {
    const client = new QueryClient({ defaultOptions: appQueryClient.getDefaultOptions() });
    return render(
      <QueryClientProvider client={client}>
        <SubjectVersionsPage />
      </QueryClientProvider>,
    );
  }
  const IN_FORCE_URL = '/academic/subject-versions/in-force';
  const page = (data: (typeof SUBJECT)[]) => ({ data, meta: { nextCursor: null, complete: true } });
  const inForceAnswer = (data: (typeof SUBJECT)[]) =>
    envelope({ on_date: '2027-02-01', pagination: 'LIVE_KEYSET', ...page(data) });
  /** The list answers one subject; the in-force read answers as given. */
  function inForceReads(inForce: () => Promise<unknown>) {
    reads([SUBJECT]);
    const others = mockGet.getMockImplementation() as (url: string) => Promise<unknown>;
    mockGet.mockImplementation((url: string) => (url === IN_FORCE_URL ? inForce() : others(url)));
  }
  const noClaim = () => {
    expect(screen.queryByText(IN_FORCE)).not.toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'Yes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'No' })).not.toBeInTheDocument();
  };

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] back online within the stale time: nothing is current until a new read answers', async () => {
    reads([SUBJECT]);
    renderAsTheApp();
    expect(await screen.findByRole('cell', { name: 'Yes' })).toBeInTheDocument();
    goOffline();
    let answer: (value: unknown) => void = () => undefined;
    const late = new Promise((resolve) => (answer = resolve));
    inForceReads(() => late);
    goOnline();
    expect(screen.getByText(STALE)).toBeInTheDocument();
    noClaim();
    await act(async () => answer(inForceAnswer([])));
    expect(await screen.findByRole('cell', { name: 'No' })).toBeInTheDocument();
    expect(screen.queryByText(STALE)).not.toBeInTheDocument();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] back online and the re-read fails: the rows stay labelled, with the cause and a retry', async () => {
    reads([SUBJECT]);
    renderAsTheApp();
    expect(await screen.findByRole('cell', { name: 'Yes' })).toBeInTheDocument();
    goOffline();
    mockGet.mockRejectedValue(refusal(503, 'INTERNAL'));
    goOnline();
    expect(await screen.findByRole('button', { name: 'Reload the list' }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText(STALE)).toBeInTheDocument();
    noClaim();
  });

  /** Both reads wait; the returned call answers them all with one stored subject. */
  function heldReads() {
    const waiting: Array<() => void> = [];
    mockGet.mockImplementation((url: string) => {
      if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
      const answer = url === IN_FORCE_URL ? inForceAnswer([SUBJECT]) : envelope(page([SUBJECT]));
      return new Promise((resolve) => waiting.push(() => resolve(answer)));
    });
    return () => {
      // Later reads answer at once: only the held ones were slow.
      reads([SUBJECT]);
      return act(async () => waiting.forEach((release) => release()));
    };
  }
  const current = async () => {
    expect(await screen.findByRole('cell', { name: 'Yes' })).toBeInTheDocument();
    expect(screen.getByText(IN_FORCE)).toBeInTheDocument();
    expect(screen.queryByText(STALE)).not.toBeInTheDocument();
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
          <SubjectVersionsPage />
        </QueryClientProvider>,
      );
    open().unmount();
    open();
    await release();
    await current();
  });

  /** The list answers only when released; the other reads answer at once. */
  function heldList(subjects: (typeof SUBJECT)[]) {
    const answers: Array<() => void> = [];
    reads(subjects);
    const others = mockGet.getMockImplementation() as (url: string) => Promise<unknown>;
    mockGet.mockImplementation((url: string) =>
      url === '/academic/subject-versions'
        ? new Promise((resolve) => answers.push(() => resolve(envelope(page(subjects)))))
        : others(url),
    );
    return () => act(async () => answers.forEach((answer) => answer()));
  }

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] back online, a row cannot be archived or superseded until the list is read again', async () => {
    reads([SUBJECT]);
    renderScreen();
    const archive = await screen.findByRole('button', { name: ARCHIVE });
    const supersede = screen.getByRole('button', { name: 'Supersede subject MATH' });
    expect(archive).toBeEnabled();
    expect(supersede).toBeEnabled();
    goOffline();
    const release = heldList([SUBJECT]);
    goOnline();
    expect(archive).toBeDisabled();
    expect(supersede).toBeDisabled();
    await release();
    await waitFor(() => expect(archive).toBeEnabled());
    expect(supersede).toBeEnabled();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] back online, nothing can be created until the list is read again', async () => {
    const user = userEvent.setup();
    renderScreen();
    await fillForm(user);
    goOffline();
    const release = heldList([]);
    goOnline();
    expect(screen.getByRole('button', { name: SAVE })).toBeDisabled();
    fireEvent.submit(screen.getByRole('button', { name: SAVE }).closest('form') as HTMLFormElement);
    await settle();
    expect(mockPost).not.toHaveBeenCalled();
    await release();
    await waitFor(() => expect(screen.getByRole('button', { name: SAVE })).toBeEnabled());
    expect(screen.getByLabelText('Subject code')).toHaveValue('MATH');
  });

  it('[INV-AUTHZ-321 INV-TRUTH-001] a slow in-force read shows a pending state and no answer', async () => {
    inForceReads(() => new Promise(() => undefined));
    renderScreen();
    expect(await screen.findByRole('cell', { name: 'Checking…' })).toBeInTheDocument();
    expect(screen.getByText('Checking which subjects are in force today…')).toBeInTheDocument();
    noClaim();
  });

  it.each([
    ['denied', 403, 'AUTH_FORBIDDEN', /You do not have permission/],
    ['refused by the release', 404, 'RELEASE.OPERATION.DISABLED', /not available for your school yet/],
    ['failing', 500, 'INTERNAL', /Something went wrong/],
  ])('[INV-AUTHZ-321 INV-TRUTH-001] an in-force read that is %s names the cause, offers a retry and never says No', async (_name, status, code, cause) => {
    const user = userEvent.setup();
    let fails = true;
    inForceReads(() => (fails ? Promise.reject(refusal(status, code)) : Promise.resolve(inForceAnswer([SUBJECT]))));
    renderScreen();
    expect(await screen.findByText(cause)).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Unknown' })).toBeInTheDocument();
    noClaim();
    fails = false;
    await user.click(screen.getByRole('button', { name: 'Check in force again' }));
    expect(await screen.findByRole('cell', { name: 'Yes' })).toBeInTheDocument();
    expect(screen.queryByText(cause)).not.toBeInTheDocument();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a list refused after reconnect keeps none of the rows', async () => {
    reads([SUBJECT]);
    renderScreen();
    expect(await screen.findByRole('cell', { name: 'MATH' })).toBeInTheDocument();
    goOffline();
    mockGet.mockRejectedValue(refusal(403, 'AUTH_FORBIDDEN'));
    goOnline();
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'MATH' })).not.toBeInTheDocument());
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] offline, the history switch cannot replace the rows and lose an open draft', async () => {
    reads([SUBJECT]);
    renderScreen();
    expect(await screen.findByRole('cell', { name: 'MATH' })).toBeInTheDocument();
    goOffline();
    expect(screen.getByLabelText('Show history')).toBeDisabled();
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a server error on a create or an archive is indeterminate, never "not done"', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(refusal(502, 'INTERNAL'));
    const first = renderScreen();
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText(UNCONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(/was not created/)).not.toBeInTheDocument();
    first.unmount();
    reads([SUBJECT]);
    renderScreen();
    await user.click(await screen.findByRole('button', { name: ARCHIVE }));
    expect(await screen.findByText(ARCHIVE_UNCONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(/was not archived/)).not.toBeInTheDocument();
  });

  const listReads = () => mockGet.mock.calls.filter(([url]) => url === '/academic/subject-versions').length;

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] an unknown outcome of a create or an archive is followed by a re-read', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(refusal(500, 'INTERNAL'));
    const first = renderScreen();
    await fillForm(user);
    const beforeCreate = listReads();
    await user.click(screen.getByRole('button', { name: SAVE }));
    await waitFor(() => expect(listReads()).toBeGreaterThan(beforeCreate));
    first.unmount();
    reads([SUBJECT]);
    renderScreen();
    const archive = await screen.findByRole('button', { name: ARCHIVE });
    const beforeArchive = listReads();
    await user.click(archive);
    await waitFor(() => expect(listReads()).toBeGreaterThan(beforeArchive));
  });

  it('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a server error on a supersede is indeterminate, never "refused", and read again', async () => {
    const user = userEvent.setup();
    reads([SUBJECT]);
    mockRequest.mockRejectedValueOnce(refusal(503, 'INTERNAL'));
    renderScreen();
    await user.click(await screen.findByRole('button', { name: 'Supersede subject MATH' }));
    await user.type(screen.getByLabelText('New effective from (YYYY-MM-DD)'), '2028-01-01');
    const before = listReads();
    await user.click(screen.getByRole('button', { name: 'Confirm Supersede subject MATH' }));
    expect(await screen.findByText(/We could not confirm the new version/)).toBeInTheDocument();
    expect(screen.queryByText(/was refused/)).not.toBeInTheDocument();
    await waitFor(() => expect(listReads()).toBeGreaterThan(before));
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the release gate refusal', 404, 'RELEASE.OPERATION.DISABLED', 'Saving a subject is not available for your school yet. Nothing was saved.'],
    ['a missing capability', 403, 'AUTH_FORBIDDEN', 'You do not have permission to change subjects for this school. Nothing was saved.'],
    ['a duplicate', 409, 'LOCALE.SUBJECT_EXISTS', 'A subject with this code or name already exists at this school.'],
  ])('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a refused create (%s) names its cause, saves nothing and is not retried', async (_name, status, code, message) => {
    const user = userEvent.setup();
    mockPost.mockRejectedValueOnce(refusal(status, code));
    renderScreen();
    await fillForm(user);
    await user.click(screen.getByRole('button', { name: SAVE }));
    expect((await screen.findByText(message)).closest('[role="alert"]')).not.toBeNull();
    expect(screen.queryByText(CREATED)).not.toBeInTheDocument();
    expect(screen.queryByText(UNCONFIRMED)).not.toBeInTheDocument();
    await settle();
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the release gate refusal', 404, 'RELEASE.OPERATION.DISABLED', 'Archiving a subject is not available for your school yet. Nothing was archived.'],
    ['a missing capability', 403, 'AUTH_FORBIDDEN', 'You do not have permission to change subjects for this school. Nothing was archived.'],
    ['a conflict', 409, 'LOCALE.STALE_BASE_VERSION', 'This subject changed since you opened it. Reload and try again.'],
  ])('[INV-AUTHZ-321 BP-GLOBAL-AC-005] a refused archive (%s) names its cause and is not retried', async (_name, status, code, message) => {
    const user = userEvent.setup();
    reads([SUBJECT]);
    mockPost.mockRejectedValueOnce(refusal(status, code));
    renderScreen();
    await user.click(await screen.findByRole('button', { name: ARCHIVE }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    await settle();
    expect(mockPost).toHaveBeenCalledTimes(1);
  });
});
