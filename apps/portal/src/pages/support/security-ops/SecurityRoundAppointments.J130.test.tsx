/** AC-J130-2 (feature 33): read the school's round assignments and revoke one. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, keyset, ok, renderSecurityOps, UUID_RE } from './security-ops-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import {
  NAV_OPERATION_BINDINGS,
  opensRoute,
} from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import SecurityRoundAppointments from './SecurityRoundAppointments';

const ITEM = {
  id: '99999999-9999-4999-8999-999999999999',
  window_start: '2026-12-01T18:00:00.000Z',
  window_end: '2026-12-02T06:00:00.000Z',
  required_checkpoints: ['gate', 'store'],
  revoked: false,
};

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPost.mockResolvedValue(ok({}));
  mockGet.mockImplementation((url: string) =>
    Promise.resolve(
      url.endsWith('/officers') ? ok({ data: [] }) : keyset(url.endsWith('/rounds') ? [] : [ITEM])
    )
  );
});

describe('J130 round assignments screen', () => {
  it('revokes a listed assignment with both references and one intent', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityRoundAppointments />);
    await user.type(await screen.findByRole('textbox', { name: /Reason reference/ }), 'plan-1');
    await user.type(screen.getByRole('textbox', { name: /Evidence reference/ }), 'note-1');
    await user.click(screen.getByRole('button', { name: 'Revoke' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/security-ops/round-appointments/${ITEM.id}/revoke`);
    expect(body).toMatchObject({ reason_reference: 'plan-1', evidence_reference: 'note-1' });
    expect(body.id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.id);
  });

  it('calls a revoke with no answer unknown, never not saved', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(new Error('Network Error'));
    renderSecurityOps(<SecurityRoundAppointments />);
    await user.type(await screen.findByRole('textbox', { name: /Reason reference/ }), 'plan-1');
    await user.type(screen.getByRole('textbox', { name: /Evidence reference/ }), 'note-1');
    await user.click(screen.getByRole('button', { name: 'Revoke' }));
    expect(await screen.findByText(/It is not known whether this was saved/)).toBeInTheDocument();
  });

  it('offers no revoke for a revoked assignment', async () => {
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('/officers')
          ? ok({ data: [] })
          : keyset(url.endsWith('/rounds') ? [] : [{ ...ITEM, revoked: true }])
      )
    );
    renderSecurityOps(<SecurityRoundAppointments />);
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Revoke' })).not.toBeInTheDocument();
  });

  it('never shows a failed read as no assignments', async () => {
    mockGet.mockRejectedValue(apiError(409, 'SECURITY.VERSION.STALE'));
    renderSecurityOps(<SecurityRoundAppointments />);
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No rounds have been assigned.')).not.toBeInTheDocument();
  });
});

describe('J130 menu entry', () => {
  const route = '/security/round-appointments';

  it('is offered, and opens for the stored grant only', () => {
    const offered: string[] = [];
    addBoundScreenNavItems(
      (item) => offered.push(item.href),
      () => true
    );
    expect(offered).toContain(route);
    const opens = (id: string) => opensRoute(route, NAV_OPERATION_BINDINGS[route], new Set([id]));
    expect(opens('security.round.record')).toBe(true);
    expect(opens('security.visitor.record')).toBe(false);
  });
});
