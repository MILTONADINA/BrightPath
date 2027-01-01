import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mountGuarded, unloadPrevented } from '@/tests/unsaved-input/guard-test-helper';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';

const transport = vi.hoisted(() => ({ get: vi.fn(), request: vi.fn(), post: vi.fn() }));
const admission = vi.hoisted(() => ({ operations: new Set<string>() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => '10000000-0000-4000-8000-000000000001' }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) => emittable(admission.operations).has(operation),
  // The cohort screen also mounts the enrol section; these cases are not about it.
  useCapabilityProjection: () => ({ status: 'loading' }),
}));

import { NEXT, ORG, VIEW, scenarios, type Scenario } from './version-action-fixtures';

function mount(scenario: Scenario) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  transport.get.mockImplementation((url: string) => Promise.resolve({ data:
    url === '/settings/locale-policy' ? VIEW
      : url.endsWith('/in-force') ? { on_date: '2027-01-01', version: scenario.row, data: [scenario.row], meta: { complete: true } }
        : { data: [scenario.row], meta: { complete: true, hasMore: false } },
  }));
  const ui = () => <QueryClientProvider client={client}>{scenario.screen()}</QueryClientProvider>;
  mountGuarded(ui());
  return { client };
}

async function openDraft(scenario: Scenario) {
  fireEvent.click(await screen.findByRole('button', { name: scenario.label }));
  const form = screen.getByRole('form', { name: scenario.label });
  for (const [label, value] of scenario.changes) fireEvent.change(within(form).getByLabelText(label), { target: { value } });
  await waitFor(() => expect(unloadPrevented()).toBe(true));
  return form;
}

function success(scenario: Scenario) {
  return { data: { success: true, data: { ...scenario.row, ...scenario.expected, id: NEXT, version_no: 2 } } };
}

beforeEach(() => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  admission.operations.clear();
  vi.clearAllMocks();
  transport.request.mockReset();
});
afterEach(() => {
  cleanup();
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
});

describe('J049 offline (feature 24, Security, Privacy & Offline)', () => {
  it('hides the loaded versions offline and keeps an open supersede draft on screen', async () => {
    const level = scenarios.find((s) => s.id === 'J049') as Scenario;
    admission.operations.add(level.operation);
    mount(level);
    const form = await openDraft(level);
    const list = () => screen.queryByRole('list', { name: 'Level structure versions' });
    expect(list()).toBeInTheDocument();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    fireEvent(window, new Event('offline'));
    await waitFor(() => expect(list()).not.toBeInTheDocument());
    expect(screen.queryByText(level.original, { exact: true })).not.toBeInTheDocument();
    expect(screen.getByRole('form', { name: level.label })).toBe(form);
    for (const [label, value] of level.changes) expect(within(form).getByLabelText(label)).toHaveValue(value);
    expect(within(form).getByRole('button', { name: `Confirm ${level.label}` })).toBeDisabled();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    fireEvent(window, new Event('online'));
    await waitFor(() => expect(list()).toBeInTheDocument());
    for (const [label, value] of level.changes) expect(within(form).getByLabelText(label)).toHaveValue(value);
  });
});

