import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EmailVerificationStep } from '@/components/auth/EmailVerificationStep';
import { backendApi } from '@/lib/api/backendApi';

const { toast } = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { error: vi.fn() } }));
vi.mock('@/components/auth/VerificationCodeInput', () => ({
  VerificationCodeInput: ({ onVerify }: { onVerify: (code: string) => void }) => (
    <button onClick={() => onVerify('123456')}>Submit code</button>
  ),
  ResendSection: ({ onResend }: { onResend: () => void }) => (
    <button onClick={onResend}>Resend code</button>
  ),
}));

const challengeId = '22222222-2222-4222-8222-222222222222';
const rotatedChallengeId = '33333333-3333-4333-8333-333333333333';
const post = vi.mocked(backendApi.post);

describe('Email verification challenge custody', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('carries the generated challengeId in verify and resend DTO bodies and retains rotation', async () => {
    post.mockResolvedValueOnce({ data: { success: true, challengeId } });
    const onVerified = vi.fn();
    render(<EmailVerificationStep userId="user-1" email="alice@example.com" onVerified={onVerified} />);
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Verification Code Sent' })));
    expect(post).toHaveBeenNthCalledWith(1, '/auth/verification/generate', {
      userId: 'user-1', email: 'alice@example.com',
    });
    post.mockResolvedValueOnce({ data: { success: true, challengeId: rotatedChallengeId } });
    fireEvent.click(screen.getByText('Resend code'));
    await waitFor(() => expect(post).toHaveBeenNthCalledWith(2, '/auth/verification/resend', {
      userId: 'user-1', email: 'alice@example.com', challengeId,
    }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Code Resent' })));
    post.mockResolvedValueOnce({ data: { success: true } });
    fireEvent.click(screen.getByText('Submit code'));
    await waitFor(() => expect(post).toHaveBeenNthCalledWith(3, '/auth/verification/verify', {
      userId: 'user-1', email: 'alice@example.com', code: '123456', challengeId: rotatedChallengeId,
    }));
    await waitFor(() => expect(onVerified).toHaveBeenCalledOnce());
  });

  it('does not verify or resend before generation returns a challenge', async () => {
    post.mockReturnValueOnce(new Promise(() => {}));
    render(<EmailVerificationStep userId="user-1" email="alice@example.com" onVerified={vi.fn()} />);
    fireEvent.click(screen.getByText('Submit code'));
    fireEvent.click(screen.getByText('Resend code'));
    expect(post).toHaveBeenCalledTimes(1);
  });
});
