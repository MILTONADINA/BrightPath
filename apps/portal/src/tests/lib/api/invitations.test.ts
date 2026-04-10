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
  fetchInvitations,
  createInvitation,
  resendInvitation,
  cancelInvitation,
  getInvitationByToken,
} from '@/lib/api/invitations';

describe('api/invitations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { success: true } });
  });

  describe('fetchInvitations', () => {
    it('calls GET /invitations with tenantId', async () => {
      await fetchInvitations('t1');
      expect(mockGet).toHaveBeenCalledWith('/invitations', {
        params: { tenantId: 't1', status: undefined },
      });
    });

    it('passes status filter when provided', async () => {
      await fetchInvitations('t1', 'pending');
      expect(mockGet).toHaveBeenCalledWith('/invitations', {
        params: { tenantId: 't1', status: 'pending' },
      });
    });

    it('returns invitation array', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'inv1', status: 'pending' }] });
      const result = await fetchInvitations('t1');
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('inv1');
    });
  });

  describe('createInvitation', () => {
    it('calls POST /invitations with invitation data', async () => {
      const invitation = {
        username: 'jdoe',
        display_name: 'John Doe',
        email: 'jdoe@school.com',
        role: 'teacher',
      };
      await createInvitation(invitation);
      expect(mockPost).toHaveBeenCalledWith('/invitations', invitation);
    });

    it('returns invitation result', async () => {
      mockPost.mockResolvedValue({ data: { success: true, invitation: { id: 'inv1' } } });
      const result = await createInvitation({ username: 'jdoe', display_name: 'John Doe', role: 'teacher' });
      expect(result.success).toBe(true);
    });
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

  describe('getInvitationByToken', () => {
    it('calls GET /invitations/token/:token', async () => {
      mockGet.mockResolvedValue({ data: { id: 'inv1', invitation_token: 'tok123' } });
      const result = await getInvitationByToken('tok123');
      expect(mockGet).toHaveBeenCalledWith('/invitations/token/tok123');
      expect(result?.id).toBe('inv1');
    });

    it('returns null on error', async () => {
      mockGet.mockRejectedValue(new Error('Not found'));
      const result = await getInvitationByToken('bad-token');
      expect(result).toBeNull();
    });
  });
});