for (const scenario of scenarios) describe(scenario.id, () => {
  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: visibility admits exactly this capability and fails closed without it', async () => {
    // Every capability the server can emit except the one the route requires.
    for (const id of EMITTABLE_CAPABILITY_IDS) if (id !== scenario.operation) admission.operations.add(id);
    const { client } = mount(scenario);
    await screen.findByText(scenario.original, { exact: true });
    expect(screen.queryByRole('button', { name: scenario.label })).not.toBeInTheDocument();
    cleanup();
    client.clear();
    admission.operations.clear();
    admission.operations.add(scenario.operation);
    mount(scenario);
    expect(await screen.findByRole('button', { name: scenario.label })).toBeEnabled();
    console.log(`${scenario.id} visibility: absent without operation; present with exact operation`);
  });

  it('sends the DTO shape; stale refusal keeps the draft, success shows new and original versions', async () => {
    admission.operations.add(scenario.operation);
    mount(scenario);
    const form = await openDraft(scenario);
    transport.request.mockRejectedValueOnce({ response: { status: 409, data: { error: {
      code: scenario.locale ? 'LOCALE.STALE_BASE_VERSION' : 'ACADEMIC_VERSION_STALE', message: 'Stale version',
    } } } }).mockResolvedValueOnce(success(scenario));
    fireEvent.submit(form);
    expect(await within(form).findByText(/This version changed since you reviewed it/)).toBeInTheDocument();
    for (const [label, value] of scenario.changes) expect(within(form).getByLabelText(label)).toHaveValue(value);
    expect(unloadPrevented()).toBe(true);
    const sent = transport.request.mock.calls[0][0];
    expect(sent).toEqual({
      method: 'POST', url: scenario.url, data: { intent_id: expect.any(String), base_version_no: 1, ...scenario.expected },
      ...(scenario.locale ? { params: { organization_id: ORG }, headers: { 'Idempotency-Key': sent.data.intent_id } } : {}),
    });
    if (scenario.locale) expect(sent.data.intent_id).toMatch(/^lp-/);
    else expect(sent.data.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    fireEvent.submit(form);
    expect(await within(form).findByText(/version 2 confirmed/)).toBeInTheDocument();
    expect(within(form).getAllByRole('definition').every((entry) => entry.textContent !== '')).toBe(true);
    expect(screen.getAllByText(scenario.original, { exact: true }).some((entry) => !form.contains(entry))).toBe(true);
    expect(within(form).getByText(NEXT, { exact: true })).toBeInTheDocument();
    await waitFor(() => expect(unloadPrevented()).toBe(false));
    expect(transport.request.mock.calls[1][0]).toEqual(sent);
    console.log(`${scenario.id} DTO/stale/success: exact request; refused draft retained; version 2 and original visible`);
  });

  it('freezes indeterminate entries and retries the identical intent and payload', async () => {
    admission.operations.add(scenario.operation);
    mount(scenario);
    const form = await openDraft(scenario);
    transport.request.mockRejectedValueOnce(new Error('Connection lost')).mockResolvedValueOnce(success(scenario));
    fireEvent.submit(form);
    expect(await within(form).findByText(/We could not confirm the new version/)).toBeInTheDocument();
    expect(within(form).getByLabelText(scenario.changes[0][0])).toBeDisabled();
    expect(unloadPrevented()).toBe(true);
    fireEvent.submit(form);
    expect(await within(form).findByText(/version 2 confirmed/)).toBeInTheDocument();
    expect(transport.request.mock.calls[1][0]).toEqual(transport.request.mock.calls[0][0]);
  });

  it('keeps a revoked open draft and refuses a forged form submission', async () => {
    admission.operations.add(scenario.operation);
    const { client } = mount(scenario);
    const form = await openDraft(scenario);
    admission.operations.clear();
    // A query update re-renders the page and its operation gate without remounting the form.
    client.setQueryData(scenario.locale ? [scenario.list.includes('level') ? 'locale-level-structures' : 'locale-subjects', ORG, ...(scenario.list.includes('subject') ? [false] : [])]
      : [scenario.list.includes('cohorts') ? 'academic-cohorts' : 'academic-assignments'], { data: [scenario.row], meta: { complete: true } });
    await within(form).findByText(/no longer admitted/);
    fireEvent.submit(form);
    expect(transport.request).not.toHaveBeenCalled();
    expect(unloadPrevented()).toBe(true);
  });

  it('local invalid values never reach the transport and keep the dirty draft', async () => {
    admission.operations.add(scenario.operation);
    mount(scenario);
    const form = await openDraft(scenario);
    fireEvent.change(within(form).getByLabelText(scenario.changes[0][0]), {
      target: { value: scenario.id === 'J046' ? 'x'.repeat(121) : 'not valid' },
    });
    fireEvent.submit(form);
    await within(form).findByRole('alert');
    expect(transport.request).not.toHaveBeenCalled();
    expect(within(form).getByLabelText(scenario.changes[0][0])).toBeEnabled();
    expect(unloadPrevented()).toBe(true);
  });

  it('an offline open draft cannot send or enter a replay queue', async () => {
    admission.operations.add(scenario.operation);
    mount(scenario);
    const form = await openDraft(scenario);
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    fireEvent(window, new Event('offline'));
    fireEvent.submit(form);
    expect(transport.request).not.toHaveBeenCalled();
    expect(unloadPrevented()).toBe(true);
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    fireEvent(window, new Event('online'));
  });
});

describe('J050 subject supersede intent (feature 24 LC-009a)', () => {
  it('keeps one intent id for one content through a step-up, a lost answer and an undone edit', async () => {
    const subject = scenarios.find((s) => s.id === 'J050') as Scenario;
    admission.operations.add(subject.operation);
    mount(subject);
    const form = await openDraft(subject);
    const name = () => within(form).getByLabelText('New subject name');
    const refuse = () => transport.request.mockRejectedValueOnce({ response: { status: 403, data: { error: {
      code: 'SECURITY.STEP_UP.REQUIRED', message: 'Confirm your identity again.',
    } } } });
    const send = async (count: number) => {
      fireEvent.submit(form);
      await waitFor(() => expect(transport.request).toHaveBeenCalledTimes(count));
      await waitFor(() => expect(within(form).getByRole('button', { name: /^(Confirm|Check) / })).toBeEnabled());
      return transport.request.mock.calls[count - 1][0].data.intent_id as string;
    };
    refuse();
    const first = await send(1);
    fireEvent.change(name(), { target: { value: 'Another name' } });
    refuse();
    expect(await send(2)).not.toBe(first);
    fireEvent.change(name(), { target: { value: 'New subject' } });
    transport.request.mockRejectedValueOnce(new Error('lost'));
    expect(await send(3)).toBe(first);
    transport.request.mockResolvedValueOnce(success(subject));
    fireEvent.submit(form);
    await waitFor(() => expect(transport.request).toHaveBeenCalledTimes(4));
    expect(transport.request.mock.calls[3][0].data.intent_id).toBe(first);
  });
});
