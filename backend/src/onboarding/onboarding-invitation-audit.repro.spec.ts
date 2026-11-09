import { recordInvitationAcceptanceAudit } from './onboarding-invitation-audit.helper';

/**
 * Convergence repro (onboarding), cycle 1 onboarding-invitation-audit.helper.ts:50
 * (cycle 1 low, INV-SEC-005). The audit-failure warning interpolates String(error).
 * For a Prisma error that is the full invocation text, which carries tenant_id and
 * user_id arguments (see onboarding-invitation-acceptance-failure.helper.ts:10-12,
 * which documents this for the response path). The same text reaches the log sink here.
 */
describe('recordInvitationAcceptanceAudit failure logging (repro, INV-SEC-005)', () => {
  it('keeps tenant and user identifiers out of the audit-failure warning', async () => {
    const invocation =
      "Invalid `prisma.audit_logs.create()` invocation: data: { tenant_id: 'tenant-1', user_id: 'user-1' }";
    const prisma = {
      audit_logs: {
        create: jest.fn().mockRejectedValue(new Error(invocation)),
      },
    };
    const logger = { warn: jest.fn() };

    await recordInvitationAcceptanceAudit(prisma, logger, {
      auditUserId: 'user-1',
      acceptedRole: 'owner',
      organizationId: null,
      invitation: {
        id: 'inv-1',
        tenant_id: 'tenant-1',
        invited_by: 'admin-1',
      },
    });

    const logged = logger.warn.mock.calls.map((call) => String(call[0])).join('\n');
    expect(logged).not.toContain('tenant-1');
    expect(logged).not.toContain('user-1');
  });
});
