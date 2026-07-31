import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  resendInvitation,
  cancelInvitation,
} from '@/lib/api/invitations';

describe('api/invitations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: { success: true } });
  });

  describe('resendInvitation', () => {
    it('calls POST /invitations/:id/resend', async () => {
      await resendInvitation('inv1');
      expect(mockPost).toHaveBeenCalledWith('/invitations/inv1/resend');
    });

    it('returns success response', async () => {
      mockPost.mockResolvedValue({ data: { success: true } });
      const result = await resendInvitation('inv1');
      expect(result.success).toBe(true);
    });
  });

  describe('cancelInvitation', () => {
    it('calls POST /invitations/:id/cancel', async () => {
      await cancelInvitation('inv1');
      expect(mockPost).toHaveBeenCalledWith('/invitations/inv1/cancel');
    });
  });

});
