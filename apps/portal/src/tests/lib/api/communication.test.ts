/**
 * Tests for communication.ts API service layer
 *
 * Mocks backendApi and tests each exported function.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  sendMessage,
  fetchInbox,
  fetchSentMessages,
  markMessageRead,
  deleteMessage,
  createAnnouncement,
  fetchAnnouncements,
  updateAnnouncement,
  deleteAnnouncement,
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getUnreadNotificationCount,
  fetchCommunicationSettings,
  updateCommunicationSettings,
  fetchCommunicationPermissions,
  updateCommunicationPermission,
  fetchAllowedRecipients,
  fetchMessageApprovals,
  approveOrRejectMessage,
  fetchBroadcastLogs,
  createBroadcastLog,
  updateBroadcastLog,
  getDeliveryStatus,
  updateDeliveryTracking,
  setupDefaultTemplates,
  sendWhatsAppMessage,
  fetchWebhookEndpoints,
  createWebhookEndpoint,
  updateWebhookEndpoint,
  deleteWebhookEndpoint,
  fetchWebhookDeliveries,
  retryWebhookDelivery,
  checkMpesaConfigured,
  checkSmsConfigured,
  checkWhatsappConfigured,
  checkAirtelConfigured,
  checkMtnConfigured,
  fetchBroadcastRecipientCounts,
  fetchAutomationWorkflows,
  createAutomationWorkflow,
  updateAutomationWorkflow,
  toggleAutomationWorkflow,
  deleteAutomationWorkflow,
  fetchWorkflowExecutions,
  fetchTenantCommunications,
  createCommunicationDraft,
  fetchCommunicationRecipients,
  addCommunicationRecipients,
  sendCommunicationById,
  fetchUnreadParentMessages,
  fetchStudentAnnouncements,
  sendBroadcastByRecipientType,
  fetchBroadcastLogById,
  fetchMessageDeliveryRecipients,
  retryFailedDelivery,
  fetchClassEnrollmentIds,
  fetchDepartmentStaffIds,
  fetchProfilePhoneNumbers,
  createBulkNotificationRecords,
  updateNotificationStatuses,
  fetchAllRecipients,
  fetchMessageStats,
  fetchTenantInstitutionLevel,
  fetchSandboxSettings,
  updateSandboxMode,
  fetchStudentCommunicationMessages,
  sendParentToSchoolMessage,
} from '@/lib/api/communication';

const mockGet = vi.mocked(backendApi.get);
const mockPost = vi.mocked(backendApi.post);
const mockPatch = vi.mocked(backendApi.patch);
const mockDelete = vi.mocked(backendApi.delete);

describe('Communication API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // MESSAGING
  // ============================================================================

  describe('sendMessage', () => {
    it('should post to /communication/messages', async () => {
      const result = { message: { id: 'm1' }, recipients: [] };
      mockPost.mockResolvedValue({ data: result });
      const input = { recipient_ids: ['u1'], subject: 'Hi', body: 'Hello' };
      const res = await sendMessage(input);
      expect(mockPost).toHaveBeenCalledWith('/communication/messages', input);
      expect(res).toEqual(result);
    });
  });

  // The mailbox split is server-side: CommMessagesQueryDto.folder defaults to
  // `inbox`, so a "Sent" view that never sends `folder` filters an inbox page.
  describe('fetchInbox', () => {
    it('should ask for the inbox folder and decode the page envelope', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'm1', sender_id: 'other', content: 'hi', is_read: false }],
          meta: { total: 1, page: 1, limit: 25, hasMore: false },
        },
      });
      const res = await fetchInbox('user1', 25);
      expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
        params: { folder: 'inbox', page: 1, limit: 25 },
      });
      expect(res).toHaveLength(1);
      expect(res[0]).toMatchObject({ id: 'm1', content: 'hi' });
    });

    it('should use default page size of 50', async () => {
      mockGet.mockResolvedValue({
        data: { data: [], meta: { total: 0, page: 1, limit: 50, hasMore: false } },
      });
      await fetchInbox('user1');
      expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
        params: { folder: 'inbox', page: 1, limit: 50 },
      });
    });
  });

  describe('fetchSentMessages', () => {
    it('should ask the server for the sent folder', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 's1', sender_id: 'user1', content: 'sent', is_read: true }],
          meta: { total: 1, page: 1, limit: 10, hasMore: false },
        },
      });
      const res = await fetchSentMessages('user1', 10);
      expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
        params: { folder: 'sent', page: 1, limit: 10 },
      });
      expect(res).toHaveLength(1);
      expect(res[0]).toMatchObject({ id: 's1' });
    });
  });

  describe('markMessageRead', () => {
    it('should patch to mark message read', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await markMessageRead('rec1');
      expect(mockPatch).toHaveBeenCalledWith('/communication/messages/rec1/read');
    });
  });

  describe('deleteMessage', () => {
    it('should delete a message', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deleteMessage('rec1');
      expect(mockDelete).toHaveBeenCalledWith('/communication/messages/rec1');
    });
  });

  // ============================================================================
  // ANNOUNCEMENTS
  // ============================================================================

  describe('createAnnouncement', () => {
    it('should post announcement data', async () => {
      const announcement = { id: 'a1', title: 'Test' };
      mockPost.mockResolvedValue({ data: announcement });
      const input = { title: 'Test', content: 'Body', target_audience: 'all' as const };
      const res = await createAnnouncement(input);
      expect(mockPost).toHaveBeenCalledWith('/communication/announcements', input);
      expect(res).toEqual(announcement);
    });
  });

  describe('fetchAnnouncements', () => {
    // CommAnnouncementsQueryDto declares type/target_audience/classId (+page/limit).
    it('should send only the filters the DTO declares', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchAnnouncements({ target_audience: 'staff', limit: 10 });
      expect(mockGet).toHaveBeenCalledWith('/communication/announcements', {
        params: { target_audience: 'staff', limit: 10 },
      });
    });

    it('should handle empty params', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchAnnouncements();
      expect(mockGet).toHaveBeenCalledWith('/communication/announcements', {
        params: {},
      });
    });
  });

  describe('updateAnnouncement', () => {
    it('should patch announcement', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'a1', title: 'Updated' } });
      const res = await updateAnnouncement('a1', { title: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/communication/announcements/a1', { title: 'Updated' });
      expect(res.title).toBe('Updated');
    });
  });

  describe('deleteAnnouncement', () => {
    it('should delete announcement', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deleteAnnouncement('a1');
      expect(mockDelete).toHaveBeenCalledWith('/communication/announcements/a1');
    });
  });

  // ============================================================================
  // NOTIFICATIONS
  // ============================================================================

  describe('fetchNotifications', () => {
    // The controller binds no @Query DTO: recipient comes from the JWT and the
    // service caps at 50 rows, so userId/limit are not sent as filters the
    // endpoint cannot honour.
    it('should get notifications for the authenticated user', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchNotifications('u1');
      expect(mockGet).toHaveBeenCalledWith('/communication/notifications');
    });

    // notification-records.service.ts answers camelCase rows with a `read`
    // boolean — there is no read_at timestamp and no link_url to read.
    it('decodes the camelCase row the endpoint actually returns', async () => {
      mockGet.mockResolvedValue({
        data: [
          {
            id: 'n1',
            tenantId: 't1',
            userId: 'u1',
            title: 'Fees due',
            message: 'Term 2 invoice',
            type: 'payment',
            read: true,
            createdAt: '2026-08-01T10:00:00.000Z',
          },
        ],
      });
      const res = await fetchNotifications('u1');
      expect(res).toEqual([
        {
          id: 'n1',
          tenant_id: 't1',
          user_id: 'u1',
          title: 'Fees due',
          message: 'Term 2 invoice',
          type: 'payment',
          channels: undefined,
          data: null,
          is_read: true,
          created_at: '2026-08-01T10:00:00.000Z',
        },
      ]);
    });
  });

  describe('markNotificationRead', () => {
    it('should post to mark notification read', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await markNotificationRead('n1');
      expect(mockPost).toHaveBeenCalledWith('/notifications/n1/read');
    });
  });

  describe('markAllNotificationsRead', () => {
    it('should post to mark all read', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await markAllNotificationsRead('u1');
      expect(mockPost).toHaveBeenCalledWith('/notifications/read-all', { userId: 'u1' });
    });
  });

  describe('getUnreadNotificationCount', () => {
    it('should return count from /notifications/unread-count', async () => {
      mockGet.mockResolvedValue({ data: { count: 5 } });
      const res = await getUnreadNotificationCount('u1');
      expect(mockGet).toHaveBeenCalledWith('/notifications/unread-count', {
        params: { userId: 'u1' },
      });
      expect(res).toBe(5);
    });
  });

  // ============================================================================
  // COMMUNICATION SETTINGS & PERMISSIONS
  // ============================================================================

  describe('fetchCommunicationSettings', () => {
    it('should get communication settings', async () => {
      const settings = { id: 's1', sms_enabled: true };
      mockGet.mockResolvedValue({ data: settings });
      const res = await fetchCommunicationSettings();
      expect(mockGet).toHaveBeenCalledWith('/communication/settings');
      expect(res).toEqual(settings);
    });
  });

  describe('updateCommunicationSettings', () => {
    it('should post updated settings', async () => {
      const settings = { id: 's1', sms_enabled: false };
      mockPost.mockResolvedValue({ data: settings });
      const res = await updateCommunicationSettings('t1', { sms_enabled: false });
      expect(mockPost).toHaveBeenCalledWith('/communication/settings', { sms_enabled: false });
      expect(res).toEqual(settings);
    });
  });

  describe('fetchCommunicationPermissions', () => {
    it('should get permissions list', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'p1' }] });
      const res = await fetchCommunicationPermissions();
      expect(mockGet).toHaveBeenCalledWith('/communication/permissions');
      expect(res).toEqual([{ id: 'p1' }]);
    });
  });

  describe('updateCommunicationPermission', () => {
    it('should post permission update', async () => {
      mockPost.mockResolvedValue({ data: { id: 'p1' } });
      const res = await updateCommunicationPermission('t1', 'teacher', 'sms', { can_send: true });
      expect(mockPost).toHaveBeenCalledWith('/communication/permissions', {
        role: 'teacher', channel: 'sms', can_send: true,
      });
      expect(res).toEqual({ id: 'p1' });
    });
  });

  describe('fetchAllowedRecipients', () => {
    it('should get allowed recipients', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'r1' }] });
      const res = await fetchAllowedRecipients();
      expect(mockGet).toHaveBeenCalledWith('/communication/allowed-recipients');
      expect(res).toEqual([{ id: 'r1' }]);
    });
  });

  // ============================================================================
  // MESSAGE APPROVALS
  // ============================================================================

  describe('fetchMessageApprovals', () => {
    it('should get approvals', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ap1' }] });
      const res = await fetchMessageApprovals();
      expect(mockGet).toHaveBeenCalledWith('/communication/approvals', {
        params: { status: 'pending', limit: 100 },
      });
      expect(res).toEqual([{ id: 'ap1' }]);
    });
  });

  describe('approveOrRejectMessage', () => {
    it('should post approval review', async () => {
      mockPost.mockResolvedValue({ data: { status: 'approved' } });
      const res = await approveOrRejectMessage('ap1', 'approved');
      expect(mockPost).toHaveBeenCalledWith('/communication/approvals/ap1/review', {
        status: 'approved', rejectionReason: undefined,
      });
      expect(res).toEqual({ status: 'approved' });
    });

    it('should post rejection with reason', async () => {
      mockPost.mockResolvedValue({ data: { status: 'rejected' } });
      await approveOrRejectMessage('ap1', 'rejected', 'Inappropriate');
      expect(mockPost).toHaveBeenCalledWith('/communication/approvals/ap1/review', {
        status: 'rejected', rejectionReason: 'Inappropriate',
      });
    });
  });

  // ============================================================================
  // BROADCAST LOGS
  // ============================================================================

  describe('fetchBroadcastLogs', () => {
    it('should get broadcast logs', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'b1' }] });
      const res = await fetchBroadcastLogs();
      expect(mockGet).toHaveBeenCalledWith('/communication/broadcasts');
      expect(res).toEqual([{ id: 'b1' }]);
    });
  });

  describe('createBroadcastLog', () => {
    it('translates the form shape to the backend CommCreateBroadcastDto contract', async () => {
      const broadcastData = {
        broadcastType: 'single_tenant',
        subject: 'Test',
        content: 'Body',
        channels: ['sms'],
        recipientCount: 100,
      };
      mockPost.mockResolvedValue({ data: { id: 'b1' } });
      const res = await createBroadcastLog(broadcastData);
      expect(mockPost).toHaveBeenCalledWith('/communication/broadcasts', {
        message: 'Test\n\nBody',
        recipient_type: 'all',
      });
      expect(res).toEqual({ id: 'b1' });
    });

    it('passes recipientType and filterIds through when provided', async () => {
      mockPost.mockResolvedValue({ data: { id: 'b2' } });
      await createBroadcastLog({
        broadcastType: 'single_tenant',
        subject: '',
        content: 'Body only',
        channels: [],
        recipientCount: 5,
        recipientType: 'role',
        filterIds: ['teacher'],
      });
      expect(mockPost).toHaveBeenCalledWith('/communication/broadcasts', {
        message: 'Body only',
        recipient_type: 'role',
        filter_ids: ['teacher'],
      });
    });
  });

  describe('updateBroadcastLog', () => {
    it('should patch broadcast log', async () => {
      mockPatch.mockResolvedValue({ data: undefined });
      await updateBroadcastLog('b1', 't1', { sentCount: 50, deliveredCount: 45 });
      expect(mockPatch).toHaveBeenCalledWith('/communication/broadcasts/b1', {
        sentCount: 50, deliveredCount: 45,
      });
    });
  });

  // ============================================================================
  // DELIVERY TRACKING
  // ============================================================================

  describe('getDeliveryStatus', () => {
    it('should get delivery status', async () => {
      const status = { id: 'd1', messageId: 'm1', channel: 'sms', status: 'delivered' };
      mockGet.mockResolvedValue({ data: status });
      const res = await getDeliveryStatus('m1');
      expect(mockGet).toHaveBeenCalledWith('/communication/delivery/m1');
      expect(res).toEqual(status);
    });
  });

  describe('updateDeliveryTracking', () => {
    it('should post delivery update', async () => {
      mockPost.mockResolvedValue({ data: { id: 'd1' } });
      const res = await updateDeliveryTracking({ messageId: 'm1', status: 'delivered' });
      expect(mockPost).toHaveBeenCalledWith('/communication/delivery/track', {
        messageId: 'm1', status: 'delivered',
      });
      expect(res).toEqual({ id: 'd1' });
    });
  });

  // ============================================================================
  // TEMPLATES
  // ============================================================================

  describe('setupDefaultTemplates', () => {
    it('should post templates', async () => {
      const input = { templates: [{ name: 'Welcome', category: 'onboarding', body: 'Hello', channel: ['sms'], variables: ['name'] }] };
      mockPost.mockResolvedValue({ data: { success: true } });
      const res = await setupDefaultTemplates(input);
      expect(mockPost).toHaveBeenCalledWith('/communication/templates/defaults', input);
      expect(res).toEqual({ success: true });
    });
  });

  // ============================================================================
  // WHATSAPP
  // ============================================================================

  // NOTE: The backend implements no /communication/whatsapp/send or
  // /communication/webhooks* routes, so these helpers throw instead of
  // firing guaranteed-404 requests.

  describe('sendWhatsAppMessage', () => {
    it('throws without making a network call', async () => {
      const params = { tenant_id: 't1', to: '+254700000000', message: 'Hello' };
      await expect(sendWhatsAppMessage(params)).rejects.toThrow('unavailable');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // WEBHOOK ENDPOINTS
  // ============================================================================

  describe('fetchWebhookEndpoints', () => {
    it('throws without making a network call', async () => {
      await expect(fetchWebhookEndpoints()).rejects.toThrow('not available');
      expect(mockGet).not.toHaveBeenCalled();
    });
  });

  describe('createWebhookEndpoint', () => {
    it('throws without making a network call', async () => {
      const params = { name: 'Hook1', url: 'https://example.com', events: ['message.sent'], secret: 'sec' };
      await expect(createWebhookEndpoint(params)).rejects.toThrow('not available');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('updateWebhookEndpoint', () => {
    it('throws without making a network call', async () => {
      await expect(updateWebhookEndpoint('wh1', { name: 'Updated' })).rejects.toThrow('not available');
      expect(mockPatch).not.toHaveBeenCalled();
    });
  });

  describe('deleteWebhookEndpoint', () => {
    it('throws without making a network call', async () => {
      await expect(deleteWebhookEndpoint('wh1')).rejects.toThrow('not available');
      expect(mockDelete).not.toHaveBeenCalled();
    });
  });

  describe('fetchWebhookDeliveries', () => {
    it('throws without making a network call', async () => {
      await expect(fetchWebhookDeliveries('wh1', 25)).rejects.toThrow('not available');
      expect(mockGet).not.toHaveBeenCalled();
    });
  });

  describe('retryWebhookDelivery', () => {
    it('throws without making a network call', async () => {
      await expect(retryWebhookDelivery('wd1')).rejects.toThrow('not available');
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // INTEGRATION STATUS CHECKS
  // ============================================================================

  describe('checkMpesaConfigured', () => {
    it('should return true when configured', async () => {
      mockGet.mockResolvedValue({ data: { is_configured: true } });
      const res = await checkMpesaConfigured();
      expect(res).toBe(true);
    });

    it('should return false when not configured', async () => {
      mockGet.mockResolvedValue({ data: { is_configured: false } });
      const res = await checkMpesaConfigured();
      expect(res).toBe(false);
    });

    it('propagates an unavailable status', async () => {
      mockGet.mockRejectedValue(new Error('Network'));
      await expect(checkMpesaConfigured()).rejects.toThrow('Network');
    });

    it('rejects malformed status data', async () => {
      mockGet.mockResolvedValue({ data: null });
      await expect(checkMpesaConfigured()).rejects.toBeInstanceOf(TypeError);
    });
  });

  describe('checkSmsConfigured', () => {
    it('should return configured status', async () => {
      mockGet.mockResolvedValue({ data: { is_configured: true } });
      expect(await checkSmsConfigured()).toBe(true);
    });

    it('propagates status errors', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      await expect(checkSmsConfigured()).rejects.toThrow('fail');
    });
  });

  describe('checkWhatsappConfigured', () => {
    it('should return configured status', async () => {
      mockGet.mockResolvedValue({ data: { is_configured: true } });
      expect(await checkWhatsappConfigured()).toBe(true);
    });

    it('propagates status errors', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      await expect(checkWhatsappConfigured()).rejects.toThrow('fail');
    });
  });

  describe('checkAirtelConfigured', () => {
    it('should return configured status', async () => {
      mockGet.mockResolvedValue({ data: { is_active: true } });
      expect(await checkAirtelConfigured()).toBe(true);
    });

    it('propagates status errors', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      await expect(checkAirtelConfigured()).rejects.toThrow('fail');
    });
  });

  describe('checkMtnConfigured', () => {
    it('should return configured status', async () => {
      mockGet.mockResolvedValue({ data: { is_active: true } });
      expect(await checkMtnConfigured()).toBe(true);
    });

    it('propagates status errors', async () => {
      mockGet.mockRejectedValue(new Error('fail'));
      await expect(checkMtnConfigured()).rejects.toThrow('fail');
    });
  });

  // ============================================================================
  // BROADCAST RECIPIENT COUNTS
  // ============================================================================

  describe('fetchBroadcastRecipientCounts', () => {
    it('should get recipient counts', async () => {
      const counts = { all: 100, all_parents: 50, all_staff: 30, all_students: 20 };
      mockGet.mockResolvedValue({ data: counts });
      const res = await fetchBroadcastRecipientCounts();
      expect(mockGet).toHaveBeenCalledWith('/communication/broadcast/recipient-counts');
      expect(res).toEqual(counts);
    });
  });

  // ============================================================================
  // AUTOMATION WORKFLOWS
  // ============================================================================

  describe('fetchAutomationWorkflows', () => {
    it('should get workflows', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'wf1' }] });
      const res = await fetchAutomationWorkflows();
      expect(mockGet).toHaveBeenCalledWith('/communication/workflows');
      expect(res).toEqual([{ id: 'wf1' }]);
    });
  });

  describe('createAutomationWorkflow', () => {
    it('should post workflow', async () => {
      const workflow = { name: 'Test', trigger_type: 'event' as const, trigger_config: {}, actions: [], is_enabled: true };
      mockPost.mockResolvedValue({ data: { id: 'wf1', ...workflow } });
      const res = await createAutomationWorkflow(workflow);
      expect(mockPost).toHaveBeenCalledWith('/communication/workflows', workflow);
      expect(res.id).toBe('wf1');
    });
  });

  describe('updateAutomationWorkflow', () => {
    it('should patch workflow', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'wf1', name: 'Updated' } });
      const res = await updateAutomationWorkflow('wf1', { name: 'Updated' });
      expect(mockPatch).toHaveBeenCalledWith('/communication/workflows/wf1', { name: 'Updated' });
      expect(res.name).toBe('Updated');
    });
  });

  describe('toggleAutomationWorkflow', () => {
    it('should toggle workflow', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await toggleAutomationWorkflow('wf1', false);
      expect(mockPost).toHaveBeenCalledWith('/communication/workflows/wf1/toggle', { enabled: false });
    });
  });

  describe('deleteAutomationWorkflow', () => {
    it('should delete workflow', async () => {
      mockDelete.mockResolvedValue({ data: undefined });
      await deleteAutomationWorkflow('wf1');
      expect(mockDelete).toHaveBeenCalledWith('/communication/workflows/wf1');
    });
  });

  describe('fetchWorkflowExecutions', () => {
    it('should get executions with limit', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'ex1' }] });
      const res = await fetchWorkflowExecutions('wf1', 10);
      expect(mockGet).toHaveBeenCalledWith('/communication/workflows/wf1/executions', { params: { limit: 10 } });
      expect(res).toEqual([{ id: 'ex1' }]);
    });
  });

  // ============================================================================
  // EXTENDED COMMUNICATION METHODS
  // ============================================================================

  describe('fetchTenantCommunications', () => {
    it('should get tenant communications', async () => {
      mockGet.mockResolvedValue({
        data: [{ id: 'c1' }],
        meta: { hasMore: false, nextCursor: null, total: 1, limit: 10 },
      });
      const res = await fetchTenantCommunications('t1', 10);
      expect(mockGet).toHaveBeenCalledWith('/communications/pages', { params: { limit: 10 } });
      expect(res).toEqual([{ id: 'c1' }]);
    });
  });

  describe('createCommunicationDraft', () => {
    it('should post draft', async () => {
      const payload = { type: 'sms', body: 'Hello' };
      mockPost.mockResolvedValue({ data: { id: 'd1' } });
      const res = await createCommunicationDraft(payload, 'draft-key-1');
      expect(mockPost).toHaveBeenCalledWith('/communications', payload, {
        headers: { 'x-idempotency-key': 'draft-key-1' },
      });
      expect(res).toEqual({ id: 'd1' });
    });
  });

  describe('fetchCommunicationRecipients', () => {
    it('should get recipients by type', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'r1' }] });
      const res = await fetchCommunicationRecipients('students', 's1');
      expect(mockGet).toHaveBeenCalledWith('/communications/recipients/students', {
        params: { organizationId: 's1' },
      });
      expect(res).toEqual([{ id: 'r1' }]);
    });

    it('lets the backend resolve a single-school tenant when no organization is available', async () => {
      mockGet.mockResolvedValue({ data: [] });
      await fetchCommunicationRecipients('staff');
      expect(mockGet).toHaveBeenCalledWith('/communications/recipients/staff', {
        params: undefined,
      });
    });
  });

  describe('addCommunicationRecipients', () => {
    it('should post recipients', async () => {
      const payload = {
        communicationId: 'c1',
        recipients: [{ recipient_id: 'r1', recipient_type: 'student' as const }],
      };
      mockPost.mockResolvedValue({ data: { success: true } });
      const res = await addCommunicationRecipients(payload);
      expect(mockPost).toHaveBeenCalledWith('/communications/recipients', payload);
      expect(res).toEqual({ success: true });
    });
  });

  describe('sendCommunicationById', () => {
    it('should send communication', async () => {
      mockPost.mockResolvedValue({ data: { id: 'c1' } });
      const res = await sendCommunicationById('c1');
      expect(mockPost).toHaveBeenCalledWith('/communications/c1/send');
      expect(res).toEqual({ id: 'c1' });
    });
  });

  describe('fetchUnreadParentMessages', () => {
    it('should get unread messages', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'm1' }] });
      const res = await fetchUnreadParentMessages('p1');
      expect(mockGet).toHaveBeenCalledWith('/communications/messages/unread', {
        params: { parentProfileId: 'p1' },
      });
      expect(res).toEqual([{ id: 'm1' }]);
    });
  });

  describe('fetchStudentAnnouncements', () => {
    it('should get student announcements', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'a1' }] });
      const res = await fetchStudentAnnouncements();
      expect(mockGet).toHaveBeenCalledWith('/communications/announcements/student');
      expect(res).toEqual([{ id: 'a1' }]);
    });
  });

  describe('sendBroadcastByRecipientType', () => {
    it('should send broadcast', async () => {
      const input = { subject: 'Test', body: 'Body', recipientType: 'all_parents' };
      mockPost.mockResolvedValue({ data: { message: {}, recipientCount: 50 } });
      const res = await sendBroadcastByRecipientType(input);
      expect(mockPost).toHaveBeenCalledWith('/communication/messages/broadcast', input);
      expect(res.recipientCount).toBe(50);
    });
  });

  // ============================================================================
  // DELIVERY TRACKING EXTENDED
  // ============================================================================

  describe('fetchBroadcastLogById', () => {
    it('should get broadcast log by ID', async () => {
      mockGet.mockResolvedValue({ data: { id: 'b1' } });
      const res = await fetchBroadcastLogById('b1');
      expect(mockGet).toHaveBeenCalledWith('/communication/broadcasts/b1');
      expect(res).toEqual({ id: 'b1' });
    });
  });

  describe('fetchMessageDeliveryRecipients', () => {
    it('should get delivery recipients', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'r1' }] });
      const res = await fetchMessageDeliveryRecipients('m1', 'sms');
      expect(mockGet).toHaveBeenCalledWith('/communication/delivery/m1/recipients', {
        params: { channel: 'sms' },
      });
      expect(res).toEqual([{ id: 'r1' }]);
    });
  });

  describe('retryFailedDelivery', () => {
    it('should retry delivery', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await retryFailedDelivery('n1');
      expect(mockPost).toHaveBeenCalledWith('/communication/delivery/n1/retry');
    });
  });

  // ============================================================================
  // RECIPIENT RESOLUTION
  // ============================================================================

  // NOTE: the backend exposes ONLY GET /communications/recipients/:type
  // (students|parents|staff). There is NO route that resolves recipients by
  // class or by department, and NO phone-by-profile-id lookup. The previous
  // singular /communication/recipients/class|department|phones paths were never
  // registered, so every call 404'd and was silently swallowed (the "Add Class
  // Students" / "Add Department Staff" controls did nothing). These helpers now
  // honest-degrade: they throw the shared sentinel WITHOUT a guaranteed-404
  // request, and the compose UI disables the two group controls behind a tooltip.

  describe('fetchClassEnrollmentIds', () => {
    it('throws the unavailable sentinel without making a network call', async () => {
      await expect(fetchClassEnrollmentIds('c1')).rejects.toThrow(
        'not available',
      );
      expect(mockGet).not.toHaveBeenCalled();
    });
  });

  describe('fetchDepartmentStaffIds', () => {
    it('throws the unavailable sentinel without making a network call', async () => {
      await expect(fetchDepartmentStaffIds('d1')).rejects.toThrow(
        'not available',
      );
      expect(mockGet).not.toHaveBeenCalled();
    });
  });

  describe('fetchProfilePhoneNumbers', () => {
    it('throws the unavailable sentinel without making a network call', async () => {
      await expect(fetchProfilePhoneNumbers(['p1'])).rejects.toThrow(
        'not available',
      );
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  describe('createBulkNotificationRecords', () => {
    it('should create bulk notifications', async () => {
      mockPost.mockResolvedValue({ data: [{ id: 'n1' }] });
      const res = await createBulkNotificationRecords([{ type: 'sms' }]);
      expect(mockPost).toHaveBeenCalledWith('/communication/notifications/bulk', {
        notifications: [{ type: 'sms' }],
      });
      expect(res).toEqual([{ id: 'n1' }]);
    });
  });

  describe('updateNotificationStatuses', () => {
    it('should update statuses', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await updateNotificationStatuses(['n1', 'n2'], { status: 'delivered' });
      expect(mockPost).toHaveBeenCalledWith('/communication/notifications/update-statuses', {
        ids: ['n1', 'n2'], statusData: { status: 'delivered' },
      });
    });
  });

  // ============================================================================
  // RECIPIENTS LIST
  // ============================================================================

  describe('fetchAllRecipients', () => {
    // GATED: there is no singular GET /communication/recipients list route on
    // the backend (only the type-based GET /communications/recipients/:type,
    // which returns a different candidate shape). The old call 404'd and the
    // Recipients tab rendered an empty table anyway. The helper now returns []
    // directly so the tab degrades honestly without a guaranteed-404 request.
    it('returns [] without making a network call (no singular list route)', async () => {
      const res = await fetchAllRecipients('student');
      expect(mockGet).not.toHaveBeenCalled();
      expect(res).toEqual([]);
    });
  });

  // ============================================================================
  // MESSAGE STATS
  // ============================================================================

  describe('fetchMessageStats', () => {
    it('should get message stats', async () => {
      const stats = { sent: 10, received: 20, unread: 5, total: 30 };
      mockGet.mockResolvedValue({ data: stats });
      const res = await fetchMessageStats();
      expect(mockGet).toHaveBeenCalledWith('/communication/messages/stats');
      expect(res).toEqual(stats);
    });
  });

  // ============================================================================
  // TENANT SETTINGS HELPERS
  // ============================================================================

  describe('fetchTenantInstitutionLevel', () => {
    it('should return institution level', async () => {
      mockGet.mockResolvedValue({ data: { institution_level: 'secondary' } });
      const res = await fetchTenantInstitutionLevel();
      expect(res).toBe('secondary');
    });
  });

  describe('fetchSandboxSettings', () => {
    it('returns a safe default without a network call (gated: no backend sandbox model)', async () => {
      // Sandbox mode has no backend model/column — it was a dev-only probe.
      // The helper returns sandbox-off defaults instead of hitting a 404 route.
      const res = await fetchSandboxSettings();
      expect(mockGet).not.toHaveBeenCalled();
      expect(res).toEqual({
        communication_sandbox_mode: false,
        sandbox_approved_by: null,
        sandbox_approved_at: null,
      });
    });
  });

  describe('updateSandboxMode', () => {
    it('is a gated no-op without a network call (no backend sandbox column)', async () => {
      await expect(updateSandboxMode(true)).resolves.toBeUndefined();
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // PARENT COMMUNICATION CENTER
  // ============================================================================

  describe('fetchStudentCommunicationMessages', () => {
    it('should get student messages', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'm1' }] });
      const res = await fetchStudentCommunicationMessages('st1');
      expect(mockGet).toHaveBeenCalledWith('/communication/messages/student/st1');
      expect(res).toEqual([{ id: 'm1' }]);
    });
  });

  describe('sendParentToSchoolMessage', () => {
    it('should send parent message', async () => {
      mockPost.mockResolvedValue({ data: undefined });
      await sendParentToSchoolMessage('st1', 'Hello teacher');
      expect(mockPost).toHaveBeenCalledWith('/communication/messages/parent-to-school', {
        studentId: 'st1', body: 'Hello teacher',
      });
    });
  });
});
