/** AC-J131-1 (feature 33): draft and publish a retention policy version. */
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
import SecurityRetentionPolicies from './SecurityRetentionPolicies';

const draft = (n: number, over: object = {}) => ({
  id: `${n}${n}${n}${n}${n}${n}${n}${n}-1111-4111-8111-111111111111`,
  record_kind: 'visitor_entry',
  retention_class: 'visitor_standard',
  period_days: n,
  base_version: 0,
  reason: 'gate rule',
  created_at: '2026-12-01T08:00:00.000Z',
  published: false,
  ...over,
});

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPost.mockResolvedValue(ok({}));
  mockGet.mockImplementation((url: string) =>
    Promise.resolve(
      url.endsWith('/in-force')
        ? ok({ available: false, policy: null })
        : url.endsWith('/versions')
          ? keyset([])
          : keyset([draft(2), draft(1)])
    )
  );
});

describe('J131 retention policy screen', () => {
  it('saves a draft with one intent and enters no default period', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityRetentionPolicies />);
    const period = await screen.findByRole('spinbutton', { name: /Keep for/ });
    expect(period).toHaveValue(null);
    await user.type(screen.getByRole('textbox', { name: /Retention class/ }), 'visitor_standard');
    await user.type(period, '30');
    await user.type(screen.getByRole('textbox', { name: /Reason for this draft/ }), 'gate rule');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/security-ops/retention-policies/drafts');
    expect(body).toMatchObject({
      record_kind: 'visitor_entry',
      retention_class: 'visitor_standard',
      period_days: 30,
    });
    expect(body.intent_id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('offers only the newest draft of one kind and class for publication', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityRetentionPolicies />);
    const reason = await screen.findByRole('textbox', { name: /Reason for publishing/ });
    await user.type(reason, 'reviewed');
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    expect(mockPost.mock.calls[0][0]).toBe(
      `/security-ops/retention-policies/drafts/${draft(2).id}/publish`
    );
    expect(screen.getByText('Replaced by a newer draft.')).toBeInTheDocument();
  });

  it('names a self-approval refusal', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(apiError(403, 'SECURITY.VERSION.SELF_APPROVAL'));
    renderSecurityOps(<SecurityRetentionPolicies />);
    await user.type(await screen.findByRole('textbox', { name: /Reason for publishing/ }), 'ok');
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(
      await screen.findByText('You drafted this version, so another named person must publish it.')
    ).toBeInTheDocument();
  });

  it('never shows a failed read as no drafts', async () => {
    mockGet.mockRejectedValue(apiError(409, 'SECURITY.VERSION.STALE'));
    renderSecurityOps(<SecurityRetentionPolicies />);
    expect((await screen.findAllByText('Could not load. Try again.')).length).toBeGreaterThan(0);
    expect(screen.queryByText('No drafts yet.')).not.toBeInTheDocument();
  });

  it('is offered, and opens for each capability that governs a record', () => {
    const route = '/security/retention-policies';
    const offered: string[] = [];
    addBoundScreenNavItems(
      (item) => offered.push(item.href),
      () => true
    );
    expect(offered).toContain(route);
    const opens = (id: string) => opensRoute(route, NAV_OPERATION_BINDINGS[route], new Set([id]));
    for (const id of [
      'security.visitor.record',
      'security.round.record',
      'security.incident.review',
    ])
      expect(opens(id)).toBe(true);
    expect(opens('facility.workorder.manage')).toBe(false);
  });
});
