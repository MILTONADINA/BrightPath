import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
      ? [{ id: 'source', label: 'Merit (v2)' }] : [{ id: 'person', label: 'Subject' }]) };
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
  await choose('Code', 'A');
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
  if (family.id === 'prerequisite_waiver') expect(decision.evidence_id).toBe('source');
}, 30000);
