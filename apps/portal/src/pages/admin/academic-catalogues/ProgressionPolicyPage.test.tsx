import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { backendApi } from '@/lib/api/backend-api-client';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import ProgressionPolicyPage from './ProgressionPolicyPage';

const session = vi.hoisted(() => ({ school: 'school-a' }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => session.school }) }));
vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'csrf-token',
}));

type Row = Record<string, unknown> & { school: string };
type Fault = 'lost' | 'second-factor';
/** The two routes as the server answers them: rows of the acting school, newest reference first, two a page. */
let references: Row[];
let versions: Row[];
let writes: { school: string; path: string; body: Record<string, unknown>; key: unknown }[];
let faults: Fault[];
const original = backendApi.defaults.adapter;

const answer = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
  const response = { status, statusText: '', headers: { 'content-type': 'application/json' }, config, data };
  if (status < 400) return response;
  throw new AxiosError(String(status), 'ERR_BAD_REQUEST', config, null, response);
};
const reference = (school: string, kind: string, title: string) => {
  const reference_no = references.length + 1;
  references.push({ school, id: `ref-${reference_no}`, reference_no, kind, code: `${kind}_${school}_${reference_no}`, title, body: 'File 12', created_at: '' });
};

beforeEach(() => {
  session.school = 'school-a';
  references = [];
  versions = [];
  writes = [];
  faults = [];
  backendApi.defaults.adapter = async (config) => {
    const { school } = session;
    const path = String(config.url);
    if (config.method === 'get') {
      const { kind, cursor } = (config.params ?? {}) as { kind?: string; cursor?: number };
      if (path.endsWith('policy-versions'))
        return answer(config, 200, { data: versions.filter((row) => row.school === school), next_cursor: null, complete: true });
      const rows = references.filter((row) => row.school === school && row.kind === kind && (!cursor || Number(row.reference_no) < cursor)).reverse();
      const more = rows.length > 2;
      return answer(config, 200, { data: rows.slice(0, 2), next_cursor: more ? rows[1].reference_no : null, complete: !more });
    }
    const body = JSON.parse(String(config.data)) as Record<string, unknown>;
    writes.push({ school, path, body, key: config.headers.get('Idempotency-Key') });
    const fault = faults.shift();
    if (fault === 'second-factor') return answer(config, 403, { error: { code: 'SECURITY.STEP_UP.REQUIRED' } });
    if (fault === 'lost') throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    if (path.endsWith('policy-references')) reference(school, String(body.kind), String(body.title));
    else if (path.endsWith('policy-versions'))
      versions.push({ ...body, school, id: `v-${versions.length + 1}`, version: versions.length + 1, status: 'draft' });
    else versions.filter((row) => path.includes(`/${String(row.id)}/`)).forEach((row) => { row.status = 'approved'; });
    return answer(config, 201, { id: 'stored' });
  };
});
afterEach(() => { backendApi.defaults.adapter = original; });

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const page = () => <QueryClientProvider client={client}><ProgressionPolicyPage /></QueryClientProvider>;
  const view = render(page());
  return { move: (school: string) => { session.school = school; view.rerender(page()); } };
}
const field = (name: RegExp) => screen.getByRole('combobox', { name });
async function choose(name: RegExp, option: string) {
  await waitFor(() => expect(field(name)).not.toHaveAttribute('aria-disabled', 'true'));
  fireEvent.mouseDown(field(name));
  fireEvent.click(within(await screen.findByRole('listbox')).getByRole('option', { name: option }));
  // Only the field that takes several stays open after a choice.
  const open = screen.queryByRole('listbox');
  if (open) fireEvent.keyDown(open, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
}
const lastWrite = () => writes[writes.length - 1]?.body;
async function add(kind: string, title: string) {
  await choose(/^Kind/, kind);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: title } });
  fireEvent.change(screen.getByLabelText(/What it says/), { target: { value: 'File 12' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add reference' }));
  await waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue(''));
}
async function chooseRecord(title: string) {
  for (const label of [/^Reason for/, /^Decision evidence/, /^Where the evidence/]) await choose(label, title);
}
async function fillDraft() {
  await choose(/^Rule/, 'Rule A');
  await choose(/^Notice/, 'Notice A');
  await choose(/^Appeal route/, 'Appeal A');
  await choose(/^Required evidence/, 'Evidence A');
  await chooseRecord('Evidence A');
  fireEvent.change(screen.getByLabelText('Effective from'), { target: { value: '2027-01-01' } });
}
const seedA = () => {
  for (const [kind, title] of [['rule', 'Rule A'], ['evidence', 'Evidence A'], ['notice', 'Notice A'], ['appeal', 'Appeal A']])
    reference('school-a', kind, title);
};
const save = () => screen.getByRole('button', { name: 'Save draft' });

it('J165 opens from the list grant and is absent without it', () => {
  const href = '/admin/progression-policy';
  const shown = (operations: string[]) => {
    const menu = vi.fn();
    addBoundScreenNavItems(menu, (path) => opensRoute(path, NAV_OPERATION_BINDINGS[path], new Set(operations)));
    return menu.mock.calls.some(([item]) => item.href === href);
  };
  expect(shown(['progression.policy.versions.list'])).toBe(true);
  expect(shown([])).toBe(false);
});

it('J165 from an empty school: adds each kind, drafts with them and approves, with nothing typed as an identifier', async () => {
  show();
  expect(await screen.findAllByText(/None stored yet/)).toHaveLength(7);
  expect(save()).toBeDisabled();
  await add('Rule', 'Rule A');
  await add('Evidence', 'Evidence A');
  await add('Notice to families', 'Notice A');
  await add('Appeal route', 'Appeal A');
  await fillDraft();
  fireEvent.click(save());
  expect(await screen.findByText('Version 1: Rule A')).toBeVisible();
  expect(screen.getByText(/Notice: Notice A\. Appeal: Appeal A\. Evidence: Evidence A\./)).toBeVisible();
  const [code] = references.filter((row) => row.kind === 'evidence').map((row) => row.code);
  expect(lastWrite()).toMatchObject({ rule_ref: 'rule_school-a_1', required_evidence: [code], reason_ref: code });
  await chooseRecord('Evidence A');
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  expect(await screen.findByText(/^approved, from 2027-01-01/)).toBeVisible();
  expect(lastWrite()).toMatchObject({ base_version_id: null, evidence_ref: code });
});

it('J165 offers each field only its own kind, and older records a page at a time', async () => {
  for (const title of ['Rule 1', 'Rule 2', 'Rule 3']) reference('school-a', 'rule', title);
  reference('school-a', 'notice', 'Notice A');
  show();
  const options = async () => {
    await waitFor(() => expect(field(/^Rule/)).not.toHaveAttribute('aria-disabled', 'true'));
    fireEvent.mouseDown(field(/^Rule/));
    const names = within(await screen.findByRole('listbox')).getAllByRole('option').map((one) => one.textContent);
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull());
    return names;
  };
  expect(await options()).toEqual(['Rule 3', 'Rule 2']);
  fireEvent.click(screen.getByRole('button', { name: 'Show older records for Rule' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Show older records for Rule' })).toBeNull());
  expect(await options()).toEqual(['Rule 3', 'Rule 2', 'Rule 1']);
});

it('J165 keeps one request id for unchanged content after a lost answer, and a new one for a changed draft', async () => {
  seedA();
  show();
  await fillDraft();
  for (const count of [1, 2, 3]) {
    if (count === 3) fireEvent.change(screen.getByLabelText('Effective from'), { target: { value: '2027-01-02' } });
    faults.push('lost');
    fireEvent.click(save());
    await waitFor(() => expect(writes).toHaveLength(count));
    await waitFor(() => expect(save()).toBeEnabled());
  }
  expect(writes[1]).toEqual(writes[0]);
  expect(writes[2].key).not.toBe(writes[0].key);
  expect(writes[2].key).toBe(writes[2].body.intent_id);
});

it('J165 never shows a record of another school, and empties the choices when the school changes', async () => {
  seedA();
  reference('school-b', 'rule', 'Rule B');
  const { move } = show();
  await fillDraft();
  expect(screen.queryByText('Rule B')).toBeNull();
  move('school-b');
  await waitFor(() => expect(field(/^Rule/)).not.toHaveAttribute('aria-disabled', 'true'));
  expect(screen.queryByText('Rule A')).toBeNull();
  expect(screen.queryByText('Evidence A')).toBeNull();
  expect(screen.getByLabelText('Effective from')).toHaveValue('');
  expect(save()).toBeDisabled();
  expect(screen.queryByText(/You changed school/)).toBeNull();
});

it('J165 drops a send that waits for the second factor when the school changes, and says so', async () => {
  seedA();
  let give: (given: boolean) => void = () => undefined;
  const unregister = registerStepUpHandler(() => new Promise<boolean>((resolve) => { give = resolve; }));
  const { move } = show();
  await fillDraft();
  faults.push('second-factor');
  fireEvent.click(save());
  await waitFor(() => expect(writes).toHaveLength(1));
  move('school-b');
  expect(await screen.findByText(/You changed school while a change was being sent/)).toBeVisible();
  give(true);
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(writes).toHaveLength(1);
  expect(versions).toEqual([]);
  unregister();
});

it('J165 repeats the send after the second factor while the school stays the same', async () => {
  seedA();
  const unregister = registerStepUpHandler(() => Promise.resolve(true));
  show();
  await fillDraft();
  faults.push('second-factor');
  fireEvent.click(save());
  expect(await screen.findByText('Version 1: Rule A')).toBeVisible();
  expect(writes).toHaveLength(2);
  expect(writes[1]).toEqual(writes[0]);
  unregister();
});
