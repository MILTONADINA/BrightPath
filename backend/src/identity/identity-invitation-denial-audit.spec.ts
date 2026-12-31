import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { IdentityInvitationsService } from './identity-invitations.service';
import { INVITATION_POLICY_PORTS } from './identity-invitation.ports';
import type { InvitationIssueContext } from './identity-invitation-issue.helper';

const NOW = new Date('2026-11-26T09:00:00.000Z');
const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const FOREIGN_TENANT = '44444444-4444-4444-8444-444444444444';
const SIBLING = '55555555-5555-4555-8555-555555555555';
const INVITATION = '66666666-6666-4666-8666-666666666666';
const INTENT = '77777777-7777-4777-8777-777777777777';
const TOKEN = 'supplied-token-must-not-be-logged';
const body = {
  intent_id: INTENT,
  organization_id: SCHOOL,
  contact_email: 'private-mailbox@example.org',
  capability_ceiling_ref: 'private-ceiling',
};
const ctx: InvitationIssueContext = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
  now: NOW,
};
const revokeBody = { intent_id: INTENT, expected_version: 1 };
const config = {
  ENCRYPTION_KEY: 'invitation-denial-audit-test-only-root',
  BFF_INVITATION_EXPIRY_SECONDS: '259200',
  BFF_SETUP_LINK_SECONDS: '259200',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};
beforeEach(() => {
  jest.replaceProperty(process, 'env', { ...config });
});
afterEach(() => {
  jest.restoreAllMocks();
});

function invitation() {
  return {
    id: INVITATION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    capability_ceiling_ref: body.capability_ceiling_ref,
    state: 'pending',
    expires_at: new Date('2026-11-29T09:00:00.000Z'),
    version: 1,
    revoke_intent_id: null,
    request_digest: 'different-request',
  };
}

async function harness(rows: ReturnType<typeof invitation>[] = []) {
  const events: string[] = [];
  const ports = {
    withinInviterCeiling: jest.fn().mockResolvedValue(true),
    separationOfDutyClear: jest.fn().mockResolvedValue(true),
    deliver: jest.fn().mockResolvedValue('sent'),
    grantOnAcceptance: jest.fn(),
  };
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    identity_invitations: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) => {
        const row = rows.find(
          (r) =>
            r.tenant_id === where.tenant_id &&
            (where.id === undefined || r.id === where.id) &&
            (where.revoke_intent_id === undefined ||
              r.revoke_intent_id === where.revoke_intent_id) &&
            (where.organization_id === undefined ||
              (typeof where.organization_id === 'object' &&
                where.organization_id !== null &&
                'in' in where.organization_id &&
                Array.isArray(where.organization_id.in) &&
                where.organization_id.in.includes(r.organization_id))),
        );
        return Promise.resolve(row ?? null);
      }),
      create: jest.fn().mockResolvedValue(invitation()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    ...auditFactsTableFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    access_grants: { create: jest.fn() },
  };
  const denialAudit = jest.fn(() => {
    events.push('denial-audit');
    return Promise.resolve({});
  });
  const prisma = {
    identity_invitations: {
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
    },
    learner_relationships: { findFirst: jest.fn().mockResolvedValue(null) },
    ...auditFactsTableFake(),
    audit_logs: { create: denialAudit },
    $transaction: jest.fn(
      async (work: (client: typeof tx) => Promise<unknown>) => {
        events.push('begin');
        try {
          const result = await work(tx);
          events.push('commit');
          return result;
        } catch (error) {
          events.push('rollback');
          throw error;
        }
      },
    ),
  };
  const module = await Test.createTestingModule({
    providers: [
      IdentityInvitationsService,
      { provide: PrismaService, useValue: prisma },
      { provide: INVITATION_POLICY_PORTS, useValue: ports },
    ],
  }).compile();
  return {
    svc: module.get(IdentityInvitationsService),
    prisma,
    tx,
    ports,
    denialAudit,
    events,
  };
}

