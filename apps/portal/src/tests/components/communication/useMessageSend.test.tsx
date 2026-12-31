/**
 * Feature 09 FR-028: a composed message has no approved governed server
 * dispatch, so the hook refuses every send before quota, recipients, provider
 * or any /notifications write.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const postMock = vi.fn().mockResolvedValue({ data: { id: 'n1' } });
const getMock = vi.fn().mockResolvedValue({ data: [{ id: 'p1' }, { id: 'p2' }] });
const smsMock = vi.fn().mockResolvedValue({ success: true });
const whatsappMock = vi.fn();
const phonesMock = vi.fn(async (ids: string[]) => ids.map((id) => ({ id, phone: `+2547000000${id.slice(-1)}` })));
const enrollmentsMock = vi.fn().mockResolvedValue([]);
const bulkRecordsMock = vi.fn().mockResolvedValue([]);

vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: (...a: unknown[]) => postMock(...a), get: (...a: unknown[]) => getMock(...a) },
}));

vi.mock('@/lib/api/communication', () => ({
  fetchClassEnrollmentIds: (...a: unknown[]) => enrollmentsMock(...a),
  fetchProfilePhoneNumbers: (ids: string[]) => phonesMock(ids),
  createBulkNotificationRecords: (...a: unknown[]) => bulkRecordsMock(...a),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), dismiss: vi.fn() } }));

vi.mock('@/lib/rate-limiting/rateLimitService', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
  recordUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/hooks/useSMS', () => ({ useSMS: () => ({ sendSMSAsync: (...a: unknown[]) => smsMock(...a) }) }));
vi.mock('@/hooks/useWhatsApp', () => ({ useWhatsApp: () => ({ sendWhatsAppAsync: (...a: unknown[]) => whatsappMock(...a) }) }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));

vi.mock('@/hooks/useFeatureAccess', () => ({
  useFeatureAccess: () => ({ checkAccess: () => ({ allowed: true }) }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { toast } from 'sonner';
import { MESSAGE_SEND_UNAVAILABLE, useMessageSend } from '@/components/communication/useMessageSend';
import { checkRateLimit, recordUsage } from '@/lib/rate-limiting/rateLimitService';

type Message = Parameters<ReturnType<typeof useMessageSend>['sendMessage']>[0];

async function send(over: Partial<Message>) {
  const { result } = renderHook(() => useMessageSend());
  return result.current.sendMessage({
    subject: 'Hi', body: 'Hello', channel: 'sms', recipientType: 'individual', recipients: ['r1', 'r2'], ...over,
  });
}

function expectNothingTouched() {
  for (const mock of [checkRateLimit, recordUsage, getMock, postMock, enrollmentsMock, phonesMock,
    bulkRecordsMock, smsMock, whatsappMock]) {
    expect(mock).not.toHaveBeenCalled();
  }
  expect(toast.info).toHaveBeenCalledWith(MESSAGE_SEND_UNAVAILABLE, expect.anything());
  expect(toast.success).not.toHaveBeenCalled();
}

beforeEach(() => vi.clearAllMocks());

describe('DEC-MSG email is not offered because POST /notifications refuses it', () => {
  it('DEC-MSG an email send is refused before quota, recipients or any /notifications write', async () => {
    expect(await send({ channel: 'email' as never })).toBe(false);
    expectNothingTouched();
  });

  it('reserves no recipient quota and reaches no SMS provider', async () => {
    expect(await send({ channel: 'sms' })).toBe(false);
    expectNothingTouched();
  });
});

describe('useMessageSend - unavailable WhatsApp', () => {
  it('stops before quota, recipient lookup, or pending notification writes', async () => {
    expect(await send({ channel: 'whatsapp', recipients: ['r1'] })).toBe(false);
    expectNothingTouched();
  });
});

describe('useMessageSend - recipientType "all" and "class"', () => {
  it.each([['all'], ['class']] as const)('resolves no recipients in the browser for "%s"', async (recipientType) => {
    expect(await send({ recipientType, recipients: recipientType === 'class' ? ['c1'] : [] })).toBe(false);
    expectNothingTouched();
  });
});
