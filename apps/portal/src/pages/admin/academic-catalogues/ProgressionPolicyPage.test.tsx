import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import ProgressionPolicyPage from './ProgressionPolicyPage';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({getCurrentOrganizationId: () => 'school'}) }));

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backend-api-client', () => ({backendApi: {get, post}}));
function show(rule?: string) {
  get.mockImplementation(async () => ({data: {data: rule ? [{
    id: 'draft', status: 'draft', version: 1, rule_ref: rule, required_evidence: [],
  }] : [], next_cursor: null, complete: true}}));
  render(<QueryClientProvider client={new QueryClient()}><ProgressionPolicyPage /></QueryClientProvider>);
}
it('J165 opens from the list grant and approves the selected draft with school records', async () => {
  const path = '/admin/progression-policy';
  const menu = vi.fn();
  addBoundScreenNavItems(menu, href => opensRoute(href, NAV_OPERATION_BINDINGS[href], new Set(['progression.policy.versions.list'])));
  expect(menu).toHaveBeenCalledWith(expect.objectContaining({href: path}));
  show('ref');
  expect((await screen.findAllByText('ref')).length).toBeGreaterThan(0);
  expect(get).toHaveBeenCalledWith('/progression/policy-versions', {params:{}});
  for (const label of ['Reason reference', 'Decision evidence reference', 'Provenance reference']) {
    fireEvent.change(screen.getByLabelText(label), {target: {value: 'ref'}});
  }
  const button = await screen.findByRole('button', { name: 'Approve' });
  post.mockRejectedValueOnce(new Error('Lost answer'));
  fireEvent.click(button);
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
  await waitFor(() => expect(post).toHaveBeenCalledWith('/progression/policy-versions/draft/approve', {
    reason_ref: 'ref', evidence_ref: 'ref', provenance_ref: 'ref', base_version_id: null, intent_id: expect.any(String),
  }, {headers: {'Idempotency-Key': expect.any(String)}}));
});
it('excludes other schools and explains the source of references', async () => {
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent(/school reference list/i);
  expect(screen.queryByText('Other')).toBeNull();
  expect(screen.getByRole('button', {name: 'Save draft'})).toBeDisabled();
});
it('J165 takes a stored reference from page two and retains the draft intent only for unchanged content', async () => {
  post.mockClear();
  get.mockResolvedValueOnce({data: {data: [{id:'old', version: 1, status:'superseded', rule_ref:'old', required_evidence:[]}], next_cursor:1, complete:false}});
  show('ref');
  await screen.findAllByText('ref');
  expect(get).toHaveBeenCalledWith('/progression/policy-versions', {params:{cursor:1}});
  for (const field of screen.getAllByRole('combobox')) fireEvent.change(field, {target:{value:'ref'}});
  const date = screen.getByLabelText('Effective from');
  fireEvent.change(date, {target:{value:'2027-01-01'}});
  const save = screen.getByRole('button', {name:'Save draft'});
  for (const count of [1, 2, 3]) {
    if (count === 3) fireEvent.change(date, {target:{value:'2027-01-02'}});
    post.mockRejectedValueOnce(new Error('Lost answer'));
    fireEvent.click(save);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(count));
    await waitFor(() => expect(save).toBeEnabled());
  }
  expect(post.mock.calls[0]).toEqual(post.mock.calls[1]);
  expect(post.mock.calls[2][1].intent_id).not.toBe(post.mock.calls[0][1].intent_id);
  expect(post.mock.calls[2][2].headers['Idempotency-Key']).toBe(post.mock.calls[2][1].intent_id);
});
