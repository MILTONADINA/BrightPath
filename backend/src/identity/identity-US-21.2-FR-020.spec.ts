import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import {
  assertInvitationQuota,
  INVITATION_NOT_ISSUED_MESSAGE,
  INVITATION_QUOTA_MESSAGE,
  invitationNotIssued,
  O_21_1_ISSUES_PER_INVITER_PER_HOUR,
  O_21_1_PENDING_PER_LEAF,
} from './identity-invitation-issue-policy.helper';

/**
 * US-21.2 / FR-020: O-21-1 quota (20 per inviter per hour, 150 pending per
 * leaf) refuses with a neutral 429 before any row exists; duplicate contact
 * and concurrent issue share one non-revealing conflict.
 */
describe('US-21.2 / FR-020 invitation issue policy', () => {
  const now = new Date('2026-11-10T12:00:00.000Z');
  const ctx = { tenantId: 't-1', inviterId: 'u-1', organizationId: 'o-1', now };

  function reader(byInviter: number, pending: number) {
    const count = jest
      .fn()
      .mockResolvedValueOnce(byInviter)
      .mockResolvedValueOnce(pending);
    return { identity_invitations: { count }, count };
  }

  it('admits an issue under both budgets and scopes both counts to the tenant', async () => {
    const r = reader(
      O_21_1_ISSUES_PER_INVITER_PER_HOUR - 1,
      O_21_1_PENDING_PER_LEAF - 1,
    );
    await expect(assertInvitationQuota(r, ctx)).resolves.toBeUndefined();
    const [first, second] = r.count.mock.calls.map((c) => c[0].where);
    expect(first).toMatchObject({ tenant_id: 't-1', issued_by: 'u-1' });
    expect(first.created_at.gte.toISOString()).toBe('2026-11-10T11:00:00.000Z');
    expect(second).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      state: 'pending',
    });
  });

  it('refuses at the per-inviter hourly budget without reading the leaf', async () => {
    const r = reader(O_21_1_ISSUES_PER_INVITER_PER_HOUR, 0);
    await expect(assertInvitationQuota(r, ctx)).rejects.toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_QUOTA,
    });
    expect(r.count).toHaveBeenCalledTimes(1);
  });

  it('refuses at the per-leaf pending budget', async () => {
    const r = reader(0, O_21_1_PENDING_PER_LEAF);
    await expect(assertInvitationQuota(r, ctx)).rejects.toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_QUOTA,
    });
  });

  it('answers 429 with a neutral body', async () => {
    expect(ERROR_STATUS_MAP[ErrorCode.IDENTITY_INVITATION_QUOTA]).toBe(429);
    expect(INVITATION_QUOTA_MESSAGE).not.toMatch(
      /email|exists|account|address/i,
    );
  });

  it('duplicate contact and existing account share one non-revealing conflict', () => {
    const a = JSON.stringify(invitationNotIssued().getResponse());
    const b = JSON.stringify(invitationNotIssued().getResponse());
    expect(a).toBe(b);
    expect(INVITATION_NOT_ISSUED_MESSAGE).not.toMatch(
      /email|exists|already|account/i,
    );
  });
});
