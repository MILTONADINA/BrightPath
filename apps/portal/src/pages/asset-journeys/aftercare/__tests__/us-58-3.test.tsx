/**
 * US-58.3 (BP-BLUEPRINT-0759-AC-001): triage faults and return to service
 * only after an independent acceptance.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import MaintenancePanel from '../MaintenancePanel';
import {
  ASSET,
  FAULT,
  ORG,
  OTHER,
  USER,
  WORK_ORDER,
  coded,
  indeterminate,
  intentOf,
  renderWithQuery,
} from './aftercare-test-utils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG, user: { id: USER } }),
}));

const oosPage = {
  data: [{ id: 'c1', asset_id: ASSET, fault_id: FAULT, state: 'ACTIVE', created_at: '2026-11-01T08:00:00Z' }],
  meta: { limit: 25, hasMore: false, nextCursor: null },
};

function workOrder(performer: string) {
  return {
    id: WORK_ORDER,
    asset_id: ASSET,
    fault_id: FAULT,
    issued_by: USER,
    performer_id: performer,
    parts: [{ name: 'Fuse', quantity: '2', unit: 'each' }],
    cost_amount: '250.0000',
    cost_currency: 'KES',
    evidence_ref: 'EV-1',
    resolution: 'Replaced fuse',
    state: 'ISSUED',
  };
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function issue(performer: string) {
  post.mockResolvedValueOnce({ data: workOrder(performer) });
  type(/^Fault id/i, FAULT);
  type(/^Performer id/i, performer);
  type(/^Cost amount/i, '250.00');
  type(/^Cost currency/i, 'kes');
  type(/^Evidence reference/i, 'EV-1');
  fireEvent.click(screen.getByRole('button', { name: /issue work order/i }));
  await screen.findByText('250.0000 KES');
}

function fillAcceptance() {
  type(/^Safety inspection reference/i, 'INSP-9');
  type(/^Condition after repair/i, 'GOOD');
  type(/^Current custody version/i, '3');
}

describe('US-58.3 MaintenancePanel', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValue({ data: oosPage });
  });

  it('lists faults with an Out of service banner from a bounded keyset read', async () => {
    renderWithQuery(<MaintenancePanel />);
    expect(await screen.findByText('Out of service')).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Asset ${ASSET}`))).toBeInTheDocument();
    const [path, config] = get.mock.calls[0];
    expect(path).toBe('/assets/reports/maintenance');
    expect(config.params.organizationId).toBe(ORG);
    expect(config.params.limit).toBeLessThanOrEqual(100);
  });

  it('shows the denied state for the disabled-operation code, not for a bare 404', async () => {
    get.mockRejectedValueOnce(coded(404, 'RELEASE.OPERATION.DISABLED'));
    const first = renderWithQuery(<MaintenancePanel />);
    expect(await screen.findByText(/not enabled for this school/i)).toBeInTheDocument();
    first.unmount();

    get.mockRejectedValueOnce(coded(404, 'RESOURCE.NOT_FOUND'));
    renderWithQuery(<MaintenancePanel />);
    expect(await screen.findByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.queryByText(/not enabled for this school/i)).not.toBeInTheDocument();
  });

  it('issues a work order with parts, cost + currency and evidence under one intent', async () => {
    renderWithQuery(<MaintenancePanel />);
    await screen.findByText('Out of service');
    await issue(OTHER);
    const call = post.mock.calls[0];
    expect(call[0]).toBe('/maintenance/work-orders');
    intentOf(call);
    expect(call[1]).toMatchObject({ costAmount: '250.00', costCurrency: 'KES', evidenceRef: 'EV-1', organizationId: ORG });
    expect(screen.getByRole('table', { name: /work order parts/i })).toHaveTextContent('Fuse');
  });

  it('keeps Return to service disabled with an explanation until an acceptance exists', async () => {
    renderWithQuery(<MaintenancePanel />);
    await screen.findByText('Out of service');
    const rts = screen.getByRole('button', { name: /return to service/i });
    expect(rts).toBeDisabled();
    expect(screen.getByText(/must record a passed acceptance first/i)).toBeInTheDocument();
  });

  it('blocks the performer from accepting their own work', async () => {
    renderWithQuery(<MaintenancePanel />);
    await screen.findByText('Out of service');
    await issue(USER);
    fillAcceptance();
    expect(screen.getByText(/you performed this work/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /record acceptance/i })).toBeDisabled();
  });

  it('a timed-out acceptance leaves the asset out of service and retries with the same intent', async () => {
    renderWithQuery(<MaintenancePanel />);
    await screen.findByText('Out of service');
    await issue(OTHER);
    fillAcceptance();
    post.mockRejectedValueOnce(indeterminate());
    fireEvent.click(screen.getByRole('button', { name: /record acceptance/i }));
    expect(await screen.findByText(/outcome not confirmed/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /return to service/i })).toBeDisabled();

    post.mockResolvedValueOnce({
      data: {
        id: 'acc-1',
        work_order_id: WORK_ORDER,
        asset_id: ASSET,
        inspector_id: USER,
        condition: 'GOOD',
        condition_version: 2,
        custody_version: 4,
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /record acceptance/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /return to service/i })).toBeEnabled());
    const [first, second] = post.mock.calls.slice(1);
    expect(first[0]).toBe(`/maintenance/work-orders/${WORK_ORDER}/acceptance`);
    expect(intentOf(second)).toBe(intentOf(first));
    expect(second[1]).toMatchObject({ baseCustodyVersion: 3, inspectionOutcome: 'PASSED' });
    expect(screen.getByText(/custody version 4/i)).toBeInTheDocument();
  });

  it('a refused acceptance (no passed inspection) keeps Return to service disabled', async () => {
    renderWithQuery(<MaintenancePanel />);
    await screen.findByText('Out of service');
    await issue(OTHER);
    fillAcceptance();
    post.mockRejectedValueOnce(coded(422, 'ASSET.MAINTENANCE.ACCEPTANCE_MISSING'));
    fireEvent.click(screen.getByRole('button', { name: /record acceptance/i }));
    expect(await screen.findByText(/stays out of service/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /return to service/i })).toBeDisabled();
  });
});
