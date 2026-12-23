import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { isProvenNoEffect } from '../common/errors/proven-no-effect-conflict.exception';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { InvitationReissueService } from './invitation-reissue.service';
import { InvitationsManagementService } from './invitations-management.service';
import { existsSync } from 'fs';
import { join } from 'path';
import { INVITATION_EXPIRY_MS } from './invitation-token.helper';
import {
  ACTOR,
  BASE_VERSION,
  INTENT,
  INVITATION,
  INVITEE_EMAIL,
  INVITEE_NAME,
  SCHOOL,
  TENANT,
  UPDATED_AT,
  actor,
  pendingInvitation,
  revokeBody,
} from './invitation-revoke.spec-helper';

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY; tests need a key.
process.env.ENCRYPTION_KEY = 'feature96-reissue-test-key';

const NEW_INVITATION = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OPERATOR = [{ role: 'platform_admin', organization_id: null }];

/** An administrator invitation: the class the operator re-issues (FR-007). */
function adminInvitation(overrides: Record<string, unknown> = {}) {
  return pendingInvitation({
    role: 'org_admin',
    // org_admin is an organization-bound grant (roleRequiresOrganization);
    // an unbound org_admin row is not acceptable, so it is not re-issuable.
    organization_id: SCHOOL,
    email: INVITEE_EMAIL,
    username: 'jane.doe',
    display_name: INVITEE_NAME,
    phone: null,
    department_id: null,
    class_id: null,
    ...overrides,
  });
}

interface Options {
  roles?: Array<{ role: string; organization_id: string | null }>;
  invitation?: Record<string, unknown> | null;
  replay?: Record<string, unknown> | null;
  casWins?: boolean;
  delivered?: boolean;
  /** FRONTEND_URL; `null` means the deployment does not set it. */
  portalUrl?: string | null;
}

