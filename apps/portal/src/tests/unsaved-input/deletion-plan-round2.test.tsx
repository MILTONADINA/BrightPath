import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import DeletionPlanViewer from '@/pages/tenancy-lifecycle/platform/DeletionPlanViewer';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
const plan = { id: 'plan-1', tenant_id: 'tenant-1', jurisdiction: 'KE', state: 'dry_run', purge_permitted: false,
  policy_ref: null, policy_version: null, holds_status: 'unknown', items: [], version: 1 };
beforeEach(() => { api.get.mockReset(); api.post.mockReset(); });
for (const action of ['create', 'lookup']) {
  it(`deletion-plan ${action}: refusal preserves input, Stay intercepts, receipt releases without enabling execution`, async () => {
    const mock = action === 'create' ? api.post : api.get;
    mock.mockRejectedValueOnce(new Error('Refused')).mockResolvedValueOnce({ data: plan });
    mountGuarded(<DeletionPlanViewer tenantId="tenant-1" />);
    const input = screen.getByLabelText(action === 'create' ? /^Reason for the dry run/ : 'Open an existing plan by id');
    const value = action === 'create' ? 'Test reason' : '11111111-1111-4111-8111-111111111111';
    fireEvent.change(input, { target: { value } });
    expect(unloadPrevented()).toBe(true);
    const submit = () => fireEvent.click(screen.getByRole('button', { name: action === 'create' ? 'Create dry-run plan' : 'Open plan' }));
    submit(); await screen.findByRole('alert');
    leaveEditor(); fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
    expect(input).toHaveValue(value); expect(unloadPrevented()).toBe(true);
    submit(); await screen.findByText(/Dry run — nothing has changed/);
    expect(mock.mock.calls[1]).toEqual(mock.mock.calls[0]);
    await waitFor(() => expect(unloadPrevented()).toBe(false));
    expect(screen.getByRole('button', { name: 'Execute plan' })).toBeDisabled();
  });
}
