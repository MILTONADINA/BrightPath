/**
 * FR-019 (BP-TENANT-DELETE-001): a dry-run plan inventories every store with
 * its data class, planned action, outcome, hold and irreversible omission, in
 * text; holds and immutable history read as kept; an unknown hold status and
 * a missing policy row are disclosed. Creating the dry run is idempotent.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));

import DeletionPlanViewer from '../DeletionPlanViewer';
import { PLAN_ID, TENANT_ID, refusal, renderWithClient } from './render-helpers';

const STORES = ['auth', 'database', 'storage', 'search', 'event', 'job', 'cache', 'device', 'provider', 'backup'];

function plan(overrides: Record<string, unknown> = {}) {
  return {
    id: PLAN_ID,
    tenant_id: TENANT_ID,
    jurisdiction: 'KE',
    state: 'dry_run',
    purge_permitted: false,
    policy_ref: null,
    policy_version: null,
    holds_status: 'unknown',
    version: 1,
    items: STORES.map((store, i) => ({
      id: `item-${i}`,
      data_class: store === 'database' ? 'finance.ledger' : '*',
      store,
      planned_action: store === 'database' ? 'retain_legal_hold' : 'retain_no_policy',
      outcome: store === 'database' ? 'held' : 'retained',
      hold_ref: store === 'database' ? 'HOLD-7' : null,
      irreversible_omission: store === 'backup' ? 'Backups age out on their own schedule' : null,
      attempts: 0,
    })),
    ...overrides,
  };
}

describe('FR-019 deletion plan dry-run viewer', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('creates a dry run idempotently and lists every store outcome in text', async () => {
    mockPost.mockResolvedValue({ data: plan() });
    renderWithClient(<DeletionPlanViewer tenantId={TENANT_ID} />);
    fireEvent.change(screen.getByLabelText(/Reason for the dry run/), { target: { value: 'Owner asked what would be kept' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create dry-run plan' }));
    const table = await screen.findByRole('table', { name: /outcomes by store/ });
    expect(within(table).getAllByRole('row')).toHaveLength(STORES.length + 1);
    expect(within(table).getByText('Kept — legal hold')).toBeInTheDocument();
    expect(within(table).getByText('HOLD-7')).toBeInTheDocument();
    expect(within(table).getByText('Backups age out on their own schedule')).toBeInTheDocument();
    expect(screen.getByText(/keeps every store and data class/)).toBeInTheDocument();
    expect(screen.getByText(/Legal holds could not be confirmed/)).toBeInTheDocument();
    expect(screen.getByText(/Dry run — nothing has changed/)).toBeInTheDocument();
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/platform/tenants/${TENANT_ID}/deletion-plans`);
    expect(body).toMatchObject({ reason: 'Owner asked what would be kept' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('opens an existing plan by id and shows partial outcomes awaiting reconciliation', async () => {
    mockGet.mockResolvedValue({
      data: plan({
        state: 'partial',
        items: [{ id: 'p1', data_class: 'files', store: 'provider', planned_action: 'purge', outcome: 'indeterminate', hold_ref: null, irreversible_omission: null, attempts: 2 }],
      }),
    });
    renderWithClient(<DeletionPlanViewer tenantId={TENANT_ID} />);
    fireEvent.change(screen.getByLabelText(/Open an existing plan by id/), { target: { value: PLAN_ID } });
    fireEvent.click(screen.getByRole('button', { name: 'Open plan' }));
    expect(await screen.findByText(/Unknown — needs reconciliation/)).toBeInTheDocument();
    expect(screen.getByText(/Partial — some stores are not reconciled yet/)).toBeInTheDocument();
    expect(mockGet.mock.calls[0][0]).toBe(`/platform/tenants/${TENANT_ID}/deletion-plans/${PLAN_ID}`);
  });

  it('keeps the reason after a refusal and shows the typed message', async () => {
    mockPost.mockRejectedValue(refusal('TENANT.DELETION.POLICY_REQUIRED'));
    renderWithClient(<DeletionPlanViewer tenantId={TENANT_ID} />);
    fireEvent.change(screen.getByLabelText(/Reason for the dry run/), { target: { value: 'Check retention' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create dry-run plan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Ask counsel/);
    await waitFor(() => expect(screen.getByLabelText(/Reason for the dry run/)).toHaveValue('Check retention'));
  });
});
