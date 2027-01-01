/** Feature 38 FR-015.b: the Handover Authorities page and its menu entry. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import TransportHandoverAuthorities from './TransportHandoverAuthorities';
import { opensRoute, NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { isGrantOnlyRoute } from '@/components/navigation/capability-projection/grantRouting';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';

const ROUTE = '/transport/handover-authorities';
const BASE = '/transport/handover-authorities';
const LEARNER = { id: '40000000-0000-4000-8000-000000000001', full_name: 'Amani Otieno', admission_number: 'A-1' };
const AUTHORITY = {
  id: '60000000-0000-4000-8000-000000000001',
  student_id: LEARNER.id,
  recipient_ref: 'guardian-ref-1',
  valid_from: '2020-01-01T00:00:00.000Z',
  valid_to: '2999-01-01T00:00:00.000Z',
  revoked_at: null,
  created_at: '2020-01-01T00:00:00.000Z',
};
const page = (data: unknown[]) => ({ data: { pagination: 'LIVE_KEYSET', data, next_cursor: null } });
const failure = (status: number, code?: string) => Object.assign(new Error('failed'), { response: { status, data: { code } } });

let authorities: unknown[] = [];
function serve() {
  api.get.mockImplementation((url: string) =>
    Promise.resolve(url === `${BASE}/learners` ? page([LEARNER]) : page(authorities)),
  );
}
function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><TransportHandoverAuthorities /></QueryClientProvider>);
}
async function chooseLearner() {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /learner/i }));
  fireEvent.click(await screen.findByRole('option', { name: 'Amani Otieno (A-1)' }));
}
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
function fillIssue() {
  type(/recipient reference/i, 'guardian-ref-2');
  type(/starts/i, '2999-01-01T09:00');
  type(/ends/i, '2999-01-01T10:00');
  type(/verification reference/i, 'office-file-7');
  type(/^reason/i, 'Named by the school');
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  authorities = [];
  serve();
});

describe('FR-015.b handover authorities page', () => {
  it('lists, issues and revokes for a learner chosen from the list', async () => {
    api.post.mockResolvedValue({ data: AUTHORITY });
    show();
    await chooseLearner();
    expect(await screen.findByText(/no handover authorities/i)).toBeInTheDocument();
    fillIssue();
    authorities = [AUTHORITY];
    fireEvent.click(screen.getByRole('button', { name: /issue authority/i }));
    expect(await screen.findByText('guardian-ref-1')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(BASE, expect.objectContaining({
      student_id: LEARNER.id, recipient_ref: 'guardian-ref-2', verification_ref: 'office-file-7',
      reason: 'Named by the school', intent_id: expect.any(String), valid_from: expect.any(String),
    }), { headers: { 'Idempotency-Key': api.post.mock.calls[0][1].intent_id } });
    fireEvent.click(screen.getByRole('button', { name: /^revoke/i }));
    type(/reason for revoking/i, 'No longer collects');
    authorities = [{ ...AUTHORITY, revoked_at: '2021-01-01T00:00:00.000Z' }];
    fireEvent.click(screen.getByRole('button', { name: /confirm revocation/i }));
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(`${BASE}/${AUTHORITY.id}/revocation`, { reason: 'No longer collects' }, { headers: { 'Idempotency-Key': expect.any(String) } });
  });

  it('sends the same request again when the outcome of an issue is unknown', async () => {
    api.post.mockRejectedValueOnce(failure(503)).mockResolvedValueOnce({ data: AUTHORITY });
    show();
    await chooseLearner();
    await screen.findByText(/no handover authorities/i);
    fillIssue();
    fireEvent.click(screen.getByRole('button', { name: /issue authority/i }));
    fireEvent.click(await screen.findByRole('button', { name: /send the same request again/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1]).toEqual(api.post.mock.calls[0][1]);
    const first = api.post.mock.calls[0];
    expect(first[2]?.headers['Idempotency-Key']).toBe(first[1].intent_id);
    expect(api.post.mock.calls[1]).toEqual(first);
    await screen.findByRole('button', { name: /issue authority/i });
    fillIssue();
    const form = screen.getByRole('form', { name: /issue a handover/i });
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(3));
    expect(api.post.mock.calls[2][2].headers['Idempotency-Key']).not.toBe(first[1].intent_id);
  });

  it('sends one revocation per press pair and retires the retry key on success', async () => {
    authorities = [AUTHORITY];
    api.post.mockRejectedValueOnce(failure(503)).mockResolvedValue({ data: AUTHORITY });
    show();
    await chooseLearner();
    const open = async () => {
      fireEvent.click(await screen.findByRole('button', { name: /^revoke/i }));
      type(/reason for revoking/i, 'Ended');
      return screen.getByRole('button', { name: /confirm revocation/i });
    };
    const button = await open();
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByRole('alert');
    expect(api.post).toHaveBeenCalledTimes(1);
    const first = api.post.mock.calls[0];
    expect(first[2]?.headers['Idempotency-Key']).toBeTruthy();
    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.post.mock.calls[1]).toEqual(first);
    fireEvent.click(await open());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(3));
    expect(api.post.mock.calls[2][2]).not.toEqual(first[2]);
  });

  it('shows the refused state without a form', async () => {
    api.get.mockRejectedValue(failure(403));
    show();
    expect(await screen.findByText(/do not have permission/i)).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('shows a failed load with a retry, then an empty list', async () => {
    api.get.mockRejectedValueOnce(failure(500)).mockResolvedValue(page([]));
    show();
    fireEvent.click(await screen.findByRole('button', { name: /retry/i }));
    expect(await screen.findByText(/no learners found/i)).toBeInTheDocument();
  });

  it('is opened only by the named grant and is left out of a release build', () => {
    expect(NAV_OPERATION_BINDINGS[ROUTE]).toBe('transport.handover_authority.manage');
    expect(opensRoute(ROUTE, NAV_OPERATION_BINDINGS[ROUTE], new Set(['transport.handover_authority.manage']))).toBe(true);
    expect(opensRoute(ROUTE, NAV_OPERATION_BINDINGS[ROUTE], new Set(['BP-GRANT-REVOKE-001']))).toBe(false);
    expect(isGrantOnlyRoute(ROUTE)).toBe(true);
    const hrefs = (mode: string) => buildNavigationItems(() => true, mode).map((item) => item.href);
    expect(hrefs('test')).toContain(ROUTE);
    expect(hrefs('production')).not.toContain(ROUTE);
  });
});
