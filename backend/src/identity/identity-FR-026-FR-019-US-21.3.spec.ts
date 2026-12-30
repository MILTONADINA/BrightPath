import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  genericInvitationRefusal,
  INVITATION_REFUSAL_MESSAGE,
  INVITATION_REFUSAL_REASONS,
  invitationRefusalAuditLabel,
  recordInvitationRefusal,
  refuseInvitation,
} from './identity-invitation-refusal.helper';

/**
 * FR-026 / FR-019 / US-21.3: every observable invitation refusal has one
 * status, one body and one registered code; the reason exists only in the
 * internal audit label.
 */
describe('FR-026 / FR-019 / US-21.3 generic invitation refusal', () => {
  function writer() {
    const create = jest.fn().mockResolvedValue({});
    return { audit_logs: { create }, create };
  }

  it('gives byte-identical status and body for every reason', async () => {
    const outcomes = await Promise.all(
      INVITATION_REFUSAL_REASONS.map(async (reason) => {
        const w = writer();
        try {
          await refuseInvitation(w, {
            tenantId: 't-1',
            invitationId: 'i-1',
            reason,
          });
        } catch (error) {
          const e = error as DomainException;
          return `${e.getStatus()} ${JSON.stringify(e.getResponse())}`;
        }
        throw new Error('refusal did not throw');
      }),
    );
    expect(new Set(outcomes).size).toBe(1);
    expect(outcomes[0]).toContain(ErrorCode.IDENTITY_INVITATION_REFUSED);
    for (const reason of INVITATION_REFUSAL_REASONS) {
      expect(outcomes[0]).not.toContain(reason);
    }
  });

  it('the public message names no reason, tenant or address', () => {
    const body = JSON.stringify(genericInvitationRefusal().getResponse());
    expect(body).toContain(INVITATION_REFUSAL_MESSAGE);
    expect(body).not.toMatch(/expired|revoked|tenant|email|subject|already/i);
  });

  it('records the reason class only in the internal audit label', async () => {
    const w = writer();
    await recordInvitationRefusal(w, {
      tenantId: 't-1',
      invitationId: 'i-1',
      reason: 'wrong_subject',
    });
    const data = w.create.mock.calls[0][0].data;
    expect(data.resource_type).toBe(
      'identity.invitation.refused:wrong_subject',
    );
    expect(JSON.stringify(data)).not.toMatch(/@|token/);
  });

  it('an unknown token has no tenant, so no tenant-scoped fact is written', async () => {
    const w = writer();
    await expect(
      refuseInvitation(w, {
        tenantId: null,
        invitationId: null,
        reason: 'unknown_token',
      }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(w.create).not.toHaveBeenCalled();
  });

  it('an audit failure does not change the outward refusal', async () => {
    const w = {
      ...auditFactsFake(),
      audit_logs: { create: jest.fn().mockRejectedValue(new Error('db down')) },
    };
    await expect(
      refuseInvitation(w, {
        tenantId: 't-1',
        invitationId: 'i-1',
        reason: 'expired',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_REFUSED });
  });

  it('coerces an unrecognised reason to the unknown-token label', () => {
    expect(invitationRefusalAuditLabel('bogus' as never)).toBe(
      'identity.invitation.refused:unknown_token',
    );
  });
});
