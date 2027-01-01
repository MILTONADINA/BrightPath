import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { emittable } from '@/tests/support/capability-stand-in';
import { supportRoutes } from '@/routes/support.routes';
import ResearchCatalogue from './ResearchCatalogue';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get, post, interceptors: { response: { use: vi.fn() } } },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  profile: { id: 'person', tenant_id: 'tenant' }, getCurrentOrganizationId: () => 'school',
}) }));
const url = '/university/research-catalogue/school/activations';
const href = '/university/research-catalogue';
const ids = ['university.research_catalogue.activation_list'];
const menu = (held: string[], mode = 'development') => filterNavigation(
  buildNavigationItems(() => true, mode),
  { status: 'ready', admitted: emittable(held), fetchedAtMs: Date.now() }, { mode },
).items.filter(item => item.href === href);
const row = { id: 'a', family: 'BP-RESEARCH-001', profile_version: 'v2', live: true,
  activated_at: '2026-01-01T00:00:00Z', reason: 'Earlier resolution' };
const result = (items: object[], next_cursor: string | null = null, version = 'v2') => ({ data: { items, next_cursor, choices: [{family:'BP-TVET-COMPETENCY-001',profile_version:version}] } });

async function open(client = new QueryClient()) {
  const view = render(<QueryClientProvider client={client}><MemoryRouter>
    {menu(ids).map(item => <Link key={item.href} to={item.href}>{item.label}</Link>)}
    <Routes><Route path={href} element={<ResearchCatalogue />} /></Routes>
  </MemoryRouter></QueryClientProvider>);
  await userEvent.click(screen.getByRole('link', { name: 'Research catalogue' }));
  return view;
}

async function choose(family: string) {
  await userEvent.click(screen.getByRole('combobox', { name: 'Family' }));
  await userEvent.click(await screen.findByRole('option', { name: family }));
}

beforeEach(() => { get.mockReset(); post.mockReset(); });

describe('J022 FR-025–028', () => {
  it('AC3 drafts once from server choices and retains a lost intent after remount', async () => {
    get.mockResolvedValue(result([]));
    post.mockRejectedValueOnce(new Error('lost')).mockResolvedValue({data:{}});
    const client = new QueryClient();
    const view = await open(client);
    await screen.findByText('No activations yet.');
    await choose('Vocational competency');
    await userEvent.type(screen.getByLabelText('New version'), 'v4');
    await userEvent.type(screen.getByLabelText('Draft reason'), 'Proposed');
    await userEvent.dblClick(screen.getByRole('button', {name:'Save draft'}));
    await screen.findByText(/outcome is unknown/i);
    view.unmount();
    await open(client);
    await userEvent.click(await screen.findByRole('button',{name:'Retry'}));
    await screen.findByText('Catalogue updated.');
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
    const id = post.mock.calls[0][1].intent_id;
    expect(post).toHaveBeenCalledWith(`${url}/drafts`,{family:'BP-TVET-COMPETENCY-001',profile_version:'v4',reason:'Proposed',intent_id:id},{headers:{'Idempotency-Key':id}});
  });

  it('offers the route only to the projected holder outside release', () => {
    expect(menu([])).toHaveLength(0);
    expect(menu(ids, 'production')).toHaveLength(0);
    expect(menu(ids)).toHaveLength(1);
    expect(supportRoutes.map(route => route.path)).toContain(href);
  });

  it('opens from the menu, finds live rows on older pages, activates once and revokes', async () => {
    get.mockResolvedValueOnce(result([{ ...row, id: 'b', live: false, profile_version: 'v3', reason: 'Newest' }], 'b'))
      .mockResolvedValueOnce(result([row])).mockResolvedValue(result([row]));
    post.mockResolvedValue({ data: row });
    await open();
    await screen.findByText('Newest');
    expect(get).toHaveBeenLastCalledWith(url, { params: { limit: 100, cursor: 'b' } });
    await userEvent.click(screen.getByRole('button', { name: 'Older' }));
    expect(screen.getByText('Earlier resolution')).toBeVisible();
    await choose('Vocational competency');
    await userEvent.click(screen.getByRole('combobox', { name: 'Profile version' }));
    await userEvent.click(await screen.findByRole('option', { name: 'v2' }));
    const reason = screen.getByLabelText('Activation reason');
    expect(reason).toHaveAttribute('maxlength', '500');
    await userEvent.type(reason, 'Approved');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Activate' }));
    expect(post).toHaveBeenCalledTimes(1);
    const first = post.mock.calls[0][1].intent_id;
    expect(first).toBeTruthy();
    expect(post).toHaveBeenCalledWith(url, { family: 'BP-TVET-COMPETENCY-001', profile_version: 'v2', reason: 'Approved', intent_id: first }, { headers: { 'Idempotency-Key': first } });
    await userEvent.type(await screen.findByLabelText('Revocation reason'), 'Withdrawn');
    await userEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const second = post.mock.calls[1][1].intent_id;
    expect(second).not.toBe(first);
    expect(post).toHaveBeenLastCalledWith(`${url}/a/revoke`, { reason: 'Withdrawn', intent_id: second }, { headers: { 'Idempotency-Key': second } });
  });

  it('never presents a partial read as empty and retries a refused page', async () => {
    get.mockResolvedValueOnce(result([row], 'a')).mockRejectedValueOnce({ response: { status: 403 } }).mockResolvedValue(result([]));
    await open();
    expect(await screen.findByRole('alert')).toHaveTextContent(/named approver/i);
    expect(screen.queryByText('Activate')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No activations yet.')).toBeVisible();
  });

  it('AC-D a refused or lost new version keeps the form and its one intent', async () => {
    get.mockResolvedValue(result([row], null, '2027.1'));
    post.mockRejectedValueOnce({ response: { status: 403 } }).mockRejectedValueOnce(new Error('lost')).mockResolvedValue({ data: row });
    await open();
    await screen.findByRole('group', { name: 'Research and supervision' });
    await choose('Vocational competency');
    await userEvent.click(screen.getByRole('combobox', { name: 'Profile version' }));
    await userEvent.click(await screen.findByRole('option', {name:'2027.1'}));
    await userEvent.keyboard('{Escape}');
    await userEvent.type(screen.getByLabelText('Activation reason'), 'Approved');
    await userEvent.click(screen.getByRole('button', { name: 'Activate' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/named approver/i);
    await userEvent.type(screen.getByLabelText('Activation reason'), ' ');
    await userEvent.click(screen.getByRole('button', { name: 'Activate' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/outcome is unknown/i);
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Catalogue updated.');
    expect(post).toHaveBeenCalledTimes(3);
    expect(post.mock.calls[0][1]).toMatchObject({ family: 'BP-TVET-COMPETENCY-001', profile_version: '2027.1', reason: 'Approved' });
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
    expect(post.mock.calls[2]).toEqual(post.mock.calls[0]);
    await waitFor(() => expect(screen.getByLabelText('Activation reason')).toHaveValue(''));
  });
});
