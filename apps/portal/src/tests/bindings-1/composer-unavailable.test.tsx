/** Feature 09 FR-028: the composer says sending is not available before a send, and sends nothing. */
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { Toaster, toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const effects = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  sms: vi.fn(),
  whatsapp: vi.fn(),
  checkRateLimit: vi.fn(),
  recordUsage: vi.fn(),
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: effects }));
vi.mock('@/lib/backend-api', () => ({ backendApi: effects }));
vi.mock('@/lib/rate-limiting/rateLimitService', () => ({
  checkRateLimit: effects.checkRateLimit,
  recordUsage: effects.recordUsage,
}));
vi.mock('@/hooks/useSMS', () => ({ useSMS: () => ({ sendSMSAsync: effects.sms }) }));
vi.mock('@/hooks/useWhatsApp', () => ({ useWhatsApp: () => ({ sendWhatsAppAsync: effects.whatsapp }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/hooks/useFeatureAccess', () => ({ useFeatureAccess: () => ({ checkAccess: () => ({ allowed: true }) }) }));

import { MessageComposer } from '@/components/communication/MessageComposer';
import { useMessageSend } from '@/components/communication/useMessageSend';

const NOTICE = /sending messages from this screen is not available/i;
const expectNoEffect = () => {
  for (const effect of Object.values(effects)) expect(effect).not.toHaveBeenCalled();
};

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  act(() => {
    toast.dismiss();
  });
  cleanup();
});

describe('AC3 message composer not-available state', () => {
  it('AC3 says so before anything is typed or pressed', async () => {
    render(<><Toaster /><MessageComposer /></>);
    expect(await screen.findByText(NOTICE)).toHaveTextContent(/waits for an approved server dispatch/i);
    expect(screen.queryByText(/published operation/i)).not.toBeInTheDocument();
    expectNoEffect();
  });

  // Scope: the notice this hook raises. The composer's unnamed selects belong to MessageComposer.tsx.
  it('AC3 the notice passes the accessibility check', async () => {
    render(<><Toaster /><MessageComposer /></>);
    await screen.findByText(NOTICE);
    expect((await axe(screen.getByRole('region', { name: /notifications/i }))).violations).toEqual([]);
  });

  it('AC3 a keyboard send attempt reads, reserves and sends nothing and keeps the draft', async () => {
    const user = userEvent.setup();
    render(<><Toaster /><MessageComposer /></>);
    await user.type(screen.getByLabelText('Subject'), 'Notice');
    await user.type(screen.getByLabelText('Message'), 'Hello');
    screen.getByRole('button', { name: /send message/i }).focus();
    await user.keyboard('{Enter}');
    expect((await screen.findAllByText(NOTICE)).length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Subject')).toHaveValue('Notice');
    expectNoEffect();
  });

  it.each(['all', 'class', 'individual'] as const)('AC3 %s recipients on either channel send nothing', async (recipientType) => {
    const { result } = renderHook(() => useMessageSend());
    for (const channel of ['sms', 'whatsapp'] as const) {
      await expect(
        result.current.sendMessage({ subject: 'S', body: 'B', channel, recipientType, recipients: ['r1'] })
      ).resolves.toBe(false);
    }
    expectNoEffect();
  });

  it('AC3 the notice leaves with the composer', () => {
    const info = vi.spyOn(toast, 'info');
    const dismiss = vi.spyOn(toast, 'dismiss');
    const { unmount } = renderHook(() => useMessageSend());
    expect(info).toHaveBeenCalledWith(
      expect.stringMatching(NOTICE),
      expect.objectContaining({ id: 'message-send-unavailable', duration: Infinity })
    );
    unmount();
    expect(dismiss).toHaveBeenCalledWith('message-send-unavailable');
    info.mockRestore();
    dismiss.mockRestore();
  });
});
