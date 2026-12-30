/**
 * US-09.4 delivery status (features/feature-09 FR-013, FR-014). Written per the
 * owner order of 2026-11-10; not run until the whole platform is coded.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { deliveryStatus, type DispatchRecipientState } from '@/lib/api/comm-dispatch';
import { ORG_ID, apiError, getStub, renderWithProviders, setOnline } from './comm-test-utils';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
// No backend communication capability projection exists, so the real function asks
// nothing and grants nothing (comm-safety-capabilities.test.ts). Stand in for the
// future projection with the list each case hands to getStub.
vi.mock('@/lib/api/comm-safety', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/comm-safety')>()),
  fetchCommCapabilities: async () => {
    const { backendApi } = await import('@/lib/api/backendApi');
    const { data } = await backendApi.get<{ capabilities: string[] }>('/communication/capabilities');
    return new Set(data.capabilities);
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1' }, getCurrentOrganizationId: () => ORG_ID }),
}));

import { backendApi } from '@/lib/api/backendApi';
import DispatchStatusPage from '@/pages/communication/dispatch/DispatchStatusPage';

const DISPATCH = '22222222-2222-4222-8222-222222222222';

function row(over: Partial<DispatchRecipientState>): DispatchRecipientState {
  return {
    operation_ref: crypto.randomUUID(),
    recipient_relationship_id: 'rel-1',
    channel: 'sms',
    outcome: 'pending',
    provider_accepted: false,
    pushed: null,
    delivered: null,
    read_acknowledged: null,
    reason: null,
    not_before: null,
    updated_at: '2026-11-12T08:00:00Z',
    ...over,
  };
}

describe('US-09.4 deliveryStatus mapping', () => {
  it('never says Read from provider acceptance or push', () => {
    expect(deliveryStatus(row({ outcome: 'accepted', provider_accepted: true, pushed: true })).label).toBe('Sent');
  });
  it('says Read only on a recipient acknowledgement', () => {
    expect(deliveryStatus(row({ outcome: 'accepted', provider_accepted: true, read_acknowledged: true })).label).toBe('Read');
  });
  it('says Delivered only from a delivery report', () => {
    expect(deliveryStatus(row({ outcome: 'delivered', provider_accepted: true, delivered: true })).label).toBe('Delivered');
    expect(deliveryStatus(row({ outcome: 'delivered', provider_accepted: true, delivered: null })).label).toBe('Sent');
  });
  it('explains that a channel without reports shows Sent, not Delivered', () => {
    expect(deliveryStatus(row({ outcome: 'accepted', provider_accepted: true })).explanation).toMatch(/does not report delivery/);
  });
  it('maps failed and undelivered to Failed', () => {
    expect(deliveryStatus(row({ outcome: 'failed' })).label).toBe('Failed');
    expect(deliveryStatus(row({ outcome: 'undelivered', provider_accepted: true, delivered: false })).label).toBe('Failed');
  });
  it('maps indeterminate to Being confirmed with the spec copy', () => {
    const view = deliveryStatus(row({ outcome: 'indeterminate' }));
    expect(view.label).toBe('Being confirmed');
    expect(view.explanation).toBe('Being confirmed. We will not send it again unless it is safe to do so.');
  });
});

describe('US-09.4 DispatchStatusPage', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    setOnline(true);
  });

  const renderPage = () =>
    renderWithProviders(<DispatchStatusPage />, {
      path: '/communication/dispatches/:id',
      route: `/communication/dispatches/${DISPATCH}`,
    });

  it('shows the denied state without the outbox.read capability and never reads the dispatch', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub([]) as never);
    renderPage();
    expect(await screen.findByText('You do not have access to this area.')).toBeInTheDocument();
    expect(vi.mocked(backendApi.get).mock.calls.some(([p]) => String(p).includes('/dispatches/'))).toBe(false);
  });

  it('renders one row per recipient and channel with truthful labels', async () => {
    vi.mocked(backendApi.get).mockImplementation(
      getStub(['communication.outbox.read'], {
        [`/communication/dispatches/${DISPATCH}`]: {
          dispatch_ref: DISPATCH,
          items: [
            row({ outcome: 'accepted', provider_accepted: true, pushed: true }),
            row({ outcome: 'indeterminate', channel: 'push' }),
          ],
          limit: 50,
          offset: 0,
          has_more: false,
        },
      }) as never,
    );
    renderPage();
    expect(await screen.findByText('Sent')).toBeInTheDocument();
    expect(screen.getByText('Being confirmed')).toBeInTheDocument();
    expect(screen.queryByText('Read')).not.toBeInTheDocument();
    const call = vi.mocked(backendApi.get).mock.calls.find(([p]) => String(p).includes('/dispatches/'));
    expect(call?.[1]).toMatchObject({ params: { organization_id: ORG_ID, limit: 50, offset: 0 } });
  });

  it('shows a plain-language error discriminated by code', async () => {
    vi.mocked(backendApi.get).mockImplementation(
      getStub(['communication.outbox.read'], {
        [`/communication/dispatches/${DISPATCH}`]: apiError('COMM_DISPATCH_NOT_FOUND', 404),
      }) as never,
    );
    renderPage();
    expect(await screen.findByText('This delivery record was not found.')).toBeInTheDocument();
  });

  it('shows the offline state and does not read while offline', async () => {
    setOnline(false);
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.outbox.read']) as never);
    renderPage();
    expect(await screen.findByText('Online required; nothing is saved here')).toBeInTheDocument();
    expect(vi.mocked(backendApi.get).mock.calls.some(([p]) => String(p).includes('/dispatches/'))).toBe(false);
  });
});
