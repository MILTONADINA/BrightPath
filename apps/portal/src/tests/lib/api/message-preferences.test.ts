/**
 * Tests for lib/api/message-preferences.ts delivery status contract.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

import {
  fetchMessageDeliveryStatus,
  type MessageDelivery,
} from '@/lib/api/message-preferences';

describe('api/message-preferences', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
  });

  it('fetchMessageDeliveryStatus accepts the backend read status as a read, not a delivery', async () => {
    // FR-014 (BP-COMMS-READ-ACK-AC-001): the backend maps a read row to status
    // 'read' with delivered_at null. The portal union must carry the same value.
    const read: MessageDelivery = {
      id: 'd1',
      message_id: 'msg1',
      recipient_id: 'r1',
      channel_type: 'in_app',
      status: 'read',
      sent_at: '2026-11-10T13:00:00.000Z',
      delivered_at: null,
      error_message: null,
    };
    mockGet.mockResolvedValue({ data: [read] });

    const result = await fetchMessageDeliveryStatus('msg1');

    expect(mockGet).toHaveBeenCalledWith('/messages/msg1/delivery-status');
    expect(result[0].status).toBe('read');
    expect(result[0].delivered_at).toBeNull();
  });
});
