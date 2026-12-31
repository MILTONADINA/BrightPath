import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import QualificationsPage from '@/pages/university/governance/qualifications/QualificationsPage';
import { FAMILIES } from '@/pages/university/governance/qualifications/api';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
const path = '/university/governance/qualifications';

async function choose(name: string, option: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: new RegExp(`^${name}`) }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

function fill(label: string, value: string) {
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(new RegExp(`^${label}`)), {
    target: { value },
  });
}

async function submit(label: string) {
  fill('Reason', 'Reviewed');
  fill('Evidence references', 'School record');
  const button = within(screen.getByRole('dialog')).getByRole('button', { name: label });
  expect(button).toBeEnabled();
  fireEvent.click(button);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it.each(FAMILIES)('menu to $id: a second person publishes before the decision', async (family) => {
  // The transport double has no pre-existing qualification drafts, policies or facts.
  let publisher = false;
  let draft: Record<string, unknown> | undefined;
  let published = false;
  const root = `${path}/${family.id}`;
  const page = (data: object[]) => ({ data, next_cursor: null });
  transport.get.mockImplementation(async (url: string, { params }) => {
    if (url === `${path}/programmes`) return { data: page([{ id: 'p', label: 'Science' }]) };
    if (url === `${root}/subjects`) return { data: page(params.subject_id
      ? [{ id: 'source', label: 'Merit (v2)' }]
      : params.programme_id
        ? [{ id: 'rule', label: 'B (v1)', course_key: 'B', prerequisites: ['A'] }]
        : [{ id: 'person', label: 'Subject' }]) };
    if (url === `${root}/drafts`) return { data: { head_id: null, ...page(draft ? [{
      ...draft, id: 'draft', version: 1, publishable: publisher && !published, drafted_by_you: !publisher,
    }] : []) } };
    if (url === `${root}/current`) {
      if (!published) throw { response: { data: { error: { code: 'QUALIFICATION_POLICY_NOT_FOUND' } } } };
      return { data: { ...draft, version: 1 } };
    }
    if (url === `${root}/facts`) return { data: page([]) };
    throw new Error(`Unexpected read: ${url}`);
  });
  transport.post.mockImplementation(async (url: string, body: Record<string, unknown>) => {
    if (url === `${root}/drafts`) draft = body;
    else if (url === `${root}/publications` && publisher && body.draft_id === 'draft') published = true;
    else if (url !== `${root}/facts` || !published) throw new Error('Unexpected write');
    return { data: {} };
  });
  const enter = async () => {
    const granted = new Set(['BP-TERTIARY-QUAL-DRAFTLIST-001']);
    expect(opensRoute(path, NAV_OPERATION_BINDINGS[path], granted)).toBe(true);
    render(<QueryClientProvider client={new QueryClient()}><QualificationsPage /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('tab', { name: family.label }));
    await choose('Programme', 'Science');
  };
  await enter();
  fireEvent.click(await screen.findByRole('button', { name: 'Draft codes' }));
  fill('Codes', 'A');
  fill('Effective from', '2026-01-01T00:00');
  fill('Effective to', '2099-01-01T00:00');
  await submit('Save draft');
  expect(await screen.findByText('A second person must publish your draft.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  cleanup();
  publisher = true;
  await enter();
  fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
  await submit('Publish');
  await choose(family.person, 'Subject');
  fireEvent.click(await screen.findByRole('button', { name: 'Record a decision' }));
  if (family.id === 'prerequisite_waiver') await choose('Prerequisite and course', 'A for B (v1)');
  else await choose('Code', 'A');
  await choose('Decision', 'accepted');
  fill('Valid until', '2098-01-01T00:00');
  if (family.id === 'achievement') await choose('Published achievement', 'Merit (v2)');
  if (family.id === 'prerequisite_waiver') await choose('Accepted achievement', 'Merit (v2)');
  await submit('Record');
  expect(transport.post).toHaveBeenCalledTimes(3);
  const [url, decision] = transport.post.mock.calls[2];
  expect(url).toBe(`${root}/facts`);
  expect(decision).toMatchObject({ programme_id: 'p', subject_id: 'person', criterion: 'A' });
  expect(decision).not.toHaveProperty('rule_version');
  expect(decision).not.toHaveProperty('source_version');
  if (family.id === 'achievement') expect(decision.source_id).toBe('source');
  if (family.id === 'prerequisite_waiver') expect(decision).toMatchObject({ evidence_id: 'source', rule_id: 'rule' });
}, 30000);

it.each(['achievement', 'prerequisite_waiver'] as const)(
  '%s: an accepted record is withdrawn without current evidence, once for two presses',
  async (id) => {
    const family = FAMILIES.find((f) => f.id === id)!;
    const page = (data: object[]) => ({ data: { data, next_cursor: null } });
    transport.get.mockImplementation(async (url: string, { params }) => {
      if (url === `${path}/programmes`) return page([{ id: 'p', label: 'Science' }]);
      if (url.endsWith('/subjects')) return page(params.programme_id ? [] : [{ id: 'person', label: 'Subject' }]);
      if (url.endsWith('/drafts')) return { data: { head_id: null, data: [], next_cursor: null } };
      if (url.endsWith('/current')) return { data: { id: 'policy', version: 1, codes: ['A'], effective_from: '2026-01-01', effective_to: '2099-01-01' } };
      return page([{ id: 'fact', subject_id: 'person', criterion: 'A', rule_course_key: id === 'achievement' ? '' : 'B', version: 3, state: 'accepted', effective_to: '2098-01-01T00:00:00.000Z', reason: 'ok' }]);
    });
    transport.post.mockResolvedValue({ data: {} });
    render(<QueryClientProvider client={new QueryClient()}><QualificationsPage /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('tab', { name: family.label }));
    await choose('Programme', 'Science');
    await choose(family.person, 'Subject');
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    expect(screen.queryByRole('button', { name: 'Record a decision' })).toBeNull();
    fill('Reason', 'Ended');
    fill('Evidence references', 'Letter');
    const button = within(screen.getByRole('dialog')).getByRole('button', { name: 'Withdraw' });
    // Both presses arrive before React renders the disabled button.
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(transport.post).toHaveBeenCalledTimes(1);
    expect(transport.post.mock.calls[0]).toEqual([
      `${path}/${id}/facts`,
      expect.objectContaining({ state: 'revoked', supersedes_id: 'fact', criterion: 'A', effective_to: '2098-01-01T00:00:00.000Z' }),
    ]);
  },
  30000,
);
