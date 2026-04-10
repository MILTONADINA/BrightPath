import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/communication', () => ({
  sendMessage: vi.fn().mockResolvedValue({}),
  fetchInbox: vi.fn().mockResolvedValue([]),
  fetchSentMessages: vi.fn().mockResolvedValue([]),
  markMessageRead: vi.fn().mockResolvedValue(undefined),
  deleteMessage: vi.fn().mockResolvedValue(undefined),
  createAnnouncement: vi.fn().mockResolvedValue({}),
  fetchAnnouncements: vi.fn().mockResolvedValue([]),
  updateAnnouncement: vi.fn().mockResolvedValue({}),
  deleteAnnouncement: vi.fn().mockResolvedValue(undefined),
  fetchNotifications: vi.fn().mockResolvedValue([]),
  markNotificationRead: vi.fn().mockResolvedValue(undefined),
  markAllNotificationsRead: vi.fn().mockResolvedValue(undefined),
  createNotification: vi.fn().mockResolvedValue({}),
  getUnreadNotificationCount: vi.fn().mockResolvedValue(0),
  fetchCommunicationSettings: vi.fn().mockResolvedValue({}),
  updateCommunicationSettings: vi.fn().mockResolvedValue({}),
  fetchCommunicationPermissions: vi.fn().mockResolvedValue([]),
  updateCommunicationPermission: vi.fn().mockResolvedValue({}),
  fetchAllowedRecipients: vi.fn().mockResolvedValue([]),
  fetchMessageApprovals: vi.fn().mockResolvedValue([]),
  approveOrRejectMessage: vi.fn().mockResolvedValue({}),
  fetchBroadcastLogs: vi.fn().mockResolvedValue([]),
  createBroadcastLog: vi.fn().mockResolvedValue({}),
  updateBroadcastLog: vi.fn().mockResolvedValue({}),
  getDeliveryStatus: vi.fn().mockResolvedValue({}),
  updateDeliveryTracking: vi.fn().mockResolvedValue({}),
  setupDefaultTemplates: vi.fn().mockResolvedValue({}),
  sendWhatsAppMessage: vi.fn().mockResolvedValue({}),
  fetchWebhookEndpoints: vi.fn().mockResolvedValue([]),
  createWebhookEndpoint: vi.fn().mockResolvedValue({}),
  updateWebhookEndpoint: vi.fn().mockResolvedValue({}),
  deleteWebhookEndpoint: vi.fn().mockResolvedValue(undefined),
  fetchWebhookDeliveries: vi.fn().mockResolvedValue([]),
  retryWebhookDelivery: vi.fn().mockResolvedValue({}),
  checkMpesaConfigured: vi.fn().mockResolvedValue(false),
  checkSmsConfigured: vi.fn().mockResolvedValue(false),
  checkWhatsappConfigured: vi.fn().mockResolvedValue(false),
  checkAirtelConfigured: vi.fn().mockResolvedValue(false),
  checkMtnConfigured: vi.fn().mockResolvedValue(false),
  fetchBroadcastRecipientCounts: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useInbox,
  useSentMessages,
  useAnnouncements,
  useNotifications,
  useUnreadNotificationCount,
  useSendMessage,
  useMarkMessageRead,
  useDeleteMessage,
  useCreateAnnouncement,
  useUpdateAnnouncement,
  useDeleteAnnouncement,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '@/hooks/queries/useCommunication';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCommunication hooks', () => {
  it('useInbox returns result', () => {
    const { result } = renderHook(() => useInbox(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useSentMessages returns result', () => {
    const { result } = renderHook(() => useSentMessages(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAnnouncements returns result', () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useNotifications returns result', () => {
    const { result } = renderHook(() => useNotifications(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUnreadNotificationCount returns result', () => {
    const { result } = renderHook(() => useUnreadNotificationCount(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useSendMessage returns mutation', () => {
    const { result } = renderHook(() => useSendMessage(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useMarkMessageRead returns mutation', () => {
    const { result } = renderHook(() => useMarkMessageRead(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDeleteMessage returns mutation', () => {
    const { result } = renderHook(() => useDeleteMessage(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateAnnouncement returns mutation', () => {
    const { result } = renderHook(() => useCreateAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpdateAnnouncement returns mutation', () => {
    const { result } = renderHook(() => useUpdateAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDeleteAnnouncement returns mutation', () => {
    const { result } = renderHook(() => useDeleteAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useMarkNotificationRead returns mutation', () => {
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useMarkAllNotificationsRead returns mutation', () => {
    const { result } = renderHook(() => useMarkAllNotificationsRead(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
