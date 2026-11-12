import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: (...a: unknown[]) => post(...a) } }));

import { GrantNarrowRevokeDialog } from '@/pages/principal/GrantNarrowRevokeDialog';
import type { AccessGrant } from '@/pages/principal/accessCapabilities';

const grant: AccessGrant = {
  id: 'g1', scope_kind: 'SCHOOL', organization_id: 'org-a', principal_id: 'p1',
  operations: ['attendance.mark', 'grades.read'], purposes: [], forbidden_purposes: [], delegable: false,
  mfa_condition: 'NONE', effective_from: '2026-11-01T08:00:00.000Z', effective_to: null,
  status: 'ACTIVE', version: 3, parent_grant_id: null, granted_by: 'admin-1', created_at: '2026-11-01T08:00:00.000Z',
};

function conflict() {
  return Object.assign(new Error('conflict'), {
    response: { status: 409, data: { error: { code: 'ACCESS.GRANT.VERSION_CONFLICT' } }, headers: { 'x-request-id': 'req-9' } },
  });
}

/** US-30.4: narrowing sends the effective boundary and expected version, previews what stops, and shows conflicts. */
describe('GrantNarrowRevokeDialog US-30.4 narrow at a boundary', () => {
  beforeEach(() => post.mockReset());

  it('previews what stops working and sends the boundary, kept operations, version and intent', async () => {
    post.mockResolvedValueOnce({ data: {} });
    const onDone = vi.fn();
    render(<GrantNarrowRevokeDialog open mode="narrow" grant={grant} onClose={vi.fn()} onDone={onDone} />);
    fireEvent.click(screen.getByLabelText(/grades\.read/));
    const picker = screen.getByLabelText('Takes effect');
    picker.focus();
    expect(picker).toHaveFocus();
    fireEvent.change(picker, { target: { value: '2026-11-20T08:00' } });
    expect(screen.getByTestId('grant-stop-preview')).toHaveTextContent(/no longer be able to: read/);
    fireEvent.click(screen.getByRole('button', { name: 'Narrow access' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/access/grants/g1/narrowings');
    expect(body).toMatchObject({
      expected_version: 3,
      operations: ['attendance.mark'],
      effective_at: new Date('2026-11-20T08:00').toISOString(),
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('cannot send a narrowing that removes nothing or everything', () => {
    render(<GrantNarrowRevokeDialog open mode="narrow" grant={grant} onClose={vi.fn()} onDone={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Narrow access' })).toBeDisabled();
  });

  it('shows the typed version conflict when the grant changed underneath', async () => {
    post.mockRejectedValueOnce(conflict());
    render(<GrantNarrowRevokeDialog open mode="narrow" grant={grant} onClose={vi.fn()} onDone={vi.fn()} />);
    fireEvent.click(screen.getByLabelText(/grades\.read/));
    fireEvent.click(screen.getByRole('button', { name: 'Narrow access' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/changed since you opened it/);
    expect(alert).toHaveTextContent('req-9');
  });

  it('shows the disabled-operation response by code while narrowing is off in V1', async () => {
    post.mockRejectedValueOnce(Object.assign(new Error('off'), {
      response: { status: 404, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } }, headers: {} },
    }));
    render(<GrantNarrowRevokeDialog open mode="narrow" grant={grant} onClose={vi.fn()} onDone={vi.fn()} />);
    fireEvent.click(screen.getByLabelText(/grades\.read/));
    fireEvent.click(screen.getByRole('button', { name: 'Narrow access' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not available yet/);
  });
});
