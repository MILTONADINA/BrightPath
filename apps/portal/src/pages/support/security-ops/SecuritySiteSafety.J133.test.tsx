/**
 * AC-J133-2 (feature 33): a work order is picked from a list, its safety
 * history is shown, and recording is shown as not available.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { apiError, keyset, renderSecurityOps } from './security-ops-test-utils';

const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args), post: vi.fn() },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import {
  NAV_OPERATION_BINDINGS,
  opensRoute,
} from '@/components/navigation/capability-projection/navOperationBindings';
import SecuritySiteSafety from './SecuritySiteSafety';

const ORDER_ID = '88888888-8888-4888-8888-888888888888';
const ORDER = { id: ORDER_ID, title: 'Replace light', location_label: 'Block C' };
const DECISION = {
  id: '99999999-9999-4999-8999-999999999999',
  work_order_id: ORDER_ID,
  decision: 'not_safe',
  authority_reference: 'appointment-1',
  recorded_at: '2026-11-12T08:00:00.000Z',
};
const HISTORY = `/security-ops/work-orders/${ORDER_ID}/safety-decisions`;

const answer = (decisions: unknown[]) => (path: string) =>
  Promise.resolve(keyset(path === HISTORY ? decisions : [ORDER]));
const pick = async () => fireEvent.click(await screen.findByRole('button', { name: /Replace light/ }));

beforeEach(() => {
  mockGet.mockReset();
  mockGet.mockImplementation(answer([DECISION]));
});

describe('J133 site safety screen', () => {
  it('reads the history of the picked order only, and offers no recording', async () => {
    renderSecurityOps(<SecuritySiteSafety />);
    expect(screen.getByTestId('recording-unavailable')).toHaveTextContent(
      'Recording a site-safety decision is not available. It is not yet decided who appoints',
    );
    await screen.findByRole('button', { name: /Replace light/ });
    expect(mockGet.mock.calls.map((call) => call[0])).toEqual(['/security-ops/work-orders']);
    await pick();
    expect(await screen.findByText('The safety authority recorded its own decision: not safe to use.')).toBeInTheDocument();
    expect(mockGet.mock.calls[1][0]).toBe(HISTORY);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('says so when the order has no decision', async () => {
    mockGet.mockImplementation(answer([]));
    renderSecurityOps(<SecuritySiteSafety />);
    await pick();
    expect(
      await screen.findByText('Site safety has not been decided by the safety authority.'),
    ).toBeInTheDocument();
  });

  it('shows a failed history read as a failure, never as not decided', async () => {
    mockGet.mockImplementation((path: string) =>
      path === HISTORY
        ? Promise.reject(apiError(409, 'SECURITY.VERSION.STALE'))
        : Promise.resolve(keyset([ORDER])),
    );
    renderSecurityOps(<SecuritySiteSafety />);
    await pick();
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(
      screen.queryByText('Site safety has not been decided by the safety authority.'),
    ).not.toBeInTheDocument();
  });

  it('shows a failed order list as a failure, never as no orders', async () => {
    mockGet.mockRejectedValue(apiError(409, 'SECURITY.VERSION.STALE'));
    renderSecurityOps(<SecuritySiteSafety />);
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No work orders recorded for your school yet.')).not.toBeInTheDocument();
  });
});

describe('J133 menu entry', () => {
  const route = '/security/site-safety';
  const opens = (id: string) => opensRoute(route, NAV_OPERATION_BINDINGS[route], new Set([id]));

  it('opens for a holder of either facility grant and for nobody else', () => {
    expect(opens('facility.workorder.manage')).toBe(true);
    expect(opens('facility.workorder.complete')).toBe(true);
    expect(opens('security.round.record')).toBe(false);
  });
});