type Harness = Awaited<ReturnType<typeof harness>>;
function expectDenial(
  h: Harness,
  operation: 'issue' | 'revoke',
  status: number,
  attribution: Pick<InvitationIssueContext, 'tenantId' | 'actorUserId'> = ctx,
) {
  expect(h.denialAudit).toHaveBeenCalledTimes(1);
  expect(h.denialAudit).toHaveBeenCalledWith({
    data: {
      tenant_id: attribution.tenantId,
      user_id: attribution.actorUserId,
      school_id: null,
      resource_id: null,
      action: `identity.invitation.${operation}.denied`,
      resource_type: 'identity_invitation',
      status: 'denied',
      changes: {
        catalogue_operation_id: `identity.invitation.${operation}`,
        reason_class: 'request_refused',
        http_status: status,
      },
    },
  });
  const serialized = JSON.stringify(h.denialAudit.mock.calls);
  for (const secret of [
    body.contact_email,
    body.capability_ceiling_ref,
    SCHOOL,
    FOREIGN_TENANT,
    SIBLING,
    INVITATION,
    INTENT,
    TOKEN,
  ]) {
    if (secret !== attribution.tenantId && secret !== attribution.actorUserId) {
      expect(serialized).not.toContain(secret);
    }
  }
}
function expectNoEffects(h: Harness) {
  expect(h.tx.identity_invitations.create).not.toHaveBeenCalled();
  expect(h.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
  expect(h.tx.access_grants.create).not.toHaveBeenCalled();
  expect(h.tx.audit_logs.create).not.toHaveBeenCalled();
  expect(h.ports.deliver).not.toHaveBeenCalled();
  expect(h.ports.grantOnAcceptance).not.toHaveBeenCalled();
}

describe('catalogued invitation service denial auditing (onboarding-14)', () => {
  it.each([SIBLING, 'missing-school'])(
    'audits an out-of-scope issue for %s without effects',
    async (school) => {
      const h = await harness();
      await expect(
        h.svc.issue(ctx, { ...body, organization_id: school }),
      ).rejects.toThrow('This action is not permitted.');
      expectDenial(h, 'issue', 403);
      expectNoEffects(h);
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
      expect(h.ports.withinInviterCeiling).not.toHaveBeenCalled();
    },
  );

  it.each(['withinInviterCeiling', 'separationOfDutyClear'] as const)(
    'audits the real %s refusal before any invitation or mail',
    async (policy) => {
      const h = await harness();
      h.ports[policy].mockResolvedValue(false);
      await expect(h.svc.issue(ctx, body)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expectDenial(h, 'issue', 403);
      expectNoEffects(h);
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it('audits the guardian shape refusal without recording the supplied relationship', async () => {
    const h = await harness();
    await expect(
      h.svc.issue(ctx, { ...body, relationship_id: INVITATION }),
    ).rejects.toMatchObject({ status: 400 });
    expectDenial(h, 'issue', 400);
    expectNoEffects(h);
    expect(h.prisma.learner_relationships.findFirst).not.toHaveBeenCalled();
  });

  it('audits a missing guardian binding without recording the relationship or mailbox', async () => {
    const h = await harness();
    await expect(
      h.svc.issue(ctx, {
        ...body,
        purpose: 'guardian',
        relationship_id: INVITATION,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_NOT_ISSUED });
    expectDenial(h, 'issue', 409);
    expectNoEffects(h);
  });

  it('audits an exhausted quota without creating an invitation or mailing', async () => {
    const h = await harness();
    h.prisma.identity_invitations.count.mockResolvedValue(20);
    await expect(h.svc.issue(ctx, body)).rejects.toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_QUOTA,
    });
    expectDenial(h, 'issue', 429);
    expectNoEffects(h);
  });

  it('audits a reused issue intent without copying its request digest', async () => {
    const h = await harness();
    h.prisma.identity_invitations.findFirst.mockResolvedValue(invitation());
    await expect(h.svc.issue(ctx, body)).rejects.toMatchObject({ status: 409 });
    expectDenial(h, 'issue', 409);
    expectNoEffects(h);
    expect(JSON.stringify(h.denialAudit.mock.calls)).not.toContain(
      'different-request',
    );
  });

  it.each([
    ['foreign tenant', { tenant_id: FOREIGN_TENANT }],
    ['sibling school', { organization_id: SIBLING }],
    ['missing invitation', { id: 'missing' }],
  ])(
    'audits a %s revoke with the same not-found and no effects',
    async (_label, over) => {
      const h = await harness([{ ...invitation(), ...over }]);
      await expect(
        h.svc.revoke(ctx, INVITATION, revokeBody),
      ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
      expectDenial(h, 'revoke', 404);
      expectNoEffects(h);
      expect(h.events).toEqual(['begin', 'rollback', 'denial-audit']);
      expect(h.tx.identity_invitations.findFirst).toHaveBeenCalledWith({
        where: {
          id: INVITATION,
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL] },
        },
        select: {
          id: true,
          organization_id: true,
          capability_ceiling_ref: true,
          state: true,
          expires_at: true,
          version: true,
          revoke_intent_id: true,
          intended_contact_digest: true,
          purpose: true,
          relationship_id: true,
        },
      });
    },
  );

  it('audits a revoke ceiling refusal after rollback without target payload or effects', async () => {
    const h = await harness([invitation()]);
    h.ports.withinInviterCeiling.mockResolvedValue(false);
    await expect(h.svc.revoke(ctx, INVITATION, revokeBody)).rejects.toThrow(
      'This action is not permitted.',
    );
    expectDenial(h, 'revoke', 403);
    expectNoEffects(h);
    expect(h.events).toEqual(['begin', 'rollback', 'denial-audit']);
    // Read through the transaction that would write the revocation.
    expect(h.ports.withinInviterCeiling).toHaveBeenCalledWith(
      {
        tenantId: TENANT,
        inviterId: ACTOR,
        organizationId: SCHOOL,
        capabilityCeilingRef: body.capability_ceiling_ref,
      },
      expect.objectContaining({ $executeRaw: expect.any(Function) }),
    );
  });

  it('audits a stale revoke version outside the rolled-back transaction', async () => {
    const h = await harness([invitation()]);
    await expect(
      h.svc.revoke(ctx, INVITATION, { ...revokeBody, expected_version: 9 }),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_CONFLICT });
    expectDenial(h, 'revoke', 409);
    expectNoEffects(h);
    expect(h.events).toEqual(['begin', 'rollback', 'denial-audit']);
  });

  it('preserves the exact refusal object and redacts its message, details and supplied token', async () => {
    const h = await harness();
    const refusal = new ForbiddenException({
      message: body.contact_email,
      token: TOKEN,
      resource_id: INVITATION,
    });
    h.ports.withinInviterCeiling.mockRejectedValue(refusal);
    const hostileBody = {
      ...body,
      token: TOKEN,
      tenant_id: FOREIGN_TENANT,
      user_id: SIBLING,
      school_id: SIBLING,
      resource_id: INVITATION,
    };
    await expect(h.svc.issue(ctx, hostileBody)).rejects.toBe(refusal);
    expectDenial(h, 'issue', 403);
    expectNoEffects(h);
  });

  it('attributes a cross-tenant refusal to the verified caller, never the target tenant', async () => {
    const h = await harness([invitation()]);
    const otherContext = {
      ...ctx,
      tenantId: FOREIGN_TENANT,
      scope: { tenantWide: false, organizationIds: [SIBLING] },
    };
    await expect(
      h.svc.revoke(otherContext, INVITATION, revokeBody),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expectDenial(h, 'revoke', 404, otherContext);
    expectNoEffects(h);
    expect(h.tx.identity_invitations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: INVITATION,
          tenant_id: FOREIGN_TENANT,
          organization_id: { in: [SIBLING] },
        },
      }),
    );
  });

  it('leaves school attribution null even with tenant-wide authority', async () => {
    const h = await harness();
    await expect(
      h.svc.revoke(
        { ...ctx, scope: { tenantWide: true, organizationIds: [] } },
        INVITATION,
        revokeBody,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expectDenial(h, 'revoke', 404);
    expectNoEffects(h);
  });

  it('audits a spent revoke intent without recording the other invitation', async () => {
    const h = await harness();
    h.tx.identity_invitations.findFirst
      .mockResolvedValueOnce(invitation())
      .mockResolvedValueOnce({ ...invitation(), id: SIBLING });
    await expect(
      h.svc.revoke(ctx, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expectDenial(h, 'revoke', 409);
    expectNoEffects(h);
    expect(h.events).toEqual(['begin', 'rollback', 'denial-audit']);
  });

  it.each(['issue', 'revoke'] as const)(
    'a failed audit never replaces the %s refusal and logs no error payload',
    async (operation) => {
      const h = await harness();
      const refusal = new ForbiddenException('This action is not permitted.');
      const auditFailure = new Error(body.contact_email);
      auditFailure.name = TOKEN;
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      h.denialAudit.mockRejectedValue(auditFailure);
      if (operation === 'issue') {
        h.ports.withinInviterCeiling.mockRejectedValue(refusal);
        await expect(h.svc.issue(ctx, body)).rejects.toBe(refusal);
      } else {
        h.tx.identity_invitations.findFirst.mockRejectedValue(refusal);
        await expect(h.svc.revoke(ctx, INVITATION, revokeBody)).rejects.toBe(
          refusal,
        );
      }
      expectDenial(h, operation, 403);
      expectNoEffects(h);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        'Invitation denial audit write failed.',
      );
    },
  );

  it('does not misclassify unavailable configuration as a policy denial', async () => {
    const h = await harness();
    delete process.env.BFF_INVITATION_EXPIRY_SECONDS;
    await expect(h.svc.issue(ctx, body)).rejects.toMatchObject({
      code: ErrorCode.IDENTITY_CONFIG_UNAVAILABLE,
    });
    expect(h.denialAudit).not.toHaveBeenCalled();
    expectNoEffects(h);
  });

  it('does not rewrite or misclassify an unexpected database failure', async () => {
    const h = await harness();
    const failure = new Error('database unavailable');
    h.tx.identity_invitations.findFirst.mockRejectedValue(failure);
    await expect(h.svc.revoke(ctx, INVITATION, revokeBody)).rejects.toBe(
      failure,
    );
    expect(h.denialAudit).not.toHaveBeenCalled();
    expectNoEffects(h);
  });

  it('leaves the successful issue audit and delivery unchanged', async () => {
    const h = await harness();
    await expect(h.svc.issue(ctx, body)).resolves.toMatchObject({
      id: INVITATION,
      state: 'pending',
      version: 1,
    });
    expect(h.denialAudit).not.toHaveBeenCalled();
    expect(h.tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(h.tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'identity.invitation.issued',
          status: 'success',
        }),
      }),
    );
    expect(h.ports.deliver).toHaveBeenCalledTimes(1);
  });

  it('leaves the successful revoke audit unchanged', async () => {
    const h = await harness([invitation()]);
    await expect(
      h.svc.revoke(ctx, INVITATION, revokeBody),
    ).resolves.toMatchObject({ id: INVITATION, state: 'revoked', version: 2 });
    expect(h.denialAudit).not.toHaveBeenCalled();
    expect(h.tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(h.tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'identity.invitation.revoked',
          status: 'success',
        }),
      }),
    );
    expect(h.events).toEqual(['begin', 'commit']);
  });
});
