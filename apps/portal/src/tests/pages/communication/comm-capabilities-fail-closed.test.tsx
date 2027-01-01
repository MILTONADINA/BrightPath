/**
 * Fail-closed proof: a person whose capability projection names no
 * communication grant sees the not-available state on every screen and nothing
 * is requested. fetchCommCapabilities (the ids that are not named school grants)
 * grants none. No stand-in for that function here, on purpose.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { fetchCommCapabilities } from '@/lib/api/comm-safety';
import { ORG_ID, getStub, projectionBody, renderWithProviders, setOnline } from './comm-test-utils';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
vi.mock('@/lib/backend-api', () => ({
  // The projection answers an unrelated grant only (FR-024.a).
  backendApi: { get: vi.fn(async () => ({ data: projectionBody(['BP-GRANT-REVOKE-001']) })) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'me' }, getCurrentOrganizationId: () => ORG_ID }),
}));
vi.mock('@/hooks/useConversations', () => ({
  useConversationMessages: () => ({
    data: [{ id: 'm1', sender_id: 'someone-else', message: 'Hello', created_at: '2026-11-12T08:00:00Z' }],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    isFetchingNextPage: false,
  }),
  useSendMessage: () => ({ mutate: vi.fn(), isPending: false }),
  useMarkMessagesRead: () => ({ mutate: vi.fn() }),
}));

import { backendApi } from '@/lib/api/backendApi';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import EmergencyConsolePage from '@/pages/communication/emergency/EmergencyConsolePage';
import DispatchStatusPage from '@/pages/communication/dispatch/DispatchStatusPage';
import ModerationWorkspacePage from '@/pages/communication/moderation/ModerationWorkspacePage';
import { MessageThread } from '@/pages/messaging/MessageThread';

const ID = '22222222-2222-4222-8222-222222222222';
/** A backend that would grant everything, if the client ever asked it. */
const EVERYTHING = [
  'communication.emergency.initiate',
  'communication.report',
  'communication.block',
  'communication.outbox.read',
  'communication.moderation.view',
];

function expectNoRequest() {
  expect(backendApi.get).not.toHaveBeenCalled();
  expect(backendApi.post).not.toHaveBeenCalled();
  expect(backendApi.patch).not.toHaveBeenCalled();
}

describe('fail-closed proof: no communication capability is granted and no request is made', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __resetProjectionStoreForTests();
    vi.mocked(backendApi.get).mockImplementation(getStub(EVERYTHING) as never);
    setOnline(true);
  });

  it('fetchCommCapabilities returns no capabilities', async () => {
    await expect(fetchCommCapabilities(ORG_ID)).resolves.toEqual(new Set());
    expectNoRequest();
  });

  it('the emergency console shows that the caller has no authority', async () => {
    renderWithProviders(<EmergencyConsolePage />);
    expect(await screen.findByText('You are not a named emergency authority for this school.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start alert' })).not.toBeInTheDocument();
    expectNoRequest();
  });

  it('a received message offers no report or block action', async () => {
    renderWithProviders(<MessageThread conversationId="conversation-1" />);
    expect(await screen.findByText('Hello')).toBeInTheDocument();
    await expect(
      screen.findByRole('button', { name: 'Message safety actions' }, { timeout: 500 }),
    ).rejects.toThrow();
    expectNoRequest();
  });

  it('the delivery status screen shows no access', async () => {
    renderWithProviders(<DispatchStatusPage />, {
      path: '/communication/dispatches/:id',
      route: `/communication/dispatches/${ID}`,
    });
    expect(await screen.findByText('You do not have access to this area.')).toBeInTheDocument();
    expectNoRequest();
  });

  it('the moderation workspace shows no access and no case list', async () => {
    renderWithProviders(<ModerationWorkspacePage />);
    expect(await screen.findByText('You do not have access to this area.')).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expectNoRequest();
  });
});
