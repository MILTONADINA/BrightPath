import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: vi.fn() },
}));

import * as legacyInvitations from '@/lib/api/invitations';
import * as invitationRevoke from '@/lib/api/invitation-revoke';

describe('api/invitations (feature 96 FR-009, FR-012)', () => {
  it('exposes no legacy same-row resend', () => {
    expect((legacyInvitations as Record<string, unknown>).resendInvitation).toBeUndefined();
  });

  it('exposes no legacy soft-cancel; revoke is the only terminal action', () => {
    expect((legacyInvitations as Record<string, unknown>).cancelInvitation).toBeUndefined();
    expect(typeof invitationRevoke.revokeInvitation).toBe('function');
    expect(typeof invitationRevoke.reissueInvitation).toBe('function');
  });
});
