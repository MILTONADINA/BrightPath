import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import ProgressionPolicyPage from './ProgressionPolicyPage';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({getCurrentOrganizationId: () => 'school'}) }));

vi.mock('@/lib/api/backend-api-client', () => ({backendApi: {
  get: async () => ({data: {data: [{id: 'draft', status: 'draft', version: 1, rule_ref: 'rule'}], next_cursor: null}}), post,
}}));
function show(items: {organization_id: string; id: string; title: string}[]) {
  render(<QueryClientProvider client={new QueryClient()}><ProgressionPolicyPage /></QueryClientProvider>);
  const text = async () => JSON.stringify({organization_id: items[0].organization_id, records: items});
  fireEvent.change(screen.getByLabelText('School reference list'), {target: {files: [{text, size: 100}]}});
}
it('J165 opens from the list grant and approves the selected draft with school records', async () => {
  const path = '/admin/progression-policy';
  const menu = vi.fn();
  addBoundScreenNavItems(menu, href => opensRoute(href, NAV_OPERATION_BINDINGS[href], new Set(['progression.policy.versions.list'])));
  expect(menu).toHaveBeenCalledWith(expect.objectContaining({href: path}));
  show([{id: 'ref', title: 'Minutes', organization_id: 'school'}]);
  await screen.findAllByText('Minutes');
  for (const label of ['Reason reference', 'Decision evidence reference', 'Provenance reference']) {
    fireEvent.change(screen.getByLabelText(label), {target: {value: 'ref'}});
  }
  fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
  await waitFor(() => expect(post).toHaveBeenCalledWith('/progression/policy-versions/draft/approve', {
    reason_ref: 'ref', evidence_ref: 'ref', provenance_ref: 'ref', base_version_id: null, intent_id: expect.any(String),
  }, {headers: {'Idempotency-Key': expect.any(String)}}));
});
it('excludes other schools and explains the source of references', async () => {
  show([{id: 'x', title: 'Other', organization_id: 'other'}]);
  expect(await screen.findByRole('alert')).toHaveTextContent(/school reference list/i);
  expect(screen.queryByText('Other')).toBeNull();
});
