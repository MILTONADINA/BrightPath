/** AC-J130-4 (feature 33): a guard records a round for a school where they hold the grant. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, ok, renderSecurityOps, UUID_RE } from './security-ops-test-utils';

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
import SecurityRecordRound from './SecurityRecordRound';

const ONE = { id: '44444444-4444-4444-8444-444444444444', name: 'North School' };
const TWO = { id: '55555555-5555-4555-8555-555555555555', name: 'South School' };

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPost.mockResolvedValue(ok({ replayed: false }));
  mockGet.mockResolvedValue(ok({ data: [ONE] }));
});

describe('J130 record a round', () => {
  it('offers no picker for one school and records there with one intent', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityRecordRound />);
    await user.type(await screen.findByRole('textbox', { name: /Checkpoint/ }), 'Main gate');
    expect(screen.queryByRole('combobox', { name: /School/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save observation' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe(`/security-ops/guard-rounds/schools/${ONE.id}`);
    expect(body).toMatchObject({ checkpoint: 'Main gate', status: 'clear' });
    expect(body.id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.id);
  });

  it('records the same observation again as a new round once saved', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityRecordRound />);
    const checkpoint = await screen.findByRole('textbox', { name: /Checkpoint/ });
    for (const count of [1, 2]) {
      await user.type(checkpoint, 'Main gate');
      await user.click(screen.getByRole('button', { name: 'Save observation' }));
      await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(count));
      await waitFor(() => expect(checkpoint).toHaveValue(''));
    }
    const [first, second] = mockPost.mock.calls.map((call) => call[1].id);
    expect(second).not.toBe(first);
  });

  it('asks a guard of two schools to pick one, with a separate intent per school', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(ok({ data: [ONE, TWO] }));
    mockPost.mockRejectedValue(apiError(408, 'REQUEST.TIMEOUT'));
    renderSecurityOps(<SecurityRecordRound />);
    await user.type(await screen.findByRole('textbox', { name: /Checkpoint/ }), 'Main gate');
    const save = screen.getByRole('button', { name: 'Save observation' });
    expect(save).toBeDisabled();
    for (const name of [ONE.name, TWO.name, ONE.name]) {
      await user.click(screen.getByRole('combobox', { name: /School/ }));
      await user.click(await screen.findByRole('option', { name }));
      await waitFor(() => expect(save).toBeEnabled());
      const before = mockPost.mock.calls.length;
      await user.click(save);
      await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(before + 1));
    }
    const [first, second, third] = mockPost.mock.calls.map((call) => call[1].id);
    expect(second).not.toBe(first);
    expect(third).toBe(first);
  });

  it('is offered, and opens for the round grant only', () => {
    const route = '/security/record-round';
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
