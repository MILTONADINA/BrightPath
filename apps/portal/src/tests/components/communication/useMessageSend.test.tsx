import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const postMock = vi.fn().mockResolvedValue({ data: { id: 'n1' } });
const getMock = vi.fn().mockResolvedValue({ data: [] });

vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: (...a: unknown[]) => postMock(...a), get: (...a: unknown[]) => getMock(...a) },
}));

vi.mock('@/lib/api/communication', () => ({
  fetchClassEnrollmentIds: vi.fn().mockResolvedValue([]),
  fetchProfilePhoneNumbers: vi.fn().mockResolvedValue([]),
  createBulkNotificationRecords: vi.fn().mockResolvedValue([]),
  updateNotificationStatuses: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/rate-limiting/rateLimitService', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
  recordUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/hooks/useSMS', () => ({ useSMS: () => ({ sendSMSAsync: vi.fn() }) }));
vi.mock('@/hooks/useWhatsApp', () => ({ useWhatsApp: () => ({ sendWhatsAppAsync: vi.fn() }) }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));

vi.mock('@/hooks/useFeatureAccess', () => ({
  useFeatureAccess: () => ({ checkAccess: () => ({ allowed: true }) }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { useMessageSend } from '@/components/communication/useMessageSend';

describe('useMessageSend - email send', () => {
  beforeEach(() => {
    postMock.mockClear();
    getMock.mockClear();
  });

  it('POSTs email notifications WITHOUT a tenant_id key (backend derives tenant from JWT)', async () => {
    const { result } = renderHook(() => useMessageSend());

    const ok = await result.current.sendMessage({
      subject: 'Hi',
      body: 'Hello world',
      channel: 'email',
      recipientType: 'individual',
      recipients: ['r1', 'r2'],
    });

    expect(ok).toBe(true);
    expect(postMock).toHaveBeenCalledTimes(2);

    const [url, payload] = postMock.mock.calls[0];
    expect(url).toBe('/notifications');
    // Regression guard: forbidNonWhitelisted rejects unknown keys → tenant_id MUST NOT be sent.
    expect(payload).not.toHaveProperty('tenant_id');
    expect(payload).toEqual({
      user_id: 'r1',
      message: 'Hello world',
      type: 'email',
      title: 'Hi',
      data: { status: 'pending' },
    });
  });
});
