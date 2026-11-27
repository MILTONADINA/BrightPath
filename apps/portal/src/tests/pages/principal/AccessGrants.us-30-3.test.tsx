import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'org-a' }) }));

import { GrantIssueDialog } from '@/pages/principal/GrantIssueDialog';
import { AccessGrantsView } from '@/pages/principal/AccessGrants';
import type { AccessGrant } from '@/pages/principal/accessCapabilities';

const TARGET = '30000000-0000-4000-8000-000000000002';

const delegable = {
  canIssue: true,
  scopeKind: 'SCHOOL',
  organizationId: 'org-a',
  authorityStamp: 'a'.repeat(64),
  operations: [
    { operationId: 'attendance.mark', organizationId: 'org-a', forbiddenPurposes: [], mfaCondition: 'NONE' },
    { operationId: 'access.grant.read', organizationId: 'org-a', forbiddenPurposes: [], mfaCondition: 'NONE' },
  ],
};

function wrap(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function refusal(status: number, code: string) {
  return Object.assign(new Error('refused'), {
    response: { status, data: { error: { code } }, headers: { 'x-request-id': 'req-123' } },
  });
}

async function openAndFill(onIssued = vi.fn()) {
  wrap(<GrantIssueDialog open organizationId="org-a" onClose={vi.fn()} onIssued={onIssued} />);
  await screen.findAllByRole('checkbox');
  fireEvent.change(screen.getByLabelText('Person (user id)'), { target: { value: TARGET } });
  fireEvent.click(screen.getByLabelText(/attendance\.mark/));
  return onIssued;
}

const grant = (overrides: Partial<AccessGrant> = {}): AccessGrant => ({
  id: 'g1', scope_kind: 'SCHOOL', organization_id: 'org-a', principal_id: TARGET,
  operations: ['attendance.mark'], purposes: [], forbidden_purposes: [], delegable: false,
  mfa_condition: 'NONE', effective_from: '2026-11-01T08:00:00.000Z', effective_to: null,
  status: 'ACTIVE', version: 1, parent_grant_id: null, granted_by: 'admin-1', created_at: '2026-11-01T08:00:00.000Z',
  ...overrides,
});

/** US-30.3: only delegable operations are offered; refusals are typed; a retry never creates a second grant. */
describe('AccessGrants US-30.3 grant issue', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValue({ data: delegable });
  });

  it('lists only the operations the server says are delegable, and nothing else at all', async () => {
    wrap(<GrantIssueDialog open organizationId="org-a" onClose={vi.fn()} onIssued={vi.fn()} />);
    expect(await screen.findAllByRole('checkbox')).toHaveLength(2);
    expect(screen.queryByText(/tenant_grant/)).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/access/grants/delegable', { params: { scope_kind: 'SCHOOL', organization_id: 'org-a' } });
  });

  it('shows the resulting scope in plain words before sending', async () => {
    await openAndFill();
    expect(screen.getByTestId('grant-scope-sentence')).toHaveTextContent(/At this school only/);
  });

  it.each([
    [403, 'ACCESS.GRANT.CEILING_EXCEEDED', /only what you can do yourself/],
    [403, 'ACCESS.GRANT.SELF_ESCALATION', /cannot change your own access/],
    [409, 'ACCESS.GRANT.DUPLICATE', /already has this access/],
    [409, 'ACCESS.GRANT.DUTY_CONFLICT', /different people/],
    [409, 'ACCESS.GRANT.STALE_GRANTOR', /Your own access changed/],
  ])('shows the typed %s %s refusal with its reference', async (status, code, message) => {
    post.mockRejectedValueOnce(refusal(status, code));
    await openAndFill();
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(message);
    expect(alert).toHaveTextContent('req-123');
  });

  it('surfaces the recent re-authentication step-up', async () => {
    post.mockRejectedValueOnce(refusal(401, 'UNAUTHORIZED'));
    await openAndFill();
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Confirm it is you/);
  });

  it('a retry after a lost response reuses the same intent, so only one grant can result', async () => {
    post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: { grant: grant(), replayed: true } });
    const onIssued = await openAndFill();
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot create a second grant/);
    fireEvent.click(screen.getByRole('button', { name: 'Grant access' }));
    await waitFor(() => expect(onIssued).toHaveBeenCalledTimes(1));
    const [first, second] = post.mock.calls;
    expect(first[0]).toBe('/access/grants');
    expect(second[1].intent_id).toBe(first[1].intent_id);
    expect(first[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
    expect(second[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
    expect(first[1]).toMatchObject({ scope_kind: 'SCHOOL', organization_id: 'org-a', operations: ['attendance.mark'], grantor_authority_stamp: 'a'.repeat(64) });
  });

  it('shows exact operations, school scope, dates and provenance, and an empty state', () => {
    const { rerender } = render(<AccessGrantsView grants={[grant()]} decisions={{}} onChange={vi.fn()} />);
    expect(screen.getByTitle('attendance.mark')).toBeInTheDocument();
    expect(screen.getByText('This school only')).toBeInTheDocument();
    expect(screen.getByText(/until removed/)).toBeInTheDocument();
    expect(screen.getByText(/admin-1/)).toBeInTheDocument();
    rerender(<AccessGrantsView grants={[]} decisions={{}} onChange={vi.fn()} />);
    expect(screen.getByText('No access granted')).toBeInTheDocument();
  });

  it('renders Narrow and Revoke only when the server allows them', () => {
    const { rerender } = render(<AccessGrantsView grants={[grant()]} decisions={{}} onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Revoke' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Narrow' })).not.toBeInTheDocument();
    rerender(
      <AccessGrantsView
        grants={[grant()]}
        decisions={{ 'access.grant.revoke': { allowed: true, operationId: 'access.grant.revoke' } }}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Revoke' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Narrow' })).not.toBeInTheDocument();
  });
});
