/**
 * US-33.4 (BP-FACILITY-WORK-ORDER-AC-001): a work order runs under facilities
 * authority. A linked security report is informational only; closing sends the
 * type's completion evidence, a refusal names what is missing and keeps the
 * input, and no closed order reads as "site safe" without a separate decision.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { UUID_RE, apiError, keyset, ok, renderSecurityOps } from './security-ops-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import SecurityWorkOrders from './SecurityWorkOrders';

const ORDER = {
  id: '88888888-8888-4888-8888-888888888888',
  type_code: 'electrical',
  title: 'Replace broken light',
  location_label: 'Block C',
  linked_security_incident_id: '99999999-9999-4999-8999-999999999999',
  linked_maintenance_request_id: null,
  status: 'assigned',
  created_by: 'u1',
  assignee_id: 'u2',
  approver_id: null,
  completed_by: null,
  completed_at: null,
  site_safety: 'not_decided',
  created_at: '2026-11-12T08:00:00.000Z',
};
const CLOSED = { ...ORDER, id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', status: 'completed', completed_at: '2026-11-12T10:00:00.000Z' };

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  online.value = true;
  mockGet.mockResolvedValue(keyset([ORDER, CLOSED]));
});

describe('US-33.4 work orders', () => {
  it('shows a closed order as closed with evidence and safety as not decided', async () => {
    renderSecurityOps(<SecurityWorkOrders />);
    await screen.findAllByText('Replace broken light');
    const statuses = screen.getAllByTestId('work-order-status').map((c) => c.textContent);
    expect(statuses).toContain('Closed with evidence');
    for (const s of screen.getAllByTestId('work-order-safety')) {
      expect(s).toHaveTextContent('Site safety has not been decided by the safety authority.');
    }
    expect(document.body.textContent ?? '').not.toMatch(/\bsite\s+(?:is\s+)?safe\b/i);
  });

  it('labels a linked security report as information only', async () => {
    renderSecurityOps(<SecurityWorkOrders />);
    await screen.findAllByText('Replace broken light');
    expect(screen.getAllByText(/linked to a security report \(information only\)/).length).toBeGreaterThan(0);
    expect(screen.getByText(/grants no maintenance access, assignment or approval/)).toBeInTheDocument();
  });

  it('creates an order with a client id equal to the Idempotency-Key', async () => {
    mockPost.mockResolvedValue(ok({ ...ORDER, status: 'open' }));
    renderSecurityOps(<SecurityWorkOrders />);
    await screen.findAllByText('Replace broken light');
    fireEvent.change(screen.getByLabelText(/Work-order type code/), { target: { value: 'plumbing' } });
    fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: 'Leaking tap' } });
    fireEvent.change(screen.getByLabelText(/^Location/), { target: { value: 'Kitchen' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record work order' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe('/security-ops/work-orders');
    expect(body.id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.id);
  });

  it('sends the completion evidence on close and keeps it when the server names missing kinds', async () => {
    mockPost.mockRejectedValueOnce(
      apiError(422, 'FACILITY.WORK_ORDER.EVIDENCE_REQUIRED', { missing: ['photo'] }),
    );
    renderSecurityOps(<SecurityWorkOrders />);
    await screen.findAllByText('Replace broken light');
    fireEvent.click(screen.getAllByRole('button', { name: 'Actions' })[0]);
    fireEvent.change(screen.getByLabelText('Evidence kind'), { target: { value: 'signoff' } });
    fireEvent.change(screen.getByLabelText('Reference'), { target: { value: 'Form 12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close work order' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/security-ops/work-orders/${ORDER.id}/complete`);
    expect(body.evidence).toEqual([{ kind: 'signoff', reference: 'Form 12' }]);
    expect(body).not.toHaveProperty('site_safe');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Missing evidence: photo/)).toBeInTheDocument();
    const kinds = screen.getAllByLabelText('Evidence kind').map((el) => (el as HTMLInputElement).value);
    expect(kinds).toEqual(['signoff', 'photo']);
  });

  it('shows the server safety decision only when one was recorded separately', async () => {
    mockGet.mockResolvedValue(keyset([{ ...CLOSED, site_safety: 'decided_safe' }]));
    renderSecurityOps(<SecurityWorkOrders />);
    expect(await screen.findByTestId('work-order-safety')).toHaveTextContent(
      'The safety authority recorded its own decision',
    );
  });

  it('shows a neutral denial without the facilities capability', async () => {
    mockGet.mockRejectedValue(apiError(403, 'SECURITY.CAPABILITY.REQUIRED'));
    renderSecurityOps(<SecurityWorkOrders />);
    expect(await screen.findByTestId('security-ops-denied')).toHaveTextContent('You do not have access');
  });
});