function reissuePrisma(opts: Options = {}) {
  const created = {
    id: NEW_INVITATION,
    expires_at: new Date(Date.now() + INVITATION_EXPIRY_MS),
    updated_at: new Date(UPDATED_AT.getTime() + 10),
  };
  const tx = {
    $queryRaw: jest
      .fn()
      .mockResolvedValue(
        opts.casWins === false
          ? []
          : [{ version: BigInt(UPDATED_AT.getTime() + 5) }],
      ),
    user_invitations_v2: {
      create: jest.fn().mockResolvedValue(created),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    invitation_revocations: { create: jest.fn().mockResolvedValue({}) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const invitation =
    opts.invitation === undefined ? adminInvitation() : opts.invitation;
  const prisma = {
    user_roles: {
      findMany: jest.fn().mockResolvedValue(opts.roles ?? OPERATOR),
    },
    user_invitations_v2: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }: { where: { id: string } }) =>
          Promise.resolve(where.id === NEW_INVITATION ? created : invitation),
        ),
      updateMany: jest.fn(),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    invitation_revocations: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const email = {
    sendEmail: jest.fn().mockResolvedValue({ success: opts.delivered ?? true }),
  };
  const portalUrl =
    opts.portalUrl === undefined
      ? 'https://portal.school.test'
      : (opts.portalUrl ?? undefined);
  const config = {
    get: jest.fn((key: string) =>
      key === 'FRONTEND_URL' ? portalUrl : undefined,
    ),
  };
  const service = new InvitationReissueService(
    prisma as never,
    email as never,
    config as never,
  );
  return { prisma, tx, email, service, created };
}

describe('Feature 96 FR-009 (BP-INVITATION-REVOKE-001): re-send is revoke plus re-issue', () => {
  it('revokes the pending row by CAS and creates a NEW row in one transaction', async () => {
    const { prisma, tx, service } = reissuePrisma();
    const result = await service.reissue(actor, INVITATION, revokeBody);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(tx.$queryRaw.mock.calls[0][0])).toContain(
      "status = 'revoked'",
    );
    expect(tx.user_invitations_v2.create).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      invitation_id: NEW_INVITATION,
      replaced_invitation_id: INVITATION,
      status: 'pending',
      delivery_confirmed: true,
    });
    expect(result.invitation_id).not.toBe(INVITATION);
  });

  it('never rewrites the token or expiry of the delivered row', async () => {
    const { prisma, tx, service } = reissuePrisma();
    await service.reissue(actor, INVITATION, revokeBody);
    expect(tx.user_invitations_v2.update).not.toHaveBeenCalled();
    expect(tx.user_invitations_v2.updateMany).not.toHaveBeenCalled();
    expect(prisma.user_invitations_v2.updateMany).not.toHaveBeenCalled();
  });

  it('binds the new row to the same e-mail, tenant, school and intended grant with a fresh keyed-hash token and a fixed 72-hour expiry', async () => {
    const { tx, service } = reissuePrisma();
    const before = Date.now();
    await service.reissue(actor, INVITATION, revokeBody);
    const data = tx.user_invitations_v2.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      email: INVITEE_EMAIL,
      role: 'org_admin',
      status: 'pending',
      invited_by: ACTOR,
    });
    expect(data.invitation_token).toMatch(/^[0-9a-f]{64}$/);
    expect(data.invitation_token).not.toBe('digest-of-token');
    const ttl = (data.expires_at as Date).getTime() - before;
    expect(ttl).toBeGreaterThanOrEqual(INVITATION_EXPIRY_MS - 1000);
    expect(ttl).toBeLessThanOrEqual(INVITATION_EXPIRY_MS + 1000);
  });

  it('records the revocation fact linked to the new invitation', async () => {
    const { tx, service } = reissuePrisma();
    await service.reissue(actor, INVITATION, revokeBody);
    expect(tx.invitation_revocations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        invitation_id: INVITATION,
        intent_id: INTENT,
        base_version: BASE_VERSION,
        reissued_invitation_id: NEW_INVITATION,
      }),
    });
  });

  it('returns ids, status and expiry only: never the token, e-mail or name', async () => {
    const { service, email } = reissuePrisma();
    const result = await service.reissue(actor, INVITATION, revokeBody);
    const body = JSON.stringify(result);
    expect(body).not.toContain(INVITEE_EMAIL);
    expect(body).not.toContain(INVITEE_NAME);
    expect(body).not.toContain('invitation_token');
    const token = /#t=([0-9a-f]+)/.exec(
      email.sendEmail.mock.calls[0][0].html,
    )?.[1];
    expect(token).toBeDefined();
    expect(body).not.toContain(token as string);
  });

  it('audits ids and reason class only (FR-010)', async () => {
    const { tx, service } = reissuePrisma();
    await service.reissue(actor, INVITATION, revokeBody);
    const audit = JSON.stringify(tx.audit_logs.create.mock.calls);
    expect(audit).toContain('invitation.revoked');
    expect(audit).toContain('invitation.reissued');
    expect(audit).not.toContain(INVITEE_EMAIL);
    expect(audit).not.toContain(INVITEE_NAME);
  });

  it('a lost CAS (accept or another revoke won) creates nothing and answers NOT_REVOCABLE', async () => {
    const { service, tx, email } = reissuePrisma({ casWins: false });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(tx.user_invitations_v2.create).not.toHaveBeenCalled();
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  it('applies the same authority and ceiling re-check as revoke (FR-011)', async () => {
    const { service, prisma } = reissuePrisma({
      roles: [{ role: 'admin', organization_id: SCHOOL }],
    });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('applies the same class gate as revoke: guardian invitations are refused (FR-012)', async () => {
    const { service, prisma } = reissuePrisma({
      invitation: adminInvitation({ role: 'parent', organization_id: SCHOOL }),
    });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an expired or terminal invitation (deny by default)', async () => {
    const { service, prisma } = reissuePrisma({
      invitation: adminInvitation({ expires_at: new Date(Date.now() - 1000) }),
    });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a replayed intent answers the same new invitation and sends no second e-mail', async () => {
    const { service, prisma, email } = reissuePrisma({
      invitation: adminInvitation({ status: 'revoked' }),
      replay: {
        invitation_id: INVITATION,
        actor_id: ACTOR,
        reason_class: revokeBody.reason_class,
        organization_id: SCHOOL,
        reissued_invitation_id: NEW_INVITATION,
      },
    });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).resolves.toMatchObject({
      invitation_id: NEW_INVITATION,
      replaced_invitation_id: INVITATION,
      delivery_confirmed: null,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  it('an intent bound to a plain revoke is a reuse conflict', async () => {
    const { service } = reissuePrisma({
      replay: {
        invitation_id: INVITATION,
        actor_id: ACTOR,
        reason_class: revokeBody.reason_class,
        organization_id: null,
        reissued_invitation_id: null,
      },
    });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('SEC-022 sweep: reissue replay also requires the current delegation ceiling', async () => {
    const { service, prisma, email } = reissuePrisma({
      roles: [{ role: 'admin', organization_id: SCHOOL }],
      invitation: adminInvitation({ status: 'revoked' }),
      replay: {
        invitation_id: INVITATION,
        actor_id: ACTOR,
        reason_class: revokeBody.reason_class,
        organization_id: SCHOOL,
        reissued_invitation_id: NEW_INVITATION,
      },
    });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(prisma.invitation_revocations.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  it.each([INVITATION, 'different-invitation'])(
    'SEC-022 sweep: reissue refuses a hidden source before replay/conflict (%s)',
    async (storedId) => {
      const { service, prisma, email } = reissuePrisma({
        invitation: null,
        replay: {
          invitation_id: storedId,
          actor_id: ACTOR,
          reason_class: revokeBody.reason_class,
          organization_id: SCHOOL,
          reissued_invitation_id: NEW_INVITATION,
        },
      });
      await expect(
        service.reissue(actor, INVITATION, revokeBody),
      ).rejects.toMatchObject({
        code: 'RESOURCE.NOT_FOUND',
      });
      expect(prisma.invitation_revocations.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    },
  );

  it('reports an undelivered new link as not confirmed; the old link is dead either way', async () => {
    const { service, tx } = reissuePrisma({ delivered: false });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).resolves.toMatchObject({
      delivery_confirmed: false,
    });
    expect(JSON.stringify(tx.$queryRaw.mock.calls[0][0])).toContain(
      "status = 'revoked'",
    );
  });

  it.each([null, '', '   '])(
    'INV-TRUTH-247: FRONTEND_URL %p refuses before the transaction, so the old link stays valid',
    async (portalUrl) => {
      const { service, prisma, tx, email } = reissuePrisma({ portalUrl });
      await expect(
        service.reissue(actor, INVITATION, revokeBody),
      ).rejects.toMatchObject({ message: 'FRONTEND_NOT_CONFIGURED' });
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(tx.$queryRaw).not.toHaveBeenCalled();
      expect(tx.user_invitations_v2.create).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    },
  );

  it('INV-TRUTH-247: the refusal is proven to have no effect, so its Idempotency-Key is released', async () => {
    const { service } = reissuePrisma({ portalUrl: null });
    const refusal: unknown = await service
      .reissue(actor, INVITATION, revokeBody)
      .catch((error: unknown) => error);
    expect(isProvenNoEffect(refusal)).toBe(true);
  });

  it('INV-TRUTH-247: the refusal reaches the caller as 503 with the stable code', async () => {
    const { service } = reissuePrisma({ portalUrl: null });
    const refusal: unknown = await service
      .reissue(actor, INVITATION, revokeBody)
      .catch((error: unknown) => error);
    const json = jest.fn();
    const response = {
      status: jest.fn(() => ({ json })),
      setHeader: jest.fn(),
    };
    const request = { url: '/x', path: '/x', method: 'POST', headers: {} };
    new HttpExceptionFilter().catch(
      refusal,
      new ExecutionContextHost([request, response]),
    );

    expect(response.status).toHaveBeenCalledWith(503);
    expect(json.mock.calls[0][0].error.message).toBe('FRONTEND_NOT_CONFIGURED');
  });

  it('INV-TRUTH-247: a replayed intent sends no link, so it answers without FRONTEND_URL', async () => {
    const { service, prisma } = reissuePrisma({
      portalUrl: null,
      invitation: adminInvitation({ status: 'revoked' }),
      replay: {
        invitation_id: INVITATION,
        actor_id: ACTOR,
        reason_class: revokeBody.reason_class,
        organization_id: SCHOOL,
        reissued_invitation_id: NEW_INVITATION,
      },
    });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).resolves.toMatchObject({ invitation_id: NEW_INVITATION });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('no code path rotates a token on the same row any more', () => {
    expect(
      (
        InvitationsManagementService.prototype as unknown as Record<
          string,
          unknown
        >
      ).resend,
    ).toBeUndefined();
    // FR-012 retired the legacy cancel; the whole resend/cancel guard module is gone.
    expect(existsSync(join(__dirname, 'invitation-resend.guard.ts'))).toBe(
      false,
    );
  });
});
