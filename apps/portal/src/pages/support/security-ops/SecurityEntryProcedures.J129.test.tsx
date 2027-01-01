/**
 * AC-J129-1 (feature 33): draft a visitor entry procedure, see it listed and
 * publish it; refusals are shown as such and the entry is bound to the grant.
 */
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
import SecurityEntryProcedures from './SecurityEntryProcedures';

const DRAFT = {
  id: '88888888-8888-4888-8888-888888888888',
  required_fields: ['phone'],
  retention_class: 'visitor_standard',
  day_boundary_minutes: 0,
  reason: 'gate rule',
  created_at: '2026-12-01T08:00:00.000Z',
  published: false,
};

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPost.mockResolvedValue(ok({}));
  mockGet.mockImplementation((url: string) =>
    Promise.resolve(
      url.endsWith('/in-force') ? ok({ available: true, procedure: null }) : keyset([DRAFT])
    )
  );
});

describe('J129 entry procedure screen', () => {
  it('saves a draft with the chosen fields and one intent', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityEntryProcedures />);
    await screen.findByText('No entry procedure has been published.');
    await user.click(screen.getByRole('checkbox', { name: 'Phone' }));
    await user.type(screen.getByRole('textbox', { name: /Retention class/ }), 'visitor_standard');
    await user.type(screen.getByRole('spinbutton'), '0');
    await user.type(screen.getByRole('textbox', { name: /Reason for this draft/ }), 'gate rule');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/security-ops/entry-procedures/drafts');
    expect(body).toMatchObject({
      required_fields: ['phone'],
      retention_class: 'visitor_standard',
      day_boundary_minutes: 0,
      reason: 'gate rule',
    });
    expect(body.intent_id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('publishes a listed draft and names a self-approval refusal', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(apiError(403, 'SECURITY.VERSION.SELF_APPROVAL'));
    renderSecurityOps(<SecurityEntryProcedures />);
    await user.type(
      await screen.findByRole('textbox', { name: /Reason for publishing/ }),
      'reviewed'
    );
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(
      await screen.findByText('You drafted this version, so another named person must publish it.')
    ).toBeInTheDocument();
    expect(mockPost.mock.calls[0][0]).toBe(
      `/security-ops/entry-procedures/drafts/${DRAFT.id}/publish`
    );
  });

  it('calls a lost publish answer unknown and retries with the same intent', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(apiError(408, 'REQUEST.TIMEOUT'));
    renderSecurityOps(<SecurityEntryProcedures />);
    await user.type(
      await screen.findByRole('textbox', { name: /Reason for publishing/ }),
      'reviewed'
    );
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText(/It is not known whether this was saved/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
  });

  it('offers only the newest draft for publication', async () => {
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('/in-force')
          ? ok({ available: true, procedure: null })
          : keyset([DRAFT, { ...DRAFT, id: '11111111-8888-4888-8888-888888888888' }])
      )
    );
    renderSecurityOps(<SecurityEntryProcedures />);
    expect(await screen.findByText('Replaced by a newer draft.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Publish' })).toHaveLength(1);
  });

  it('never shows a failed read as no drafts', async () => {
    mockGet.mockRejectedValue(apiError(409, 'SECURITY.VERSION.STALE'));
    renderSecurityOps(<SecurityEntryProcedures />);
    expect((await screen.findAllByText('Could not load. Try again.')).length).toBeGreaterThan(0);
    expect(screen.queryByText('No drafts yet.')).not.toBeInTheDocument();
  });
});

describe('J129 menu entry', () => {
  const route = '/security/entry-procedures';

  it('is offered, and opens for the stored grant only', () => {
    const offered: string[] = [];
    addBoundScreenNavItems(
      (item) => offered.push(item.href),
      () => true
    );
    expect(offered).toContain(route);
    const opens = (id: string) => opensRoute(route, NAV_OPERATION_BINDINGS[route], new Set([id]));
    expect(opens('security.visitor.record')).toBe(true);
    expect(opens('security.round.record')).toBe(false);
  });
});
