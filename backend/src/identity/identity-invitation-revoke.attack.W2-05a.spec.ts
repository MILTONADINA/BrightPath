import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import { IdentityInvitationsService } from './identity-invitations.service';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import { UNCONFIGURED_INVITATION_PORTS } from './identity-invitation.ports';
import { ForbiddenException } from '@nestjs/common';
import { revokeIdentityInvitation } from './identity-invitation-revoke.helper';

const ctx = {
  tenantId: 'tenant-a',
  actorUserId: 'school-a-administrator',
  scope: { tenantWide: false, organizationIds: ['school-a'] },
  now: new Date('2026-12-06T12:00:00Z'),
};
const body = { intent_id: 'revoke-intent', expected_version: 1 };

function fixture(
  ceiling = 'ceiling:teacher',
  organization = 'school-a',
  actorRole = 'school_administrator',
) {
  const row = {
    id: 'invitation-a',
    tenant_id: ctx.tenantId,
    organization_id: organization,
    capability_ceiling_ref: ceiling,
    state: 'pending',
    version: 1,
    expires_at: new Date('2026-12-08T12:00:00Z'),
    revoke_intent_id: null as string | null,
  };
  let spent = false;
  const findFirst = jest.fn(
    ({
      where,
      select,
    }: {
      where: Prisma.identity_invitationsWhereInput;
      select: Prisma.identity_invitationsSelect;
    }) => {
      if (where.NOT) return Promise.resolve(spent ? { id: 'other' } : null);
      const scope = where.organization_id;
      const ids =
        typeof scope === 'object' && scope !== null ? scope.in : undefined;
      if (
        (where.id !== undefined && where.id !== row.id) ||
        (where.tenant_id !== undefined && where.tenant_id !== row.tenant_id) ||
        (Array.isArray(ids) && !ids.includes(row.organization_id))
      ) {
        return Promise.resolve(null);
      }
      return Promise.resolve(
        Object.fromEntries(
          Object.entries(row).filter(
            ([key]) => select[key as keyof typeof select],
          ),
        ),
      );
    },
  );
  const updateMany = jest.fn(({ data }: { data: Record<string, unknown> }) => {
    Object.assign(row, data);
    return Promise.resolve({ count: 1 });
  });
  const audit = jest.fn().mockResolvedValue({});
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    identity_invitations: { findFirst, updateMany },
    ...auditFactsTableFake(),
    audit_logs: { create: audit },
  };
  const denialAudit = jest.fn().mockResolvedValue({});
  const prisma = {
    // The ceiling is read through the transaction: it sees the same grants.
    $transaction: (fn: (client: typeof tx) => Promise<unknown>) =>
      fn({ ...prisma, ...tx }),
    ...auditFactsTableFake(),
    audit_logs: { create: denialAudit },
    access_grants: {
      findMany: jest.fn(
        ({ where }: { where: Prisma.access_grantsWhereInput }) => {
          const platform = actorRole === 'platform_operator';
          const role = where.role;
          const roles =
            typeof role === 'object' && role !== null ? role.in : [role];
          const matches =
            where.principal_id === ctx.actorUserId &&
            where.scope_kind === (platform ? 'PLATFORM' : 'SCHOOL') &&
            where.tenant_id === (platform ? null : ctx.tenantId) &&
            where.organization_id === (platform ? null : 'school-a') &&
            Array.isArray(roles) &&
            roles.includes(actorRole);
          return Promise.resolve(
            matches
              ? [
                  {
                    id: 'actor-grant',
                    tenant_id: platform ? null : ctx.tenantId,
                    organization_id: platform ? null : 'school-a',
                    principal_id: ctx.actorUserId,
                    role: actorRole,
                    granted_by: 'grantor',
                    effective_from: new Date('2026-12-01T00:00:00Z'),
                    effective_to: null,
                  },
                ]
              : [],
          );
        },
      ),
    },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    platform_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: {
      // The caller is a school account (INV-AUTHZ-355: it has a tenant).
      findUnique: jest.fn().mockResolvedValue({ tenant_id: ctx.tenantId }),
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: ctx.actorUserId, status: 'active', archived_at: null },
        ]),
    },
  } as PrismaService;
  const ceilingCheck = jest.fn(
    roleGrantInvitationPorts(prisma, () => ctx.now).withinInviterCeiling,
  );
  const ports: InvitationPolicyPorts = {
    withinInviterCeiling: ceilingCheck,
    separationOfDutyClear: () => Promise.resolve(true),
    deliver: () => Promise.resolve('failed'),
    grantOnAcceptance: () => Promise.resolve(null),
  };
  return {
    row,
    findFirst,
    updateMany,
    audit,
    denialAudit,
    ceilingCheck,
    prisma,
    spendIntent: () => {
      spent = true;
    },
    svc: new IdentityInvitationsService(prisma, ports),
  };
}

