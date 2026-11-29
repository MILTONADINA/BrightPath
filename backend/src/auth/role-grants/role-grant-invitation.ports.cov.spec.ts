import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { roleGrantInvitationPorts } from './role-grant-invitation.ports';
import {
  assertGranteeInTenant,
  assertLeafSchool,
  grantorAuthorized,
} from './role-grant-rules.helper';
import { writeRoleGrant } from './role-grant-issue.helper';
import { roleFromCeilingRef } from './first-school-role.catalogue';

jest.mock('./role-grant-rules.helper', () => ({
  assertGranteeInTenant: jest.fn(),
  assertLeafSchool: jest.fn(),
  grantorAuthorized: jest.fn(),
  roleGrantDigest: jest.fn().mockReturnValue('digest'),
}));
jest.mock('./role-grant-issue.helper', () => ({ writeRoleGrant: jest.fn() }));
jest.mock('./first-school-role.catalogue', () => ({
  roleFromCeilingRef: jest.fn(),
}));

const NOW = new Date('2026-06-01T00:00:00Z');
const ports = roleGrantInvitationPorts({} as never, () => NOW);
const args = {
  tenantId: 't1',
  organizationId: 'org-1',
  inviterId: 'inv',
  subjectId: 'sub',
  invitationId: 'i1',
  capabilityCeilingRef: 'ceiling:teacher',
};

beforeEach(() => {
  jest.clearAllMocks();
  (roleFromCeilingRef as jest.Mock).mockReturnValue('teacher');
  (grantorAuthorized as jest.Mock).mockResolvedValue({ id: 'g0' });
});

describe('roleGrantInvitationPorts', () => {
  it('answers false for a ceiling ref naming no known role without checking the inviter', async () => {
    (roleFromCeilingRef as jest.Mock).mockReturnValue(null);
    expect(
      await ports.withinInviterCeiling({
        tenantId: 't1',
        inviterId: 'inv',
        organizationId: 'org-1',
        capabilityCeilingRef: 'x',
      } as never),
    ).toBe(false);
    expect(grantorAuthorized).not.toHaveBeenCalled();
  });

  it('is within the ceiling only while the inviter is a live grantor of that role at that school', async () => {
    const input = {
      tenantId: 't1',
      inviterId: 'inv',
      organizationId: 'org-1',
      capabilityCeilingRef: 'ceiling:teacher',
    } as never;
    expect(await ports.withinInviterCeiling(input)).toBe(true);
    expect(grantorAuthorized).toHaveBeenCalledWith(
      {},
      {
        actorId: 'inv',
        role: 'teacher',
        tenantId: 't1',
        organizationId: 'org-1',
        sessionTenantId: 't1',
        now: NOW,
      },
    );
    (grantorAuthorized as jest.Mock).mockResolvedValue(null);
    expect(await ports.withinInviterCeiling(input)).toBe(false);
  });

  it('has no inviter duty rule and never delivers by itself', async () => {
    expect(await ports.separationOfDutyClear({} as never)).toBe(true);
    expect(await ports.deliver({} as never)).toBe('failed');
  });

  it('writes exactly the named role grant on acceptance, in the same transaction', async () => {
    (writeRoleGrant as jest.Mock).mockResolvedValue({ id: 'grant-1' });
    const tx = { tx: true } as never;
    expect(await ports.grantOnAcceptance(tx, args as never)).toBe('grant-1');
    expect(assertLeafSchool).toHaveBeenCalledWith(tx, 't1', 'org-1');
    expect(assertGranteeInTenant).toHaveBeenCalledWith(tx, 't1', 'sub');
    expect((writeRoleGrant as jest.Mock).mock.calls[0][0]).toBe(tx);
    expect((writeRoleGrant as jest.Mock).mock.calls[0][1]).toMatchObject({
      tenantId: 't1',
      organizationId: 'org-1',
      principalId: 'sub',
      role: 'teacher',
      grantedBy: 'inv',
      effectiveFrom: NOW,
      effectiveTo: null,
      intentId: 'i1',
      digest: 'digest',
      auditAction: 'access.role_grant.issued_on_invitation',
    });
  });

  it('answers null (rolling the acceptance back) for an unknown ceiling, a lapsed inviter or a rule refusal', async () => {
    (roleFromCeilingRef as jest.Mock).mockReturnValueOnce(null);
    expect(
      await ports.grantOnAcceptance({} as never, args as never),
    ).toBeNull();
    (grantorAuthorized as jest.Mock).mockResolvedValueOnce(null);
    expect(
      await ports.grantOnAcceptance({} as never, args as never),
    ).toBeNull();
    (writeRoleGrant as jest.Mock).mockRejectedValueOnce(
      new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'duplicate'),
    );
    expect(
      await ports.grantOnAcceptance({} as never, args as never),
    ).toBeNull();
  });

  it('propagates an unexpected failure instead of consuming the invitation without a grant', async () => {
    (assertLeafSchool as jest.Mock).mockRejectedValueOnce(new Error('db down'));
    await expect(
      ports.grantOnAcceptance({} as never, args as never),
    ).rejects.toThrow('db down');
    expect(writeRoleGrant).not.toHaveBeenCalled();
  });

  it('defaults the clock to the wall clock', async () => {
    const real = roleGrantInvitationPorts({} as never);
    await real.withinInviterCeiling({
      tenantId: 't1',
      inviterId: 'inv',
      organizationId: 'org-1',
      capabilityCeilingRef: 'ceiling:teacher',
    } as never);
    expect(
      (grantorAuthorized as jest.Mock).mock.calls[0][1].now,
    ).toBeInstanceOf(Date);
  });
});
