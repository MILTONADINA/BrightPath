/**
 * Tests for lib/api/sms.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchSMSMessages,
  sendSMS,
  sendBulkSMS,
  fetchSMSTemplates,
  createSMSTemplate,
  updateSMSTemplate,
  deleteSMSTemplate,
  getSMSStats,
  sendEdgeFunctionSMS,
} from '@/lib/api/sms';

describe('api/sms', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
    mockDelete.mockResolvedValue({});
  });

  // ---- Messages ----

  it('fetchSMSMessages calls GET /sms/messages with filters', async () => {
    const messages = [{ id: 'm1', status: 'sent', message: 'Hello' }];
    mockGet.mockResolvedValue({ data: messages });
    const result = await fetchSMSMessages({ status: 'sent', limit: 10 });
    expect(mockGet).toHaveBeenCalledWith('/sms/messages', {
      params: { status: 'sent', limit: 10 },
    });
    expect(result[0].id).toBe('m1');
  });

  it('fetchSMSMessages works without filters', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchSMSMessages();
    expect(mockGet).toHaveBeenCalledWith('/sms/messages', { params: undefined });
  });

  it('sendSMS calls POST /sms/send with input', async () => {
    const msg = { id: 'm1', phone_number: '+254700000000', message: 'Test', status: 'sent' };
    mockPost.mockResolvedValue({ data: msg });
    const result = await sendSMS({
      recipient_type: 'guardian',
      phone_number: '+254700000000',
      message: 'Test',
    });
    expect(mockPost).toHaveBeenCalledWith('/sms/send', expect.objectContaining({ phone_number: '+254700000000' }));
    expect(result.id).toBe('m1');
  });

  it('sendBulkSMS calls POST /sms/send-bulk with messages array', async () => {
    const msgs = [{ id: 'm1' }, { id: 'm2' }];
    mockPost.mockResolvedValue({ data: msgs });
    const result = await sendBulkSMS([
      { recipient_type: 'student', phone_number: '+254700000001', message: 'Msg 1' },
      { recipient_type: 'student', phone_number: '+254700000002', message: 'Msg 2' },
    ]);
    expect(mockPost).toHaveBeenCalledWith('/sms/send-bulk', { messages: expect.arrayContaining([expect.objectContaining({ phone_number: '+254700000001' })]) });
    expect(result).toHaveLength(2);
  });

  // ---- Templates ----

  it('fetchSMSTemplates calls GET /sms/templates with optional category', async () => {
    const templates = [{ id: 'tpl1', name: 'Fee Reminder', category: 'finance' }];
    mockGet.mockResolvedValue({ data: templates });
    const result = await fetchSMSTemplates('finance');
    expect(mockGet).toHaveBeenCalledWith('/sms/templates', { params: { category: 'finance' } });
    expect(result[0].category).toBe('finance');
  });

  it('createSMSTemplate calls POST /sms/templates', async () => {
    const template = { id: 'tpl1', name: 'Welcome', category: 'general', content: 'Hi!' };
    mockPost.mockResolvedValue({ data: template });
    const result = await createSMSTemplate({ name: 'Welcome', category: 'general', content: 'Hi!' });
    expect(mockPost).toHaveBeenCalledWith('/sms/templates', expect.objectContaining({ name: 'Welcome' }));
    expect(result.id).toBe('tpl1');
  });

  it('updateSMSTemplate calls PATCH /sms/templates/:id', async () => {
    const template = { id: 'tpl1', name: 'Updated', content: 'New content' };
    mockPatch.mockResolvedValue({ data: template });
    const result = await updateSMSTemplate('tpl1', { name: 'Updated', content: 'New content' });
    expect(mockPatch).toHaveBeenCalledWith('/sms/templates/tpl1', expect.objectContaining({ name: 'Updated' }));
    expect(result.id).toBe('tpl1');
  });

  it('deleteSMSTemplate calls DELETE /sms/templates/:id', async () => {
    await deleteSMSTemplate('tpl1');
    expect(mockDelete).toHaveBeenCalledWith('/sms/templates/tpl1');
  });

  // ---- Stats ----

  it('getSMSStats calls GET /sms/stats and returns counts', async () => {
    mockGet.mockResolvedValue({ data: { total: 500, sent: 450, delivered: 430, failed: 20, pending: 30 } });
    const result = await getSMSStats();
    expect(mockGet).toHaveBeenCalledWith('/sms/stats');
    expect(result.total).toBe(500);
    expect(result.delivered).toBe(430);
  });

  // ---- Edge Function SMS ----

  it('sendEdgeFunctionSMS maps onto POST /sms/send, dropping tenant_id', async () => {
    mockPost.mockResolvedValue({ data: [{ success: true }] });
    const result = await sendEdgeFunctionSMS({
      tenant_id: 't1',
      to: '+254700000000',
      message: 'Test edge',
    });
    expect(mockPost).toHaveBeenCalledWith('/sms/send', {
      recipients: [{ phone: '+254700000000' }],
      message: 'Test edge',
    });
    // tenant_id / notification_id are not forwarded (forbidNonWhitelisted),
    // and the per-recipient array is normalized to a real dispatch tally.
    expect(result.success).toBe(true);
    expect(result).toEqual({ success: true, sent: 1, failed: 0 });
  });

  it('sendEdgeFunctionSMS supports multiple recipients', async () => {
    mockPost.mockResolvedValue({ data: [{ success: true }] });
    await sendEdgeFunctionSMS({
      tenant_id: 't1',
      to: ['+254700000001', '+254700000002'],
      message: 'Bulk edge',
    });
    expect(mockPost).toHaveBeenCalledWith('/sms/send', {
      recipients: [{ phone: '+254700000001' }, { phone: '+254700000002' }],
      message: 'Bulk edge',
    });
  });

  it('rejects a 2xx envelope when every recipient failed', async () => {
    mockPost.mockResolvedValue({
      data: [
        { success: false, error: 'SMS_NOT_CONFIGURED' },
        { success: false, error: 'SMS_NOT_CONFIGURED' },
      ],
    });

    await expect(sendEdgeFunctionSMS({
      tenant_id: 't1',
      to: ['+254700000001', '+254700000002'],
      message: 'Urgent notice',
    })).rejects.toThrow('SMS_NOT_CONFIGURED');
  });
});
