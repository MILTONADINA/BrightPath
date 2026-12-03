import {
  InvitationAuditPrisma,
  recordInvitationAcceptanceAudit,
} from './onboarding-invitation-audit.helper';

// onboarding-3 (INV-SEC-005): the best-effort audit warning must not echo the
// raw database error text, which carries tenant_id and user_id values.
describe('recordInvitationAcceptanceAudit warning is redacted (onboarding-3)', () => {
  it('logs the invitation id and an error class, never the tenant or user identifiers', async () => {
    const create = jest
      .fn()
      .mockRejectedValue(
        new Error(
          'insert into audit_logs failed: tenant_id=tenant-1 user_id=user-1',
        ),
      );
    const prisma: InvitationAuditPrisma = { audit_logs: { create } };
    const logger = { warn: jest.fn() };

    await recordInvitationAcceptanceAudit(prisma, logger, {
      auditUserId: 'user-1',
      acceptedRole: 'teacher',
      organizationId: 'school-1',
      invitation: { id: 'inv-1', tenant_id: 'tenant-1', invited_by: 'admin-1' },
    });

    expect(logger.warn).toHaveBeenCalledTimes(1);
    const [message] = logger.warn.mock.calls[0];
    expect(message).toContain('inv-1');
    expect(message).not.toContain('tenant-1');
    expect(message).not.toContain('user-1');
  });
});
