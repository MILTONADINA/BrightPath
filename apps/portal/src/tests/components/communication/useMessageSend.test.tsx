import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const postMock = vi.fn().mockResolvedValue({ data: { id: 'n1' } });
const getMock = vi.fn().mockResolvedValue({ data: [] });
const smsMock = vi.fn().mockResolvedValue({ success: true });
const phonesMock = vi.fn(async (ids: string[]) => ids.map((id) => ({ id, phone: `+2547000000${id.slice(-1)}` })));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: (...a: unknown[]) => postMock(...a), get: (...a: unknown[]) => getMock(...a) },
}));

vi.mock('@/lib/api/communication', () => ({
  fetchClassEnrollmentIds: vi.fn().mockResolvedValue([]),
  fetchProfilePhoneNumbers: (ids: string[]) => phonesMock(ids),
  createBulkNotificationRecords: vi.fn().mockResolvedValue([]),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/rate-limiting/rateLimitService', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
  recordUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/hooks/useSMS', () => ({ useSMS: () => ({ sendSMSAsync: (...a: unknown[]) => smsMock(...a) }) }));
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
import { checkRateLimit, recordUsage } from '@/lib/rate-limiting/rateLimitService';

describe('DEC-MSG email is not offered because POST /notifications refuses it', () => {
  beforeEach(() => {
    postMock.mockClear();
    getMock.mockClear();
    smsMock.mockClear();
  });

  it('DEC-MSG an email send is refused before quota, recipients or any /notifications write', async () => {
    vi.mocked(checkRateLimit).mockClear();
    vi.mocked(recordUsage).mockClear();
    const { result } = renderHook(() => useMessageSend());

    const ok = await result.current.sendMessage({
      subject: 'Hi',
      body: 'Hello world',
      channel: 'email' as never,
      recipientType: 'individual',
      recipients: ['r1', 'r2'],
    });

    expect(ok).toBe(false);
    expect(postMock).not.toHaveBeenCalled();
    expect(checkRateLimit).not.toHaveBeenCalled();
    expect(recordUsage).not.toHaveBeenCalled();
    expect(smsMock).not.toHaveBeenCalled();
  });

  it('reserves the exact recipient quota before the first provider effect', async () => {
    const { result } = renderHook(() => useMessageSend());

    const ok = await result.current.sendMessage({
      subject: 'Quota order',
      body: 'Hello',
      channel: 'sms',
      recipientType: 'individual',
      recipients: ['r1', 'r2'],
    });

    expect(ok).toBe(true);
    expect(recordUsage).toHaveBeenCalledWith(
      'message_send',
      2,
      expect.stringMatching(/^message-send:/),
    );
    expect(
      vi.mocked(recordUsage).mock.invocationCallOrder[vi.mocked(recordUsage).mock.invocationCallOrder.length - 1]!,
    ).toBeLessThan(smsMock.mock.invocationCallOrder[0]);
    expect(postMock).not.toHaveBeenCalled();
  });

  it('does not send when the durable quota reservation fails', async () => {
    vi.mocked(recordUsage).mockRejectedValueOnce(new Error('quota unavailable'));
    const { result } = renderHook(() => useMessageSend());

    await expect(result.current.sendMessage({
      subject: 'No send',
      body: 'Hello',
      channel: 'sms',
      recipientType: 'individual',
      recipients: ['r1'],
    })).rejects.toThrow('quota unavailable');
    expect(smsMock).not.toHaveBeenCalled();
  });
});

describe('useMessageSend - unavailable WhatsApp', () => {
  it('stops before quota, recipient lookup, or pending notification writes', async () => {
    vi.clearAllMocks();
    const { result } = renderHook(() => useMessageSend());

    const ok = await result.current.sendMessage({
      subject: 'WhatsApp notice',
      body: 'Hello',
      channel: 'whatsapp',
      recipientType: 'individual',
      recipients: ['r1'],
    });

    expect(ok).toBe(false);
    expect(checkRateLimit).not.toHaveBeenCalled();
    expect(getMock).not.toHaveBeenCalled();
    expect(postMock).not.toHaveBeenCalled();
  });
});

describe('useMessageSend - recipientType "all"', () => {
  beforeEach(() => {
    postMock.mockClear();
    getMock.mockClear();
    smsMock.mockClear();
    phonesMock.mockClear();
  });

  it('resolves recipients via the tenant-scoped /users/profiles-with-roles endpoint', async () => {
    getMock.mockResolvedValueOnce({ data: [{ id: 'p1' }, { id: 'p2' }] });
    const { result } = renderHook(() => useMessageSend());

    const ok = await result.current.sendMessage({
      subject: 'Hi',
      body: 'Hello all',
      channel: 'sms',
      recipientType: 'all',
      recipients: [],
    });

    expect(ok).toBe(true);
    // Regression guard: must NOT hit the non-existent /users/profiles (400 via ParseUUIDPipe).
    expect(getMock).toHaveBeenCalledWith('/users/profiles-with-roles');
    expect(phonesMock).toHaveBeenCalledWith(['p1', 'p2']);
    expect(smsMock).toHaveBeenCalledTimes(1);
  });

  it('returns false (no false success) when no recipients are resolved', async () => {
    getMock.mockResolvedValueOnce({ data: [] });
    const { result } = renderHook(() => useMessageSend());

    const ok = await result.current.sendMessage({
      subject: 'Hi',
      body: 'Hello all',
      channel: 'sms',
      recipientType: 'all',
      recipients: [],
    });

    expect(ok).toBe(false);
    expect(smsMock).not.toHaveBeenCalled();
  });

  it('returns false when the profiles fetch fails instead of silently delivering to nobody', async () => {
    getMock.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useMessageSend());

    const ok = await result.current.sendMessage({
      subject: 'Hi',
      body: 'Hello all',
      channel: 'sms',
      recipientType: 'all',
      recipients: [],
    });

    expect(ok).toBe(false);
    expect(smsMock).not.toHaveBeenCalled();
  });
});