describe('W2-05a invitation revocation ceiling and opacity', () => {
  it.each([
    'ceiling:school_administrator',
    'ceiling:platform_operator',
    'ceiling:unknown',
  ])('W2-05a: school administrator cannot revoke %s', async (ceiling) => {
    const f = fixture(ceiling);
    await expect(f.svc.revoke(ctx, f.row.id, body)).rejects.toMatchObject({
      status: 403,
      response: new ForbiddenException(
        'This action is not permitted.',
      ).getResponse(),
    });
    expect(f.row).toMatchObject({
      state: 'pending',
      version: 1,
      revoke_intent_id: null,
    });
    expect(f.updateMany).not.toHaveBeenCalled();
    expect(f.audit).not.toHaveBeenCalled();
    expect(f.denialAudit).toHaveBeenCalledTimes(1);
    expect(f.denialAudit).toHaveBeenCalledWith({
      data: {
        tenant_id: ctx.tenantId,
        user_id: ctx.actorUserId,
        school_id: null,
        resource_id: null,
        action: 'identity.invitation.revoke.denied',
        resource_type: 'identity_invitation',
        status: 'denied',
        changes: {
          catalogue_operation_id: 'identity.invitation.revoke',
          reason_class: 'request_refused',
          http_status: 403,
        },
      },
    });
  });

  it('W2-05a: staff invitation within the current actor ceiling still revokes', async () => {
    const f = fixture();
    await expect(f.svc.revoke(ctx, f.row.id, body)).resolves.toMatchObject({
      state: 'revoked',
      version: 2,
    });
    expect(f.ceilingCheck).toHaveBeenCalledWith(
      {
        tenantId: ctx.tenantId,
        inviterId: ctx.actorUserId,
        organizationId: 'school-a',
        capabilityCeilingRef: 'ceiling:teacher',
      },
      expect.objectContaining({ $executeRaw: expect.any(Function) }),
    );
    expect(f.audit).toHaveBeenCalledTimes(1);
    expect(f.denialAudit).not.toHaveBeenCalled();
  });

  it('W2-05a: a school account holding a platform grant cannot revoke an administrator-ceiling invitation (INV-AUTHZ-355)', async () => {
    const f = fixture(
      'ceiling:school_administrator',
      'school-a',
      'platform_operator',
    );
    await expect(f.svc.revoke(ctx, f.row.id, body)).rejects.toMatchObject({
      status: 403,
    });
    expect(f.row).toMatchObject({ state: 'pending', version: 1 });
    expect(f.updateMany).not.toHaveBeenCalled();
    expect(f.audit).not.toHaveBeenCalled();
  });

  it('W2-05a: absent or unconfigured policy fails closed with the uniform module refusal', async () => {
    const f = fixture();
    const refusal = {
      status: 403,
      response: new ForbiddenException(
        'This action is not permitted.',
      ).getResponse(),
    };
    await expect(
      revokeIdentityInvitation(f.prisma, ctx, f.row.id, body),
    ).rejects.toMatchObject(refusal);
    const unconfigured = new IdentityInvitationsService(
      f.prisma,
      UNCONFIGURED_INVITATION_PORTS,
    );
    await expect(
      unconfigured.revoke(ctx, f.row.id, body),
    ).rejects.toMatchObject(refusal);
    expect(f.updateMany).not.toHaveBeenCalled();
    expect(f.audit).not.toHaveBeenCalled();
  });

  it('W2-05a: a revoked actor ceiling is checked before replaying an old outcome', async () => {
    const f = fixture();
    f.row.state = 'revoked';
    f.row.revoke_intent_id = body.intent_id;
    f.ceilingCheck.mockResolvedValue(false);
    await expect(f.svc.revoke(ctx, f.row.id, body)).rejects.toMatchObject({
      status: 403,
    });
    expect(f.updateMany).not.toHaveBeenCalled();
    expect(f.audit).not.toHaveBeenCalled();
  });

  it('W2-05a: ceiling refusal precedes intent reuse without exposing the ceiling', async () => {
    const f = fixture('ceiling:school_administrator');
    f.spendIntent();
    await expect(f.svc.revoke(ctx, f.row.id, body)).rejects.toMatchObject({
      status: 403,
      response: new ForbiddenException(
        'This action is not permitted.',
      ).getResponse(),
    });
    expect(f.findFirst).toHaveBeenCalledTimes(1);
    expect(f.updateMany).not.toHaveBeenCalled();
    expect(f.audit).not.toHaveBeenCalled();
  });

  it.each(['foreign-tenant', 'missing-id'])(
    'W2-05a: %s answers uniform not-found before spent-intent reuse',
    async (scenario) => {
      const f = fixture();
      if (scenario === 'foreign-tenant') f.row.tenant_id = 'tenant-b';
      const target =
        scenario === 'missing-id' ? 'missing-invitation' : f.row.id;
      f.spendIntent();
      await expect(f.svc.revoke(ctx, target, body)).rejects.toMatchObject({
        code: ErrorCode.RESOURCE_NOT_FOUND,
        message: 'Invitation not found.',
      });
      expect(f.findFirst).toHaveBeenCalledTimes(1);
      expect(f.ceilingCheck).not.toHaveBeenCalled();
      expect(f.updateMany).not.toHaveBeenCalled();
      expect(f.audit).not.toHaveBeenCalled();
    },
  );

  it.each(['school-b', 'missing-school'])(
    'W2-05a: out-of-scope %s answers 404 before spent-intent 409',
    async (school) => {
      const f = fixture('ceiling:teacher', school);
      f.spendIntent();
      await expect(f.svc.revoke(ctx, f.row.id, body)).rejects.toMatchObject({
        code: ErrorCode.RESOURCE_NOT_FOUND,
      });
      expect(f.findFirst).toHaveBeenCalledTimes(1);
      expect(f.ceilingCheck).not.toHaveBeenCalled();
      expect(f.updateMany).not.toHaveBeenCalled();
      expect(f.audit).not.toHaveBeenCalled();
    },
  );
});
