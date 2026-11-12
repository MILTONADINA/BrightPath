import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: (...a: unknown[]) => post(...a) } }));

import { GrantNarrowRevokeDialog } from '@/pages/principal/GrantNarrowRevokeDialog';
import type { AccessGrant } from '@/pages/principal/accessCapabilities';

const grant: AccessGrant = {
  id: 'g1', scope_kind: 'SCHOOL', organization_id: 'org-a', principal_id: 'p1',
  operations: ['attendance.mark'], purposes: [], forbidden_purposes: [], delegable: false,
  mfa_condition: 'NONE', effective_from: '2026-11-01T08:00:00.000Z', effective_to: null,
  status: 'ACTIVE', version: 2, parent_grant_id: null, granted_by: 'admin-1', created_at: '2026-11-01T08:00:00.000Z',
};

/** US-30.5: revoke sends the boundary and version, is never disabled, and a reinstatement race is a typed conflict. */
describe('GrantNarrowRevokeDialog US-30.5 revoke one grant', () => {
  beforeEach(() => post.mockReset());

  it('revoke is never disabled, previews what stops and keeps other access', () => {
    render(<GrantNarrowRevokeDialog open mode="revoke" grant={grant} onClose={vi.fn()} onDone={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Remove access' })).toBeEnabled();
    expect(screen.getByTestId('grant-stop-preview')).toHaveTextContent(/From now, this person will no longer be able to: mark/);
    expect(screen.getByTestId('grant-stop-preview')).toHaveTextContent(/other access and their history stay/);
  });

  it('sends the effective boundary, expected version and intent to the revocation route', async () => {
    post.mockResolvedValueOnce({ data: {} });
    const onDone = vi.fn();
    render(<GrantNarrowRevokeDialog open mode="revoke" grant={grant} onClose={vi.fn()} onDone={onDone} />);
    fireEvent.change(screen.getByLabelText('Takes effect'), { target: { value: '2026-11-21T17:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove access' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/access/grants/g1/revocations');
    expect(body).toMatchObject({ expected_version: 2, effective_at: new Date('2026-11-21T17:30').toISOString() });
    expect(body).not.toHaveProperty('operations');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('a racing reinstatement comes back as a typed version conflict, and revoke stays enabled', async () => {
    post.mockRejectedValueOnce(Object.assign(new Error('conflict'), {
      response: { status: 409, data: { error: { code: 'ACCESS.GRANT.VERSION_CONFLICT' } }, headers: { 'x-request-id': 'req-7' } },
    }));
    render(<GrantNarrowRevokeDialog open mode="revoke" grant={grant} onClose={vi.fn()} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove access' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/changed since you opened it/);
    expect(alert).toHaveTextContent('req-7');
    expect(screen.getByRole('button', { name: 'Remove access' })).toBeEnabled();
  });

  it('a retry after a lost response reuses the same intent', async () => {
    post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: {} });
    const onDone = vi.fn();
    render(<GrantNarrowRevokeDialog open mode="revoke" grant={grant} onClose={vi.fn()} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove access' }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Remove access' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });
});
