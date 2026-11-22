/**
 * FR-008 / FR-011 (ADR-005): the sign-in page password-reset submission calls
 * the BFF ceremony client (`/auth/web-session/recovery/start`) and never the
 * legacy recovery controller. Known and unknown addresses get the same
 * confirmation; only a transport or ceremony-state refusal keeps the form open.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requestPasswordRecovery: vi.fn(),
  legacyReset: vi.fn(),
  toast: vi.fn(),
  setShowPasswordReset: vi.fn(),
  setResetEmail: vi.fn(),
  setIsResettingPassword: vi.fn(),
}));

vi.mock('@/lib/auth/password-recovery-request', () => ({
  requestPasswordRecovery: mocks.requestPasswordRecovery,
}));
vi.mock('@/lib/auth/authService', () => ({
  resetPasswordForEmail: mocks.legacyReset,
}));

import { submitPasswordReset } from '@/pages/auth-password-reset.helper';
import { RESET_CONFIRMATION_COPY } from '@/lib/auth/pre-auth-copy';
import { BFF_COPY } from '@/lib/web-session/bff-session-types';

const controls = () => ({
  toast: mocks.toast,
  setShowPasswordReset: mocks.setShowPasswordReset,
  setResetEmail: mocks.setResetEmail,
  setIsResettingPassword: mocks.setIsResettingPassword,
});

const flushed = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('sign-in page password-reset submission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requestPasswordRecovery.mockResolvedValue({ ok: true });
  });
  afterEach(() => vi.clearAllMocks());

  it('requests recovery through the BFF ceremony and confirms identically', async () => {
    await submitPasswordReset('  someone@example.test ', controls());
    await flushed();

    expect(mocks.requestPasswordRecovery).toHaveBeenCalledTimes(1);
    expect(mocks.requestPasswordRecovery).toHaveBeenCalledWith('someone@example.test');
    expect(mocks.legacyReset).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(RESET_CONFIRMATION_COPY);
    expect(mocks.setShowPasswordReset).toHaveBeenCalledWith(false);
    expect(mocks.setResetEmail).toHaveBeenCalledWith('');
    expect(mocks.setIsResettingPassword).toHaveBeenLastCalledWith(false);
  });

  it('keeps the form and the address when the ceremony is throttled or unavailable', async () => {
    mocks.requestPasswordRecovery.mockResolvedValue({
      ok: false,
      message: BFF_COPY.throttled,
    });
    await submitPasswordReset('someone@example.test', controls());
    await flushed();

    expect(mocks.toast).toHaveBeenCalledWith({
      title: 'Reset link not sent',
      description: BFF_COPY.throttled,
      variant: 'destructive',
    });
    expect(mocks.setShowPasswordReset).not.toHaveBeenCalled();
    expect(mocks.setResetEmail).not.toHaveBeenCalled();
    expect(mocks.legacyReset).not.toHaveBeenCalled();
  });

  it('makes no request for a malformed address', async () => {
    await submitPasswordReset('not-an-email', controls());
    await flushed();

    expect(mocks.requestPasswordRecovery).not.toHaveBeenCalled();
    expect(mocks.legacyReset).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Check the address', variant: 'destructive' }),
    );
  });
});
