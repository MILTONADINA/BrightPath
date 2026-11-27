/**
 * US-33.1 (BP-SECURITY-VISITOR-ENTRY-AC-001): a purpose-limited visitor entry.
 * Minimum identity by default, procedure-named fields only, departure and
 * correction as appended history, expiry never shown as departed, no access
 * or clearance language, replay-safe writes.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import {
  COMPLETION_LANGUAGE,
  UUID_RE,
  apiError,
  keyset,
  ok,
  renderSecurityOps,
} from './security-ops-test-utils';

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

import SecurityVisitorRegister from './SecurityVisitorRegister';

const ENTRY = {
  id: '11111111-1111-4111-8111-111111111111',
  visitor_name: 'Ama Mensah',
  purpose: 'Parent meeting',
  host_name: 'Front office',
  retention_class: 'visitor_12m',
  procedure_version: 1,
  staff_performed_procedure: true,
  cleared: false,
  entered_at: '2026-11-12T08:00:00.000Z',
  exited_at: null,
  expired_at: null,
  state: 'on_site',
  corrections: 0,
};
const EXPIRED = {
  ...ENTRY,
  id: '22222222-2222-4222-8222-222222222222',
  visitor_name: 'Kofi Boateng',
  expired_at: '2026-11-11T18:00:00.000Z',
  state: 'expired_not_confirmed_departed',
};

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  online.value = true;
  mockGet.mockResolvedValue(keyset([ENTRY, EXPIRED]));
});

describe('US-33.1 visitor register', () => {
  it('asks only name, purpose and host by default (no phone, email or document number)', async () => {
    renderSecurityOps(<SecurityVisitorRegister />);
    expect(await screen.findByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.getByLabelText(/Visitor name/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Purpose of visit/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Phone/)).toBeNull();
    expect(screen.queryByLabelText(/Email/)).toBeNull();
    expect(screen.queryByLabelText(/Identity document number/)).toBeNull();
  });

  it('shows an expired entry as "Expired, not confirmed departed", never as departed', async () => {
    renderSecurityOps(<SecurityVisitorRegister />);
    await screen.findByText('Kofi Boateng');
    const states = screen.getAllByTestId('visitor-state').map((c) => c.textContent);
    expect(states).toContain('Expired, not confirmed departed');
    expect(states).not.toContain('Departure recorded');
  });

  it('registers with a client UUID as id and the same Idempotency-Key, sending minimum identity', async () => {
    mockPost.mockResolvedValue(ok({ ...ENTRY, id: 'x' }));
    renderSecurityOps(<SecurityVisitorRegister />);
    await screen.findByText('Ama Mensah');
    fireEvent.change(screen.getByLabelText(/Visitor name/), { target: { value: 'Esi Owusu' } });
    fireEvent.change(screen.getByLabelText(/Purpose of visit/), { target: { value: 'Delivery' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record entry' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe('/security-ops/visitor-entries');
    expect(body.id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.id);
    expect(Object.keys(body).sort()).toEqual(['id', 'purpose', 'visitor_name']);
    expect(await screen.findByTestId('visitor-entry-notice')).toHaveTextContent(
      'This is not a clearance and grants no access.',
    );
  });

  it('reveals exactly the procedure-named field on IDENTITY_REQUIRED and keeps the input', async () => {
    mockPost.mockRejectedValueOnce(
      apiError(422, 'SECURITY.VISITOR.IDENTITY_REQUIRED', { fields: ['id_document_number'] }),
    );
    renderSecurityOps(<SecurityVisitorRegister />);
    await screen.findByText('Ama Mensah');
    fireEvent.change(screen.getByLabelText(/Visitor name/), { target: { value: 'Esi Owusu' } });
    fireEvent.change(screen.getByLabelText(/Purpose of visit/), { target: { value: 'Delivery' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record entry' }));
    expect(await screen.findByLabelText(/Identity document number/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Visitor name/)).toHaveValue('Esi Owusu');
    expect(screen.queryByLabelText(/Phone/)).toBeNull();
  });

  it('records a departure with intent_id equal to the Idempotency-Key', async () => {
    mockPost.mockResolvedValue(ok({ ...ENTRY, state: 'departed', exited_at: '2026-11-12T09:00:00.000Z' }));
    renderSecurityOps(<SecurityVisitorRegister />);
    await screen.findByText('Ama Mensah');
    fireEvent.click(screen.getByRole('button', { name: 'Record departure' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/security-ops/visitor-entries/${ENTRY.id}/exit`);
    expect(body.intent_id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('appends a reasoned correction instead of editing the entry', async () => {
    mockPost.mockResolvedValue(ok({ ...ENTRY, corrections: 1 }));
    renderSecurityOps(<SecurityVisitorRegister />);
    await screen.findByText('Ama Mensah');
    fireEvent.click(screen.getAllByRole('button', { name: 'Correct' })[0]);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('The original entry is kept.');
    fireEvent.change(screen.getByLabelText(/Purpose of visit/, { selector: '#correction-purpose' }), {
      target: { value: 'Parent-teacher meeting' },
    });
    fireEvent.change(screen.getByLabelText(/Reason for the correction/), { target: { value: 'Typo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add correction' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/security-ops/visitor-entries/${ENTRY.id}/corrections`);
    expect(body).toMatchObject({ reason: 'Typo', purpose: 'Parent-teacher meeting' });
    expect(body.visitor_name).toBeUndefined();
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows a neutral denial with no existence hint when the capability is missing', async () => {
    mockGet.mockRejectedValue(apiError(403, 'SECURITY.CAPABILITY.REQUIRED'));
    renderSecurityOps(<SecurityVisitorRegister />);
    expect(await screen.findByTestId('security-ops-denied')).toHaveTextContent('You do not have access');
    expect(screen.queryByText('Ama Mensah')).toBeNull();
    expect(document.body.textContent).not.toMatch(/visitor\.record|capability/i);
  });

  it('shows the empty state when nothing is recorded', async () => {
    mockGet.mockResolvedValue(keyset([]));
    renderSecurityOps(<SecurityVisitorRegister />);
    expect(await screen.findByTestId('security-ops-empty')).toBeInTheDocument();
  });

  it('never uses clearance or completion language', async () => {
    renderSecurityOps(<SecurityVisitorRegister />);
    await screen.findByText('Ama Mensah');
    expect(document.body.textContent ?? '').not.toMatch(COMPLETION_LANGUAGE);
  });
});
